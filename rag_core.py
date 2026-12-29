import os
import re
import sys
import math
import json
import time
import unicodedata
import requests
import torch
from collections import Counter
from importlib import metadata as importlib_metadata
from typing import Any, Callable, Dict, List, Optional, Tuple

import numpy as np

from langchain_community.vectorstores import FAISS
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from transformers import AutoModelForSequenceClassification, AutoTokenizer


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
EMBEDDING_MODEL = os.getenv(
    "RAG_EMBEDDING_MODEL", "intfloat/multilingual-e5-base"
).strip()
# Vector encoding contract. Keep stable unless query:/passage: encoding or chunking changes.
EMBEDDING_PROFILE = "multilingual-e5-base-semantic-v3"
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").strip()
OLLAMA_MODEL = os.getenv(
    "OLLAMA_MODEL", "nemotron-3.5-lightning:latest"
).strip()

APPROVED_EMBEDDING_MODELS = {"intfloat/multilingual-e5-base"}
APPROVED_LLM_PREFIXES = ("nemotron-3.5-lightning",)

CHUNK_SIZE = 650
CHUNK_OVERLAP = 100
RETRIEVAL_K = 8
MAX_RAG_DOCS = 5
RAG_CONTENT_CHAR_BUDGET = 12000
RERANKER_MODEL = os.getenv("RAG_RERANKER_MODEL", "BAAI/bge-reranker-v2-m3").strip()
RERANKER_DEVICE = os.getenv("RAG_RERANKER_DEVICE", "cuda").strip().lower()
RERANKER_MAX_LENGTH = 512
NO_INFO_ANSWER = "資料中沒有相關資訊"


# -----------------------------------------------------------------------------
# Model configuration
# -----------------------------------------------------------------------------
def validate_model_policy() -> None:
    if EMBEDDING_MODEL not in APPROVED_EMBEDDING_MODELS:
        raise RuntimeError(
            "RAG embedding 模型未通過目前專案的模型政策："
            f"{EMBEDDING_MODEL!r}。目前只允許 {sorted(APPROVED_EMBEDDING_MODELS)}。"
        )
    if not OLLAMA_MODEL.startswith(APPROVED_LLM_PREFIXES):
        raise RuntimeError(
            "LLM 模型未通過目前專案的模型政策："
            f"{OLLAMA_MODEL!r}。目前只允許 NVIDIA Nemotron 3.5 Lightning 系列。"
        )


def _package_version(distribution_name: str) -> str:
    try:
        return importlib_metadata.version(distribution_name)
    except importlib_metadata.PackageNotFoundError:
        return "not-installed"
    except Exception as exc:
        return f"unknown ({type(exc).__name__}: {exc})"


def _embedding_environment_summary() -> str:
    return "\n".join(
        [
            f"Python executable: {sys.executable}",
            f"Python version: {sys.version.split()[0]}",
            f"sentence-transformers: {_package_version('sentence-transformers')}",
            f"torch: {_package_version('torch')}",
            f"transformers: {_package_version('transformers')}",
            f"langchain-huggingface: {_package_version('langchain-huggingface')}",
        ]
    )


def build_embeddings() -> HuggingFaceEmbeddings:
    """Load multilingual-E5 on CUDA. No embedding-model fallback."""
    validate_model_policy()

    if _package_version("sentence-transformers") == "not-installed":
        raise RuntimeError(
            "目前執行 app.py / ssas_line.py 的 Python 環境沒有安裝 sentence-transformers。\n"
            f"{_embedding_environment_summary()}\n\n"
            f"請執行：{sys.executable} -m pip install -U sentence-transformers"
        )

    try:
        import sentence_transformers  # noqa: F401
    except Exception as exc:
        raise RuntimeError(
            "sentence-transformers 已安裝但無法 import；通常是 torch / transformers 相依版本衝突。\n\n"
            f"{_embedding_environment_summary()}\n\n"
            f"真正的錯誤：{type(exc).__name__}: {exc}"
        ) from exc

    try:
        backend = HuggingFaceEmbeddings(
            model_name=EMBEDDING_MODEL,
            model_kwargs={"device": os.getenv("RAG_EMBEDDING_DEVICE", "cuda")},
            encode_kwargs={
                "normalize_embeddings": True,
                "batch_size": 64,
            },
        )
        print(f"[RAG] embedding {EMBEDDING_MODEL}: {backend._client.device}", flush=True)
        return backend
    except Exception as exc:
        raise RuntimeError(
            f"{EMBEDDING_MODEL} 無法初始化。\n\n"
            f"{_embedding_environment_summary()}\n\n"
            f"真正的錯誤：{type(exc).__name__}: {exc}"
        ) from exc


class LazyApprovedEmbeddings(Embeddings):
    """Lazy E5 loader with the query:/passage: contract required by E5."""

    def __init__(self) -> None:
        self._backend: Optional[HuggingFaceEmbeddings] = None

    def _get_backend(self) -> HuggingFaceEmbeddings:
        if self._backend is None:
            self._backend = build_embeddings()
        return self._backend

    @staticmethod
    def _passage_text(text: str) -> str:
        value = (text or "").strip()
        return value if value.lower().startswith("passage: ") else f"passage: {value}"

    @staticmethod
    def _query_text(text: str) -> str:
        value = (text or "").strip()
        return value if value.lower().startswith("query: ") else f"query: {value}"

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return self._get_backend().embed_documents(
            [self._passage_text(text) for text in texts]
        )

    def embed_query(self, text: str) -> List[float]:
        return self._get_backend().embed_query(self._query_text(text))


embeddings: Embeddings = LazyApprovedEmbeddings()


# -----------------------------------------------------------------------------
# Document structure / chunking
# -----------------------------------------------------------------------------
def get_heading_level(line: str) -> Optional[int]:
    """Detect generic Chinese/English report headings for structure-aware chunking."""
    stripped = line.strip()
    if not stripped or len(stripped) > 120:
        return None

    if re.match(r"^第[一二三四五六七八九十百零\d]+[章節條]\s+.+$", stripped):
        return 1
    if re.match(r"^[一二三四五六七八九十百零]+、\s*.+$", stripped):
        return 1
    if re.match(r"^CHAPTER\s+\d+\.?\s*.*$", stripped, re.I):
        return 1

    if re.match(r"^[0-9]+\.\s*.+$", stripped):
        return 2
    if re.match(r"^[甲乙丙丁戊己庚辛壬癸]+、\s*.+$", stripped):
        return 2
    if re.match(r"^[A-Z][A-Z0-9 &()/,.:;\-]{3,100}$", stripped):
        return 2

    # Keep fine-grained numbered bullets inside the parent section instead of
    # splitting them into tiny independent sections.
    if re.match(r"^\([一二三四五六七八九十百零]+\)\s*.+$", stripped):
        return 3
    if re.match(r"^\([0-9]+\)\s*.+$", stripped):
        return 3
    return None


def split_document_by_sections(text: str) -> List[Dict[str, str]]:
    sections: List[Dict[str, str]] = []
    current_title = "文件摘要"
    current_parent = "文件摘要"
    heading_stack: Dict[int, str] = {1: "文件摘要", 2: "文件摘要"}
    buffer: List[str] = []
    order_index = 0

    def flush_section() -> None:
        nonlocal order_index, buffer
        content = "\n".join(part for part in buffer if part.strip()).strip()
        if content:
            sections.append(
                {
                    "parent_section": current_parent,
                    "section_title": current_title,
                    "content": content,
                    "order_index": order_index,
                }
            )
            order_index += 1
        buffer = []

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            if buffer and buffer[-1] != "":
                buffer.append("")
            continue

        heading_level = get_heading_level(line)
        if heading_level is None or heading_level >= 3:
            buffer.append(line)
            continue

        flush_section()
        heading_stack[heading_level] = line
        if heading_level == 1:
            heading_stack[2] = line
            current_parent = line
        else:
            current_parent = heading_stack.get(1, "文件摘要")
        current_title = line

    flush_section()

    if not sections and text.strip():
        sections.append(
            {
                "parent_section": "文件摘要",
                "section_title": "文件摘要",
                "content": text.strip(),
                "order_index": 0,
            }
        )
    return sections


def build_chunks_with_metadata(
    sections: List[Dict[str, str]], source_doc_name: str
) -> List[Document]:
    splitter = RecursiveCharacterTextSplitter(
        separators=["\n\n", "\n", "。", "；", "！", "？", ". ", "; ", ", ", "，", "、", " "],
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
        length_function=len,
    )
    documents: List[Document] = []

    for section in sections:
        content = section["content"].strip()
        if not content:
            continue

        chunks = [content] if len(content) <= CHUNK_SIZE else splitter.split_text(content)
        for idx, chunk_text in enumerate(chunks):
            metadata = {
                "source_doc_name": source_doc_name,
                "parent_section": section["parent_section"],
                "section_title": section["section_title"],
                "order_index": section["order_index"],
                "chunk_id": f"{source_doc_name}::{section['order_index']:04d}::{idx:03d}",
            }
            documents.append(Document(page_content=chunk_text.strip(), metadata=metadata))

    return documents


def build_metadata_index(vectorstore: Optional[FAISS]) -> Dict[str, List[Document]]:
    """Compatibility API for ssas_line.py; the current answer path does not route by section."""
    if vectorstore is None:
        return {}

    metadata_index: Dict[str, List[Document]] = {}
    for doc in getattr(vectorstore.docstore, "_dict", {}).values():
        if not isinstance(doc, Document):
            continue
        for key in {
            doc.metadata.get("section_title", "").strip(),
            doc.metadata.get("parent_section", "").strip(),
        }:
            if key:
                metadata_index.setdefault(key, []).append(doc)
    return metadata_index


# -----------------------------------------------------------------------------
# Hybrid first-stage retrieval (dense + lexical BM25)
# -----------------------------------------------------------------------------
def _lexical_tokens(text: str) -> List[str]:
    """Generic multilingual lexical tokens for hybrid retrieval.

    This is not domain logic: Latin words/acronyms are kept as tokens and CJK text is
    represented by character bi/tri-grams. It complements dense retrieval when an exact
    term such as an acronym appears in the source but is not in FAISS's nearest neighbors.
    """
    normalized = unicodedata.normalize("NFKC", text or "").lower()
    tokens = re.findall(r"[a-z0-9]+(?:[._/-][a-z0-9]+)*", normalized)
    for seq in re.findall(r"[\u4e00-\u9fff]+", normalized):
        if len(seq) == 1:
            tokens.append(seq)
            continue
        for n in (2, 3):
            if len(seq) >= n:
                tokens.extend(seq[i : i + n] for i in range(len(seq) - n + 1))
    return tokens


def lexical_retrieve_with_scores(
    query: str,
    vectorstore: Optional[FAISS],
    k: int = 20,
) -> List[Tuple[Document, float]]:
    """BM25-style lexical retrieval over the FAISS docstore.

    Used only to widen recall before the cross-encoder reranker. The final answer still
    comes from the reranked evidence and the LLM; there are no TTC/PET/domain rules.
    """
    if vectorstore is None or not (query or "").strip():
        return []

    query_terms = list(dict.fromkeys(_lexical_tokens(query)))
    if not query_terms:
        return []

    docs = [
        doc
        for doc in getattr(vectorstore.docstore, "_dict", {}).values()
        if isinstance(doc, Document)
    ]
    if not docs:
        return []

    per_doc: List[Tuple[Document, Counter, int]] = []
    df = Counter()
    total_len = 0
    query_term_set = set(query_terms)

    for doc in docs:
        searchable = "\n".join(
            part
            for part in [
                doc.metadata.get("section_title", ""),
                doc.metadata.get("parent_section", ""),
                doc.page_content or "",
            ]
            if part
        )
        tokens = _lexical_tokens(searchable)
        counts = Counter(tokens)
        doc_len = max(1, len(tokens))
        total_len += doc_len
        for term in query_term_set:
            if counts.get(term, 0):
                df[term] += 1
        per_doc.append((doc, counts, doc_len))

    n_docs = len(per_doc)
    avgdl = total_len / max(1, n_docs)
    k1 = 1.5
    b = 0.75
    scored: List[Tuple[Document, float]] = []

    for doc, counts, doc_len in per_doc:
        score = 0.0
        for term in query_terms:
            tf = counts.get(term, 0)
            if not tf:
                continue
            term_df = df.get(term, 0)
            idf = math.log(1.0 + (n_docs - term_df + 0.5) / (term_df + 0.5))
            denom = tf + k1 * (1.0 - b + b * doc_len / max(avgdl, 1e-9))
            score += idf * (tf * (k1 + 1.0) / denom)
        if score > 0:
            scored.append((doc, float(score)))

    scored.sort(key=lambda item: item[1], reverse=True)
    return scored[: max(1, int(k))]


def dense_best_chunks_per_source(
    query: str,
    vectorstore: Optional[FAISS],
    per_source: int = 2,
) -> List[Dict[str, object]]:
    """Return the best semantic chunks from every indexed source document.

    This is a cross-file recall stage. It does not decide the answer and contains no
    domain-specific rules. Its only purpose is to prevent a globally dominant PDF from
    occupying the entire reranker pool when other uploaded documents may contain the
    actual answer. The cross-encoder reranker still decides final relevance.
    """
    if vectorstore is None or not (query or "").strip():
        return []

    index = getattr(vectorstore, "index", None)
    index_to_docstore_id = getattr(vectorstore, "index_to_docstore_id", {})
    docstore = getattr(vectorstore, "docstore", None)
    ntotal = int(getattr(index, "ntotal", 0) or 0)
    if index is None or docstore is None or ntotal <= 0:
        return []

    embedding_function = getattr(vectorstore, "embedding_function", None)
    if embedding_function is None or not hasattr(embedding_function, "embed_query"):
        return []

    query_vector = embedding_function.embed_query(query)
    query_array = np.asarray([query_vector], dtype="float32")
    distances, indices = index.search(query_array, ntotal)

    # Discover how many indexed source files exist so we can stop once each source has
    # contributed the requested number of candidates (or has no more chunks).
    all_docs = [
        doc
        for doc in getattr(docstore, "_dict", {}).values()
        if isinstance(doc, Document)
    ]
    all_sources = {
        str(doc.metadata.get("source_doc_name") or doc.metadata.get("source") or "未命名來源")
        for doc in all_docs
    }

    source_counts: Counter = Counter()
    results: List[Dict[str, object]] = []
    target_per_source = max(1, int(per_source))

    for global_rank, (distance, faiss_idx) in enumerate(
        zip(distances[0].tolist(), indices[0].tolist()), start=1
    ):
        if int(faiss_idx) < 0:
            continue
        docstore_id = index_to_docstore_id.get(int(faiss_idx))
        if docstore_id is None:
            continue
        doc = docstore.search(docstore_id)
        if not isinstance(doc, Document):
            continue
        source = str(doc.metadata.get("source_doc_name") or doc.metadata.get("source") or "未命名來源")
        if source_counts[source] >= target_per_source:
            continue

        source_counts[source] += 1
        results.append(
            {
                "doc": doc,
                "distance": float(distance),
                "source_dense_rank": int(source_counts[source]),
                "global_dense_rank": int(global_rank),
            }
        )

        if all(source_counts.get(source, 0) >= target_per_source for source in all_sources):
            break

    return results


def hybrid_retrieve_candidates(
    query: str,
    vectorstore: Optional[FAISS],
    dense_k: int = 30,
    lexical_k: int = 30,
) -> List[Dict[str, object]]:
    """Merge E5/FAISS and lexical BM25 candidates with reciprocal-rank fusion.

    The purpose is recall: the cross-encoder reranker remains responsible for deciding
    which retrieved passages answer the question most directly.
    """
    if vectorstore is None or not (query or "").strip():
        return []

    try:
        dense = vectorstore.similarity_search_with_score(query, k=max(1, int(dense_k)))
    except Exception:
        dense = [(doc, 0.0) for doc in vectorstore.similarity_search(query, k=max(1, int(dense_k)))]

    lexical = lexical_retrieve_with_scores(query, vectorstore, k=max(1, int(lexical_k)))
    # Cross-file semantic recall: always give every indexed PDF/document a chance to
    # contribute its best chunks before reranking.
    source_dense = dense_best_chunks_per_source(query, vectorstore, per_source=2)

    merged: Dict[str, Dict[str, object]] = {}

    def key_for(doc: Document) -> str:
        return str(doc.metadata.get("chunk_id") or id(doc))

    for rank, (doc, distance) in enumerate(dense, start=1):
        key = key_for(doc)
        item = merged.setdefault(key, {"doc": doc})
        item["distance"] = float(distance)
        item["dense_rank"] = rank

    for rank, (doc, lexical_score) in enumerate(lexical, start=1):
        key = key_for(doc)
        item = merged.setdefault(key, {"doc": doc})
        item["lexical_score"] = float(lexical_score)
        item["lexical_rank"] = rank

    for source_item in source_dense:
        doc = source_item["doc"]
        key = key_for(doc)
        item = merged.setdefault(key, {"doc": doc})
        # Keep the real global semantic distance/rank for diagnostics. These candidates
        # are not forced to the top; they are merely guaranteed entry into the pool.
        item.setdefault("distance", float(source_item["distance"]))
        item["source_dense_rank"] = int(source_item["source_dense_rank"])
        item["global_dense_rank"] = int(source_item["global_dense_rank"])

    rrf_k = 60.0
    items: List[Dict[str, object]] = []
    for item in merged.values():
        dense_rank = item.get("dense_rank")
        lexical_rank = item.get("lexical_rank")
        rrf_score = 0.0
        if dense_rank is not None:
            rrf_score += 1.0 / (rrf_k + float(dense_rank))
        if lexical_rank is not None:
            rrf_score += 1.0 / (rrf_k + float(lexical_rank))
        item["rrf_score"] = rrf_score
        items.append(item)

    items.sort(key=lambda item: float(item.get("rrf_score", 0.0)), reverse=True)
    return items


# -----------------------------------------------------------------------------
# Local cross-encoder reranker
# -----------------------------------------------------------------------------
class LazyReranker:
    """Lazy-load a multilingual cross-encoder reranker.

    The reranker receives only the small FAISS candidate set. It does not contain
    any domain-specific keywords or hand-written TTC/PET rules.
    """

    def __init__(self) -> None:
        self._tokenizer = None
        self._model = None
        self._device = None

    def _load(self, device: str):
        tokenizer = AutoTokenizer.from_pretrained(RERANKER_MODEL)
        if device == "cuda":
            model = AutoModelForSequenceClassification.from_pretrained(
                RERANKER_MODEL,
                torch_dtype=torch.float16,
            ).to("cuda")
        else:
            model = AutoModelForSequenceClassification.from_pretrained(
                RERANKER_MODEL,
            ).to("cpu")
        model.eval()
        self._tokenizer = tokenizer
        self._model = model
        self._device = device
        print(f"[RAG] reranker {RERANKER_MODEL}: {next(model.parameters()).device}", flush=True)

    def ensure_loaded(self) -> None:
        if self._model is not None:
            return
        preferred = "cuda" if RERANKER_DEVICE == "cuda" and torch.cuda.is_available() else "cpu"
        try:
            self._load(preferred)
        except RuntimeError as exc:
            # RTX 5090 is also running E5 + Ollama. If VRAM is temporarily tight,
            # reranking can safely fall back to CPU without changing results.
            if preferred == "cuda" and "out of memory" in str(exc).lower():
                try:
                    torch.cuda.empty_cache()
                except Exception:
                    pass
                self._load("cpu")
            else:
                raise

    def score(self, query: str, documents: List[str]) -> List[float]:
        self.ensure_loaded()
        if not documents:
            return []

        pairs = [[query, text] for text in documents]
        scores: List[float] = []
        batch_size = 4 if self._device == "cuda" else 2

        for start in range(0, len(pairs), batch_size):
            batch = pairs[start : start + batch_size]
            encoded = self._tokenizer(
                batch,
                padding=True,
                truncation=True,
                max_length=RERANKER_MAX_LENGTH,
                return_tensors="pt",
            )
            encoded = {k: v.to(self._device) for k, v in encoded.items()}
            with torch.inference_mode():
                logits = self._model(**encoded, return_dict=True).logits
            batch_scores = logits.view(-1).float().detach().cpu().tolist()
            scores.extend(float(x) for x in batch_scores)

        return scores


reranker = LazyReranker()


def rerank_documents(query: str, docs: List[Document]) -> List[Tuple[Document, float]]:
    """Rerank FAISS candidates by direct query-document relevance."""
    if not docs or not (query or "").strip():
        return []
    texts = [(doc.page_content or "").strip() for doc in docs]
    scores = reranker.score(query.strip(), texts)
    ranked = list(zip(docs, scores))
    ranked.sort(key=lambda item: item[1], reverse=True)
    return ranked


# -----------------------------------------------------------------------------
# RAG retrieval / generation
# -----------------------------------------------------------------------------
def retrieve_documents(
    query: str,
    vectorstore: Optional[FAISS],
    k: int = RETRIEVAL_K,
) -> List[Document]:
    """Semantic-only retrieval. No domain keywords, intent rules, or score cutoff."""
    if vectorstore is None or not (query or "").strip():
        return []
    return vectorstore.similarity_search(query, k=max(1, int(k)))


def invoke_ollama_chat(
    system_prompt: str,
    user_prompt: str,
    measure_streaming: bool = False,
    on_content_delta: Optional[Callable[[str], None]] = None,
) -> Dict[str, Any]:
    """Call Ollama's native /api/chat endpoint directly.

    Nemotron 3.5 Lightning is a thinking-capable model. For short RAG QA we explicitly
    disable thinking so the answer is returned in message.content instead of spending
    tokens on a hidden reasoning channel. This also avoids LangChain adapter differences
    around thinking-model response fields.
    """
    validate_model_policy()
    url = f"{OLLAMA_BASE_URL.rstrip('/')}/api/chat"
    payload = {
        "model": OLLAMA_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "stream": measure_streaming,
        "think": False,
        "options": {
            "temperature": 0,
            "top_p": 0.95,
            "num_predict": 8192,
            "num_ctx": 8192,
        },
    }

    started_at = time.perf_counter()
    first_token_at: Optional[float] = None
    content_parts: List[str] = []
    thinking_parts: List[str] = []
    final_data: Dict[str, Any] = {}

    try:
        if measure_streaming:
            response = requests.post(url, json=payload, stream=True, timeout=120)
            response.raise_for_status()
            response_rows = response.iter_lines(decode_unicode=True)
        else:
            response = requests.post(url, json=payload, timeout=120)
            response.raise_for_status()
            response_rows = [json.dumps(response.json(), ensure_ascii=False)]

        for raw_line in response_rows:
            if not raw_line:
                continue
            if isinstance(raw_line, bytes):
                raw_line = raw_line.decode("utf-8", errors="replace")
            data = json.loads(raw_line)
            final_data = data
            message = data.get("message") or {}
            content_piece = message.get("content") or data.get("response") or ""
            thinking_piece = message.get("thinking") or data.get("thinking") or ""
            if (content_piece or thinking_piece) and first_token_at is None:
                first_token_at = time.perf_counter()
            if content_piece:
                content_piece = str(content_piece)
                content_parts.append(content_piece)
                if on_content_delta is not None:
                    on_content_delta(content_piece)
            if thinking_piece:
                thinking_parts.append(str(thinking_piece))
    except Exception as exc:
        return {
            "content": "",
            "thinking": "",
            "error": f"{type(exc).__name__}: {exc}",
            "metrics": {},
        }

    finished_at = time.perf_counter()
    input_tokens = int(final_data.get("prompt_eval_count") or 0)
    output_tokens = int(final_data.get("eval_count") or 0)
    eval_duration_ns = int(final_data.get("eval_duration") or 0)
    tokens_per_second = (
        output_tokens / (eval_duration_ns / 1_000_000_000)
        if output_tokens and eval_duration_ns
        else None
    )
    metrics = {
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "total_tokens": input_tokens + output_tokens,
        "time_to_first_token_ms": round(
            ((first_token_at or finished_at) - started_at) * 1000, 1
        ),
        "total_time_ms": round((finished_at - started_at) * 1000, 1),
        "tokens_per_second": round(tokens_per_second, 2) if tokens_per_second is not None else None,
    }
    return {
        "content": "".join(content_parts).strip(),
        "thinking": "".join(thinking_parts).strip(),
        "error": "",
        "metrics": metrics,
    }


def render_context(docs: List[Document]) -> str:
    """Render reranked documents as compact, ordered evidence."""
    parts: List[str] = []
    used_chars = 0

    for rank, doc in enumerate(docs, start=1):
        text = (doc.page_content or "").strip()
        if not text:
            continue

        remaining = RAG_CONTENT_CHAR_BUDGET - used_chars
        if remaining <= 0:
            break
        if len(text) > remaining:
            text = text[:remaining].rstrip()

        parts.append(f'<item id="{rank}">\n{text}\n</item>')
        used_chars += len(text)

    return "\n\n".join(parts).strip()


def postprocess_answer(answer: str) -> str:
    """Return the model answer without application-specific rewriting."""
    cleaned = (answer or "").strip()
    return cleaned or NO_INFO_ANSWER


def build_rag_messages(
    query: str,
    docs: List[Document],
    system_prompt: str = "",
) -> Tuple[str, str, str]:
    """Build a minimal, application-agnostic RAG prompt."""
    context = render_context(docs)
    if not context:
        return "", "", ""

    user_prompt = f"""<context>
{context}
</context>

<question>
{query}
</question>"""
    return (system_prompt or "").strip(), user_prompt, context

def answer_from_documents(
    query: str,
    docs: List[Document],
    measure_streaming: bool = False,
    on_content_delta: Optional[Callable[[str], None]] = None,
    system_prompt: str = "",
) -> Dict[str, Any]:
    """Send exactly the supplied RAG documents to Ollama /api/chat once."""
    query = (query or "").strip()
    if not query or not docs:
        return {
            "answer": NO_INFO_ANSWER,
            "context": "",
            "prompt": "",
            "raw_answer": "",
            "thinking": "",
            "error": "",
            "metrics": {},
        }

    deduped: List[Document] = []
    seen = set()
    for doc in docs:
        key = doc.metadata.get("chunk_id") or id(doc)
        if key in seen:
            continue
        seen.add(key)
        deduped.append(doc)
        if len(deduped) >= MAX_RAG_DOCS:
            break

    system_prompt, user_prompt, context = build_rag_messages(
        query,
        deduped,
        system_prompt=system_prompt,
    )
    if not user_prompt:
        return {
            "answer": NO_INFO_ANSWER,
            "context": "",
            "prompt": "",
            "raw_answer": "",
            "thinking": "",
            "error": "",
            "metrics": {},
        }

    result = invoke_ollama_chat(
        system_prompt,
        user_prompt,
        measure_streaming=measure_streaming,
        on_content_delta=on_content_delta,
    )
    raw_answer = result.get("content", "")
    answer = postprocess_answer(raw_answer)

    # Store exactly what was sent so the UI can audit the generation path.
    audit_prompt = f"[SYSTEM]\n{system_prompt}\n\n[USER]\n{user_prompt}"
    return {
        "answer": answer,
        "context": context,
        "prompt": audit_prompt,
        "raw_answer": raw_answer,
        "thinking": result.get("thinking", ""),
        "error": result.get("error", ""),
        "metrics": result.get("metrics", {}),
    }


def answer_document_query(
    query: str,
    vectorstore: Optional[FAISS],
    metadata_index: Optional[Dict[str, List[Document]]] = None,
    retrieved_docs: Optional[List[Document]] = None,
    system_prompt: str = "",
) -> str:
    """Compatibility wrapper used by ssas_line.py and older callers."""
    del metadata_index
    query = (query or "").strip()
    if not query:
        return NO_INFO_ANSWER
    if retrieved_docs is None:
        retrieved_docs = retrieve_documents(query, vectorstore, RETRIEVAL_K)
    return answer_from_documents(
        query,
        retrieved_docs or [],
        system_prompt=system_prompt,
    )["answer"]


# -----------------------------------------------------------------------------
# FAISS persistence
# -----------------------------------------------------------------------------
def get_faiss_index_files(dbpath: str) -> Tuple[str, str]:
    return os.path.join(dbpath, "index.faiss"), os.path.join(dbpath, "index.pkl")


def has_faiss_index(dbpath: str) -> bool:
    index_file, meta_file = get_faiss_index_files(dbpath)
    return os.path.exists(index_file) and os.path.exists(meta_file)


def load_vectorstore_if_exists(dbpath: str) -> Optional[FAISS]:
    if not has_faiss_index(dbpath):
        return None
    try:
        return FAISS.load_local(
            dbpath,
            embeddings,
            allow_dangerous_deserialization=True,
        )
    except Exception as exc:
        print(
            "[RAG] FAISS 索引載入失敗。"
            f" path={dbpath} backend=sentence-transformers model={EMBEDDING_MODEL} "
            f"error={exc}"
        )
        return None

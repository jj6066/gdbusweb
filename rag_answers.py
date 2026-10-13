from __future__ import annotations
import logging,re,uuid,threading
from collections import OrderedDict,deque
from typing import Any,Callable,Dict,List,Optional
from langchain_core.documents import Document
from langchain_community.vectorstores import FAISS
from rag_core import NO_INFO_ANSWER,hybrid_retrieve_candidates,rerank_documents,answer_from_documents
RAG_DEBUG=False
MAX_CHAT_TURNS=6
MAX_CHAT_SESSIONS=2000
CHAT_HISTORY_LOCK=threading.RLock()
CHAT_HISTORIES=OrderedDict()
def rag_debug(message: str) -> None:
    if RAG_DEBUG:
        print(f"[RAG DEBUG] {message}", flush=True)


def debug_docstore_term(vectorstore: Optional[FAISS], term: str, limit: int = 5) -> None:
    """Diagnostic only: verify that a literal term exists in loaded FAISS docstore."""
    if not RAG_DEBUG or vectorstore is None or not term:
        return
    term_cf = term.casefold()
    matches = []
    docs = getattr(getattr(vectorstore, "docstore", None), "_dict", {}) or {}
    for doc in docs.values():
        if not isinstance(doc, Document):
            continue
        text = doc.page_content or ""
        if term_cf in text.casefold():
            matches.append(doc)
            if len(matches) >= limit:
                break
    rag_debug(f"literal term={term!r} matches_in_docstore={len(matches)} (showing up to {limit})")
    for idx, doc in enumerate(matches, start=1):
        preview = re.sub(r"\s+", " ", doc.page_content or "")[:220]
        rag_debug(
            f"literal #{idx}: source={doc.metadata.get('source_doc_name') or doc.metadata.get('source')} "
            f"chunk={doc.metadata.get('chunk_id')} preview={preview!r}"
        )


# -----------------------------------------------------------------------------
# Grounded RAG (same retrieval/generation path as app.py)
# -----------------------------------------------------------------------------
def retrieve_candidates(
    question: str,
    vectorstore: Optional[FAISS],
    top_k: int,
) -> List[Dict[str, Any]]:
    if vectorstore is None or not (question or "").strip():
        return []

    indexed_chunks = len(getattr(getattr(vectorstore, "docstore", None), "_dict", {}) or {})
    source_names = {
        str(doc.metadata.get("source_doc_name") or doc.metadata.get("source") or "未命名來源")
        for doc in getattr(getattr(vectorstore, "docstore", None), "_dict", {}).values()
        if isinstance(doc, Document)
    }
    pool_k = min(
        max(indexed_chunks, 1),
        max(120, int(top_k) * 12, len(source_names) * 12),
    )
    merged = hybrid_retrieve_candidates(
        question,
        vectorstore,
        dense_k=pool_k,
        lexical_k=pool_k,
    )

    candidates: List[Dict[str, Any]] = []
    for merged_rank, item in enumerate(merged, start=1):
        candidates.append(
            {
                "doc": item["doc"],
                "distance": item.get("distance"),
                "rank": item.get("dense_rank"),
                "lexical_rank": item.get("lexical_rank"),
                "lexical_score": item.get("lexical_score"),
                "rrf_score": float(item.get("rrf_score", 0.0)),
                "merged_rank": merged_rank,
                "source_dense_rank": item.get("source_dense_rank"),
                "global_dense_rank": item.get("global_dense_rank"),
            }
        )
    return candidates


def _candidate_view(item: Dict[str, Any], selected: bool) -> Dict[str, Any]:
    doc = item["doc"]
    return {
        "name": doc.metadata.get("source_doc_name") or doc.metadata.get("source") or "未命名來源",
        "distance": float(item["distance"]) if item.get("distance") is not None else None,
        "rank": int(item["rank"]) if item.get("rank") is not None else None,
        "lexical_rank": int(item["lexical_rank"]) if item.get("lexical_rank") is not None else None,
        "lexical_score": float(item["lexical_score"]) if item.get("lexical_score") is not None else None,
        "rrf_score": float(item.get("rrf_score", 0.0)),
        "merged_rank": int(item.get("merged_rank", 0)),
        "source_dense_rank": item.get("source_dense_rank"),
        "global_dense_rank": item.get("global_dense_rank"),
        "rerank_score": item.get("rerank_score"),
        "rerank_rank": item.get("rerank_rank"),
        "chunk": doc.metadata.get("chunk_id", ""),
        "section": doc.metadata.get("section_title", ""),
        "preview": (doc.page_content or "")[:420],
        "selected": bool(selected),
    }


def normalize_chat_session_id(value: Any) -> str:
    session_id = re.sub(r"[^\w.:-]+", "-", str(value or "").strip()).strip("-.")
    return session_id[:128] or uuid.uuid4().hex


def get_chat_history(session_id: str) -> List[Dict[str, str]]:
    with CHAT_HISTORY_LOCK:
        history = CHAT_HISTORIES.get(session_id)
        if history is None:
            return []
        CHAT_HISTORIES.move_to_end(session_id)
        return [dict(item) for item in history]


def remember_chat_exchange(session_id: str, question: str, answer: str) -> None:
    with CHAT_HISTORY_LOCK:
        history = CHAT_HISTORIES.get(session_id)
        if history is None:
            history = deque(maxlen=MAX_CHAT_TURNS * 2)
            CHAT_HISTORIES[session_id] = history
        history.append({"role": "user", "content": question})
        history.append({"role": "assistant", "content": answer})
        CHAT_HISTORIES.move_to_end(session_id)
        while len(CHAT_HISTORIES) > MAX_CHAT_SESSIONS:
            CHAT_HISTORIES.popitem(last=False)


def clear_chat_history(session_id: str) -> None:
    with CHAT_HISTORY_LOCK:
        CHAT_HISTORIES.pop(session_id, None)


def _conversation_retrieval_query(
    question: str, history: List[Dict[str, str]]
) -> str:
    """Add the last user question to short follow-ups for better retrieval."""
    if len(question) >= 36:
        return question
    previous_questions = [
        item["content"]
        for item in reversed(history)
        if item.get("role") == "user" and item.get("content")
    ]
    return f"{previous_questions[0]}\n後續問題：{question}" if previous_questions else question


def _conversation_question(
    question: str, history: List[Dict[str, str]]
) -> str:
    if not history:
        return question
    transcript = "\n".join(
        f"{ '使用者' if item.get('role') == 'user' else '助理' }: {item.get('content', '')}"
        for item in history
        if item.get("role") in {"user", "assistant"}
    )
    return (
        "<conversation_history>\n"
        "以下是同一對話先前的問答，僅用來理解本輪問題的指涉。\n"
        f"{transcript}\n"
        "</conversation_history>\n\n"
        f"<current_question>\n{question}\n</current_question>"
    )


def grounded_answer(
    question: str,
    vectorstore: Optional[FAISS],
    top_k: int,
    on_content_delta: Optional[Callable[[str], None]] = None,
    system_prompt: str = "",
    conversation_history: Optional[List[Dict[str, str]]] = None,
) -> Dict[str, Any]:
    history = conversation_history or []
    retrieval_question = _conversation_retrieval_query(question, history)
    model_question = _conversation_question(question, history)
    rag_debug(f"grounded_answer START question={question!r} top_k={top_k}")
    try:
        candidates = retrieve_candidates(retrieval_question, vectorstore, top_k)
        rag_debug(f"hybrid retrieval OK candidates={len(candidates)}")
        for idx, item in enumerate(candidates[:5], start=1):
            doc = item.get("doc")
            preview = re.sub(r"\s+", " ", getattr(doc, "page_content", "") or "")[:180]
            rag_debug(
                f"candidate #{idx}: dense_rank={item.get('rank')} lexical_rank={item.get('lexical_rank')} "
                f"distance={item.get('distance')} rrf={item.get('rrf_score')} preview={preview!r}"
            )
    except Exception as exc:
        logging.exception("hybrid retrieval failed: %s", exc)
        rag_debug(f"hybrid retrieval ERROR {type(exc).__name__}: {exc}")
        candidates = []

    if not candidates:
        rag_debug("grounded_answer STOP: no candidates")
        return {
            "answer": NO_INFO_ANSWER,
            "sources": [],
            "candidates": [],
            "best_score": None,
            "grounded": False,
            "retrieved_count": 0,
            "llm_context": "",
            "llm_prompt": "",
            "llm_raw_answer": "",
            "llm_thinking": "",
            "llm_error": "",
            "rerank_error": "",
            "token_stats": {
                "retrieval_candidates": 0,
                "selected_chunks": 0,
                "context_chars": 0,
            },
        }

    max_rerank_candidates = min(len(candidates), max(60, int(top_k) * 6))
    grouped: Dict[str, List[Dict[str, Any]]] = {}
    source_order: List[str] = []
    for item in candidates:
        doc = item["doc"]
        source = str(doc.metadata.get("source_doc_name") or doc.metadata.get("source") or "未命名來源")
        if source not in grouped:
            grouped[source] = []
            source_order.append(source)
        grouped[source].append(item)

    rerank_pool: List[Dict[str, Any]] = []
    used_ids = set()
    for depth in range(3):
        for source in source_order:
            docs_for_source = grouped[source]
            if depth >= len(docs_for_source):
                continue
            item = docs_for_source[depth]
            doc_id = id(item["doc"])
            if doc_id in used_ids:
                continue
            rerank_pool.append(item)
            used_ids.add(doc_id)
            if len(rerank_pool) >= max_rerank_candidates:
                break
        if len(rerank_pool) >= max_rerank_candidates:
            break

    if len(rerank_pool) < max_rerank_candidates:
        for item in candidates:
            doc_id = id(item["doc"])
            if doc_id in used_ids:
                continue
            rerank_pool.append(item)
            used_ids.add(doc_id)
            if len(rerank_pool) >= max_rerank_candidates:
                break

    rerank_error = ""
    try:
        ranked_pairs = rerank_documents(question, [item["doc"] for item in rerank_pool])
        by_doc_id = {id(doc): score for doc, score in ranked_pairs}
        reranked = sorted(
            rerank_pool,
            key=lambda item: by_doc_id.get(id(item["doc"]), float("-inf")),
            reverse=True,
        )
        for idx, item in enumerate(reranked, start=1):
            item["rerank_score"] = float(by_doc_id.get(id(item["doc"]), 0.0))
            item["rerank_rank"] = idx
        rag_debug(f"reranker OK pool={len(rerank_pool)} reranked={len(reranked)}")
        for idx, item in enumerate(reranked[:5], start=1):
            doc = item["doc"]
            preview = re.sub(r"\s+", " ", doc.page_content or "")[:180]
            rag_debug(f"reranked #{idx}: score={item.get('rerank_score')} preview={preview!r}")
    except Exception as exc:
        rerank_error = f"{type(exc).__name__}: {exc}"
        logging.exception("reranker failed; falling back to hybrid order: %s", exc)
        rag_debug(f"reranker ERROR {rerank_error}; fallback to hybrid order")
        reranked = rerank_pool
        for idx, item in enumerate(reranked, start=1):
            item["rerank_score"] = None
            item["rerank_rank"] = idx

    selected = reranked[:5]
    retrieved_docs = [item["doc"] for item in selected]
    selected_ids = {id(item["doc"]) for item in selected}

    rag_debug(f"selected docs for LLM={len(retrieved_docs)}")
    generation = answer_from_documents(
        model_question,
        retrieved_docs,
        measure_streaming=True,
        on_content_delta=on_content_delta,
        system_prompt=system_prompt,
    )
    answer = generation.get("answer") or NO_INFO_ANSWER
    rag_debug(
        f"LLM generation answer={answer!r} error={generation.get('error')!r} "
        f"context_chars={len(generation.get('context', '') or '')}"
    )

    diagnostics = [
        _candidate_view(item, id(item["doc"]) in selected_ids)
        for item in reranked[:10]
    ]

    sources = []
    seen = set()
    if answer != NO_INFO_ANSWER:
        for item in selected:
            doc = item["doc"]
            name = doc.metadata.get("source_doc_name") or doc.metadata.get("source") or "未命名來源"
            chunk = doc.metadata.get("chunk_id", "")
            key = (name, chunk)
            if key in seen:
                continue
            seen.add(key)
            sources.append(
                {
                    "name": name,
                    "score": float(item["distance"]) if item.get("distance") is not None else None,
                    "lexical_rank": item.get("lexical_rank"),
                    "lexical_score": item.get("lexical_score"),
                    "rrf_score": item.get("rrf_score"),
                    "rerank_score": item.get("rerank_score"),
                    "chunk": chunk,
                    "section": doc.metadata.get("section_title", ""),
                    "preview": (doc.page_content or "")[:320],
                }
            )

    grounded = answer != NO_INFO_ANSWER and bool(sources)
    token_stats = {
        "retrieval_candidates": len(candidates),
        "selected_chunks": len(retrieved_docs),
        "context_chars": len(generation.get("context", "") or ""),
        **(generation.get("metrics") or {}),
    }
    return {
        "answer": answer if grounded else NO_INFO_ANSWER,
        "sources": sources,
        "candidates": diagnostics,
        "best_score": float(candidates[0]["distance"]) if candidates[0].get("distance") is not None else None,
        "grounded": grounded,
        "retrieved_count": len(retrieved_docs),
        "llm_context": generation.get("context", ""),
        "llm_prompt": generation.get("prompt", ""),
        "llm_raw_answer": generation.get("raw_answer", ""),
        "llm_thinking": generation.get("thinking", ""),
        "llm_error": generation.get("error", ""),
        "rerank_error": rerank_error,
        "token_stats": token_stats,
    }



#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Flask version of the SSAS RAG administration UI.

- HTTP/TCP port: 9001
- No Streamlit dependency
- Reuses the existing rag_core.py, ini.json, FAISS index, registry/cache,
  Ollama/Nemotron, multilingual-E5, hybrid retrieval and reranker.
- Provides the same main functional areas as app.py:
    1) RAG test
    2) Knowledge-base management
    3) Chat logs
    4) User records

Run:
    python ragmain.py

Then open:
    http://127.0.0.1:9001
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import logging
import os
import queue
import re
import shutil
import sqlite3
import threading
import uuid
from collections import OrderedDict, deque
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Deque, Dict, List, Optional, Tuple

import requests
from flask import Flask, Response, jsonify, render_template_string, request
from werkzeug.datastructures import FileStorage
from PyPDF2 import PdfReader
from langchain_core.documents import Document
from langchain_community.vectorstores import FAISS

import rag_core
from rag_core import (
    EMBEDDING_PROFILE,
    NO_INFO_ANSWER,
    answer_from_documents,
    build_chunks_with_metadata,
    embeddings,
    hybrid_retrieve_candidates,
    load_vectorstore_if_exists,
    rerank_documents,
    split_document_by_sections,
)

try:
    import pdfplumber
except ImportError:
    pdfplumber = None

try:
    import fitz  # PyMuPDF, optional OCR renderer
except ImportError:
    fitz = None

try:
    import pytesseract
    from PIL import Image
except ImportError:
    pytesseract = None
    Image = None


# -----------------------------------------------------------------------------
# Configuration
# -----------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent
HOST = "0.0.0.0"

parser = argparse.ArgumentParser(description="RAG administration UI")
parser.add_argument(
    "--ini",
    default=str(BASE_DIR / "ini.json"),
    help="JSON 設定檔，例如 qiguan.json",
)
parser.add_argument(
    "--port",
    type=int,
    default=9001,
    help="Flask TCP port，例如 9001",
)
ARGS = parser.parse_args()

CONFIG_PATH = Path(ARGS.ini).expanduser().resolve()
TCP_PORT = ARGS.port

TABLE_STAGE_NAMES = [
    "專案工作計畫書",
    "第一期成果報告書",
    "第二期成果報告書",
    "第三期成果報告書",
    "總結報告書",
]

DEFAULT_RAG_TOP_K = 10
MAX_SYSTEM_PROMPT_CHARS = 4000
MIN_PAGE_TEXT_CHARS = 40
CACHE_DIRNAME = "source_cache"
REGISTRY_FILENAME = "knowledge_registry.json"
KNOWLEDGE_BASES_FILENAME = "knowledge_bases.json"

if not CONFIG_PATH.exists():
    raise FileNotFoundError(f"找不到設定檔：{CONFIG_PATH}")

with CONFIG_PATH.open("r", encoding="utf-8") as fp:
    CONFIG = json.load(fp)

MAX_CHAT_TURNS = max(1, min(int(CONFIG.get("chat_session_turns", 6)), 20))
MAX_CHAT_SESSIONS = max(20, int(CONFIG.get("chat_max_sessions", 2000)))
MAX_CHAT_INPUT_CHARS = max(500, int(CONFIG.get("chat_max_input_chars", 4000)))

HOME_PATH = str(Path(CONFIG["homepath"]).expanduser().resolve())

CASENAME = str(CONFIG.get("casename", "")).strip().strip("/")
if not CASENAME:
    raise ValueError("設定檔缺少 casename，例如：\"casename\": \"qiguan\"")
if not re.fullmatch(r"[A-Za-z0-9_-]+", CASENAME):
    raise ValueError(f"casename 僅允許英文字母、數字、底線與連字號：{CASENAME!r}")
API_PREFIX = f"/{CASENAME}/api"

PAGE_TITLE = CONFIG.get("page_title", "SSAS RAG Admin")
MAIN_TITLE = CONFIG.get("main_title", "SSAS RAG 管理")
AVATOR_INFO = CONFIG.get("avator_info", "輸入問題測試 RAG")
LINE_URL = CONFIG.get("line_url", "")
DEFAULT_SYSTEM_PROMPT = str(CONFIG.get("default_system_prompt", "")).strip()
NO_INFO_ANSWER = str(CONFIG.get("no_info_answer", NO_INFO_ANSWER)).strip() or NO_INFO_ANSWER
rag_core.NO_INFO_ANSWER = NO_INFO_ANSWER
PROJECT_OLLAMA_BASE_URL = str(
    CONFIG.get("ollama_base_url", rag_core.OLLAMA_BASE_URL)
).strip().rstrip("/")
if PROJECT_OLLAMA_BASE_URL:
    rag_core.OLLAMA_BASE_URL = PROJECT_OLLAMA_BASE_URL


VECTOR_PATH = os.path.join(HOME_PATH, "knowledges")
os.makedirs(VECTOR_PATH, exist_ok=True)

# These paths are relative to homepath in the selected --ini file.
SERVICE_LOG_PATH = os.path.join(
    HOME_PATH,
    CONFIG.get("ssas_line_log", "ssas_line.log"),
)
SQLITE_PATH = os.path.join(
    HOME_PATH,
    CONFIG.get("chat_db", "ssas_chat.db"),
)
LOGFILE = os.path.join(HOME_PATH, CONFIG.get("logfile", "mirror.log"))
PENDING_UPLOAD_DIR = os.path.join(
    HOME_PATH,
    CONFIG.get("knowledge_upload_staging", "knowledge_upload_staging"),
)
os.makedirs(PENDING_UPLOAD_DIR, exist_ok=True)

logging.basicConfig(
    filename=LOGFILE,
    filemode="a",
    format="%(asctime)s %(levelname)s %(message)s",
    encoding="utf-8",
    level=logging.INFO,
)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = int(CONFIG.get("flask_max_upload_mb", 1024)) * 1024 * 1024
try:
    app.json.ensure_ascii = False
except Exception:
    pass

# Flask is multi-request. Keep one shared vectorstore and serialize model work.
VECTOR_LOCK = threading.RLock()
MODEL_LOCK = threading.RLock()
INIT_LOCK = threading.RLock()
KNOWLEDGE_BASES_LOCK = threading.RLock()
CHAT_HISTORY_LOCK = threading.RLock()
CHAT_HISTORIES: "OrderedDict[str, Deque[Dict[str, str]]]" = OrderedDict()
VECTORSTORE: Optional[FAISS] = None
INITIALIZED = False
MIGRATION_MESSAGE = ""


# -----------------------------------------------------------------------------
# Generic helpers
# -----------------------------------------------------------------------------
def utc_now_iso() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def ensure_parent(path: str) -> None:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def uploaded_file_bytes(uploaded_file) -> bytes:
    uploaded_file.stream.seek(0)
    data = uploaded_file.stream.read()
    uploaded_file.stream.seek(0)
    return data


def uploaded_file_name(uploaded_file) -> str:
    return uploaded_file.filename or "uploaded.pdf"


def normalize_batch_id(value: str) -> Optional[str]:
    value = (value or "").strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{8,100}", value):
        return value
    return None


def normalize_knowledge_base_id(value: str) -> Optional[str]:
    value = (value or "").strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{1,80}", value):
        return value
    return None


def knowledge_bases_path() -> str:
    return os.path.join(VECTOR_PATH, KNOWLEDGE_BASES_FILENAME)


def save_knowledge_bases(catalog: Dict[str, Any]) -> None:
    path = knowledge_bases_path()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    catalog["version"] = 1
    temporary = f"{path}.tmp"
    with open(temporary, "w", encoding="utf-8") as fp:
        json.dump(catalog, fp, ensure_ascii=False, indent=2)
    os.replace(temporary, path)


def load_knowledge_bases() -> Dict[str, Any]:
    """Load the named knowledge-base catalog without inventing a default entry."""
    with KNOWLEDGE_BASES_LOCK:
        path = knowledge_bases_path()
        data: Dict[str, Any] = {}
        if os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as fp:
                    loaded = json.load(fp)
                if isinstance(loaded, dict):
                    data = loaded
            except Exception as exc:
                logging.error("failed to load knowledge-base catalog path=%s error=%s", path, exc)

        libraries = data.get("libraries")
        if not isinstance(libraries, list):
            libraries = []
        valid_libraries = []
        seen_ids = set()
        for item in libraries:
            if not isinstance(item, dict):
                continue
            knowledge_id = normalize_knowledge_base_id(str(item.get("id", "")))
            name = str(item.get("name", "")).strip()
            index_path = str(item.get("index_path", "")).strip()
            if not knowledge_id or not name or not index_path or knowledge_id in seen_ids:
                continue
            # Remove the one-off legacy entry created by the earlier single-index design.
            if knowledge_id == "default":
                continue
            normalized = dict(item)
            normalized["id"] = knowledge_id
            normalized["name"] = name[:100]
            normalized["index_path"] = os.path.abspath(os.path.expanduser(index_path))
            normalized["system_prompt"] = str(item.get("system_prompt", "")).strip()[
                :MAX_SYSTEM_PROMPT_CHARS
            ]
            valid_libraries.append(normalized)
            seen_ids.add(knowledge_id)

        active_id = normalize_knowledge_base_id(str(data.get("active_id", "")))
        if active_id not in {item["id"] for item in valid_libraries}:
            active_id = valid_libraries[0]["id"] if valid_libraries else ""

        valid_ids = {item["id"] for item in valid_libraries}
        if "line_active_id" not in data:
            # One-time migration: preserve whichever library LINE used previously.
            line_active_id = active_id
        else:
            line_active_id = normalize_knowledge_base_id(str(data.get("line_active_id", ""))) or ""
            if line_active_id and line_active_id not in valid_ids:
                line_active_id = active_id

        normalized_catalog = {
            "version": 1,
            "active_id": active_id,
            "line_active_id": line_active_id,
            "libraries": valid_libraries,
        }
        if normalized_catalog != data:
            save_knowledge_bases(normalized_catalog)
        return normalized_catalog


def get_knowledge_base(knowledge_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
    catalog = load_knowledge_bases()
    # Each service instance is pinned to the KB selected in its own --ini file.
    # An explicit ID is used only by operations that target a specific library.
    target_id = knowledge_id if knowledge_id is not None else str(CONFIG.get("faiss", ""))
    return next(
        (dict(item) for item in catalog.get("libraries", []) if item.get("id") == target_id),
        None,
    )


def active_knowledge_base() -> Optional[Dict[str, Any]]:
    return get_knowledge_base()


def active_dbpath() -> str:
    item = active_knowledge_base()
    return str(item["index_path"]) if item else ""


def create_knowledge_base(name: str, system_prompt: str = "") -> Dict[str, Any]:
    name = re.sub(r"\s+", " ", (name or "").strip())
    system_prompt = (system_prompt or "").strip()
    if not name:
        raise ValueError("請輸入知識庫名稱")
    if len(name) > 100:
        raise ValueError("知識庫名稱不可超過 100 個字元")
    if len(system_prompt) > MAX_SYSTEM_PROMPT_CHARS:
        raise ValueError(f"System Prompt 不可超過 {MAX_SYSTEM_PROMPT_CHARS} 個字元")

    with KNOWLEDGE_BASES_LOCK:
        catalog = load_knowledge_bases()
        if any(str(item.get("name", "")).casefold() == name.casefold() for item in catalog["libraries"]):
            raise ValueError("已有相同名稱的知識庫")
        knowledge_id = f"kb_{uuid.uuid4().hex[:12]}"
        root = os.path.join(VECTOR_PATH, "library_stores", knowledge_id)
        item = {
            "id": knowledge_id,
            "name": name,
            "system_prompt": system_prompt,
            "index_path": os.path.join(root, "faiss"),
            "created_at": utc_now_iso(),
        }
        os.makedirs(root, exist_ok=True)
        catalog["libraries"].append(item)
        save_knowledge_bases(catalog)
        return dict(item)


def pending_batch_dir(batch_id: str) -> str:
    return os.path.join(PENDING_UPLOAD_DIR, batch_id)


def pending_manifest_path(batch_id: str) -> str:
    return os.path.join(pending_batch_dir(batch_id), "manifest.json")


def load_pending_manifest(batch_id: str) -> Dict[str, Any]:
    path = pending_manifest_path(batch_id)
    if not os.path.exists(path):
        return {"version": 1, "batch_id": batch_id, "files": []}
    try:
        with open(path, "r", encoding="utf-8") as fp:
            data = json.load(fp)
        if not isinstance(data, dict):
            raise ValueError("manifest is not dict")
        data.setdefault("version", 1)
        data.setdefault("batch_id", batch_id)
        data.setdefault("files", [])
        return data
    except Exception as exc:
        logging.warning("failed to load upload manifest batch=%s error=%s", batch_id, exc)
        return {"version": 1, "batch_id": batch_id, "files": []}


def save_pending_manifest(batch_id: str, manifest: Dict[str, Any]) -> None:
    batch_dir = pending_batch_dir(batch_id)
    os.makedirs(batch_dir, exist_ok=True)
    manifest["version"] = 1
    manifest["batch_id"] = batch_id
    with open(pending_manifest_path(batch_id), "w", encoding="utf-8") as fp:
        json.dump(manifest, fp, ensure_ascii=False, indent=2)


def safe_original_filename(name: str) -> str:
    # Only keep the final path component; preserve Chinese filenames.
    cleaned = (name or "uploaded.pdf").replace("\\", "/")
    return cleaned.rsplit("/", 1)[-1] or "uploaded.pdf"


def stage_pdf_files(batch_id: str, knowledge_id: str, pdf_docs) -> Dict[str, Any]:
    manifest = load_pending_manifest(batch_id)
    manifest_knowledge_id = str(manifest.get("knowledge_id", "")).strip()
    if manifest_knowledge_id and manifest_knowledge_id != knowledge_id:
        return {
            "ok": False,
            "message": "這批待處理 PDF 屬於另一個知識庫，請切回原知識庫或清除後重新上傳。",
        }
    manifest["knowledge_id"] = knowledge_id
    existing_hashes = {str(x.get("sha256", "")) for x in manifest.get("files", [])}
    staged = []
    skipped = []

    for pdf in pdf_docs:
        original_name = safe_original_filename(pdf.filename or "uploaded.pdf")
        if not original_name.lower().endswith(".pdf"):
            skipped.append({"name": original_name, "reason": "不是 PDF"})
            continue

        file_id = uuid.uuid4().hex
        storage_name = f"{file_id}.pdf"
        batch_dir = pending_batch_dir(batch_id)
        os.makedirs(batch_dir, exist_ok=True)
        destination = os.path.join(batch_dir, storage_name)

        digest = hashlib.sha256()
        size_bytes = 0
        pdf.stream.seek(0)
        with open(destination, "wb") as out:
            while True:
                chunk = pdf.stream.read(1024 * 1024)
                if not chunk:
                    break
                out.write(chunk)
                digest.update(chunk)
                size_bytes += len(chunk)
        pdf.stream.seek(0)

        source_hash = digest.hexdigest()
        if source_hash in existing_hashes:
            try:
                os.remove(destination)
            except OSError:
                pass
            skipped.append({"name": original_name, "reason": "此批次已存在相同檔案"})
            continue

        entry = {
            "id": file_id,
            "name": original_name,
            "storage_name": storage_name,
            "size_bytes": size_bytes,
            "sha256": source_hash,
            "uploaded_at": utc_now_iso(),
        }
        manifest["files"].append(entry)
        existing_hashes.add(source_hash)
        staged.append(entry)

    save_pending_manifest(batch_id, manifest)
    return {
        "ok": True,
        "batch_id": batch_id,
        "knowledge_id": knowledge_id,
        "staged": staged,
        "skipped": skipped,
        "files": manifest.get("files", []),
    }


def clear_pending_batch(batch_id: str) -> None:
    path = pending_batch_dir(batch_id)
    if os.path.isdir(path):
        shutil.rmtree(path, ignore_errors=True)


def clean_text(text: str) -> str:
    if not text:
        return ""
    text = text.replace("\x00", " ").replace("\u3000", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n[ \t]+", "\n", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"(?m)^\s*\d{1,4}\s*$", "", text)
    return text.strip()


def normalize_compact_text(text: str) -> str:
    compact = text.replace("\u3000", "")
    return re.sub(r"\s+", "", compact)


# -----------------------------------------------------------------------------
# PDF extraction / cleaning
# -----------------------------------------------------------------------------
def format_table_as_text(table, table_index: int, page_number: int) -> str:
    cleaned_rows: List[List[str]] = []
    for row in table or []:
        if not row:
            continue
        cleaned_row = [clean_text((cell or "").replace("\n", " ")) for cell in row]
        if any(cleaned_row):
            cleaned_rows.append(cleaned_row)

    if not cleaned_rows:
        return ""

    header = cleaned_rows[0]
    body_rows = cleaned_rows[1:]
    nonempty_header = sum(bool(x) for x in header)
    use_header = bool(body_rows) and nonempty_header >= max(1, len(header) // 2)

    lines = [f"[表格 page={page_number} table={table_index}]"]
    if use_header:
        for row_no, row in enumerate(body_rows, start=1):
            pairs = []
            for idx, value in enumerate(row):
                if not value:
                    continue
                col = header[idx] if idx < len(header) and header[idx] else f"欄位{idx + 1}"
                pairs.append(f"{col}：{value}")
            if pairs:
                lines.append(f"第{row_no}列｜" + "；".join(pairs))
    else:
        for row_no, row in enumerate(cleaned_rows, start=1):
            values = [v for v in row if v]
            if values:
                lines.append(f"第{row_no}列｜" + "；".join(values))
    return "\n".join(lines).strip()


def ocr_pdf_page(pdf_bytes: bytes, page_index: int, lang: str = "chi_tra+eng") -> str:
    if fitz is None or pytesseract is None or Image is None:
        return ""
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        page = doc.load_page(page_index)
        pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
        image = Image.open(io.BytesIO(pix.tobytes("png")))
        text = pytesseract.image_to_string(image, lang=lang)
        doc.close()
        return clean_text(text)
    except Exception as exc:
        logging.warning("OCR failed page=%s error=%s", page_index + 1, exc)
        return ""


def extract_pdf_content(pdf_file, ocr_enabled: bool = True) -> Dict[str, Any]:
    pdf_bytes = uploaded_file_bytes(pdf_file)
    source_hash = sha256_bytes(pdf_bytes)
    source_name = uploaded_file_name(pdf_file)
    pages: List[Dict[str, Any]] = []

    if pdfplumber is not None:
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            for page_idx, page in enumerate(pdf.pages):
                page_no = page_idx + 1
                raw_text = clean_text(page.extract_text() or "")
                table_blocks = []
                try:
                    for table_idx, table in enumerate(page.extract_tables() or [], start=1):
                        table_text = format_table_as_text(table, table_idx, page_no)
                        if table_text:
                            table_blocks.append(table_text)
                except Exception as exc:
                    logging.warning(
                        "table extraction failed doc=%s page=%s error=%s",
                        source_name,
                        page_no,
                        exc,
                    )

                ocr_text = ""
                extraction_mode = "text"
                if ocr_enabled and len(re.sub(r"\s+", "", raw_text)) < MIN_PAGE_TEXT_CHARS:
                    ocr_text = ocr_pdf_page(pdf_bytes, page_idx)
                    if ocr_text:
                        extraction_mode = "ocr"

                parts = []
                if raw_text:
                    parts.append(raw_text)
                elif ocr_text:
                    parts.append(ocr_text)
                if table_blocks:
                    parts.extend(table_blocks)

                merged = clean_text("\n\n".join(parts))
                if merged:
                    pages.append(
                        {
                            "page_number": page_no,
                            "text": merged,
                            "mode": extraction_mode,
                            "table_count": len(table_blocks),
                            "char_count": len(merged),
                        }
                    )
    else:
        reader = PdfReader(io.BytesIO(pdf_bytes))
        for page_idx, page in enumerate(reader.pages):
            page_no = page_idx + 1
            raw_text = clean_text(page.extract_text() or "")
            ocr_text = ""
            extraction_mode = "text"
            if ocr_enabled and len(re.sub(r"\s+", "", raw_text)) < MIN_PAGE_TEXT_CHARS:
                ocr_text = ocr_pdf_page(pdf_bytes, page_idx)
                if ocr_text:
                    extraction_mode = "ocr"
            merged = raw_text or ocr_text
            if merged:
                pages.append(
                    {
                        "page_number": page_no,
                        "text": merged,
                        "mode": extraction_mode,
                        "table_count": 0,
                        "char_count": len(merged),
                    }
                )

    merged_text = "\n\n".join(
        f"[第 {p['page_number']} 頁]\n{p['text']}" for p in pages if p["text"]
    ).strip()
    return {
        "source_doc_name": source_name,
        "source_hash": source_hash,
        "text": merged_text,
        "pages": pages,
        "page_count": len(pages),
        "ocr_pages": sum(p["mode"] == "ocr" for p in pages),
        "table_count": sum(p["table_count"] for p in pages),
    }


def get_pdf_text(pdf_docs, ocr_enabled: bool = True) -> List[Dict[str, Any]]:
    documents = []
    for pdf in pdf_docs:
        source_name = uploaded_file_name(pdf)
        try:
            parsed = extract_pdf_content(pdf, ocr_enabled=ocr_enabled)
        except Exception as exc:
            logging.exception("PDF extraction failed doc=%s error=%s", source_name, exc)
            raise RuntimeError(
                f"PDF 解析失敗「{source_name}」：{type(exc).__name__}: {exc}"
            ) from exc
        if parsed["text"]:
            documents.append(parsed)
        else:
            logging.warning("PDF contains no extractable text doc=%s", source_name)
    return documents


# -----------------------------------------------------------------------------
# Registry / cache / FAISS management
# -----------------------------------------------------------------------------
def registry_path(dbpath: str) -> str:
    return os.path.join(os.path.dirname(dbpath), REGISTRY_FILENAME)


def source_cache_dir(dbpath: str) -> str:
    return os.path.join(os.path.dirname(dbpath), CACHE_DIRNAME)


def load_registry(dbpath: str) -> Dict[str, Any]:
    path = registry_path(dbpath)
    if not os.path.exists(path):
        return {"version": 2, "embedding_profile": EMBEDDING_PROFILE, "documents": []}
    try:
        with open(path, "r", encoding="utf-8") as fp:
            data = json.load(fp)
        if not isinstance(data, dict):
            raise ValueError("registry is not dict")
        data.setdefault("version", 1)
        data.setdefault("documents", [])
        return data
    except Exception as exc:
        logging.error("failed to load registry path=%s error=%s", path, exc)
        return {"version": 2, "embedding_profile": EMBEDDING_PROFILE, "documents": []}


def save_registry(dbpath: str, registry: Dict[str, Any]) -> None:
    path = registry_path(dbpath)
    ensure_parent(path)
    registry["version"] = max(int(registry.get("version", 1)), 2)
    registry["embedding_profile"] = EMBEDDING_PROFILE
    with open(path, "w", encoding="utf-8") as fp:
        json.dump(registry, fp, ensure_ascii=False, indent=2)


def cache_parsed_source(dbpath: str, parsed: Dict[str, Any]) -> str:
    cache_dir = source_cache_dir(dbpath)
    os.makedirs(cache_dir, exist_ok=True)
    path = os.path.join(cache_dir, f"{parsed['source_hash']}.json")
    with open(path, "w", encoding="utf-8") as fp:
        json.dump(parsed, fp, ensure_ascii=False, indent=2)
    return path


def load_cached_parsed_source(dbpath: str, source_hash: str) -> Optional[Dict[str, Any]]:
    path = os.path.join(source_cache_dir(dbpath), f"{source_hash}.json")
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r", encoding="utf-8") as fp:
            return json.load(fp)
    except Exception:
        return None


def registry_cache_complete(dbpath: str, registry: Dict[str, Any]) -> bool:
    for item in registry.get("documents", []):
        source_hash = item.get("sha256", "")
        if not source_hash:
            return False
        if not os.path.exists(os.path.join(source_cache_dir(dbpath), f"{source_hash}.json")):
            return False
    return True


def build_schedule_table_summary_documents(text: str, source_doc_name: str) -> List[Document]:
    compact = normalize_compact_text(text)
    if "檢核階段" not in compact or "給付價款比例" not in compact:
        return []

    documents: List[Document] = []
    for idx, stage_name in enumerate(TABLE_STAGE_NAMES):
        next_stages = TABLE_STAGE_NAMES[idx + 1 :]
        lookahead_parts = [re.escape(name) for name in next_stages] + ["註1：", "四、", "$"]
        lookahead = "|".join(lookahead_parts)
        block_pattern = re.compile(re.escape(stage_name) + r"(.*?)(?=" + lookahead + r")", re.S)
        match = block_pattern.search(compact)
        if not match:
            continue

        block = stage_name + match.group(1)
        timing_match = re.search(re.escape(stage_name) + r"(.*?)(?=1\.)", block, re.S)
        payment_matches = re.findall(re.escape(stage_name) + r"經觀光署.*?。", block, re.S)
        timing = timing_match.group(1).strip() if timing_match else ""
        payment = payment_matches[-1].strip() if payment_matches else ""
        if not timing and not payment:
            continue

        summary_parts = [f"檢核階段：{stage_name}"]
        if timing:
            summary_parts.append(f"時程：{timing}")
        if payment:
            summary_parts.append(f"給付價款比例：{payment}")
        metadata = {
            "source_doc_name": source_doc_name,
            "parent_section": "專案範圍與交付項目",
            "section_title": f"表格摘要-{stage_name}",
            "order_index": 9990 + idx,
            "chunk_id": f"{source_doc_name}::table::{idx:03d}",
            "content_type": "derived_table_summary",
        }
        documents.append(Document(page_content="；".join(summary_parts), metadata=metadata))
    return documents


def parsed_to_documents(parsed: Dict[str, Any]) -> List[Document]:
    sections = split_document_by_sections(parsed["text"])
    docs = build_chunks_with_metadata(sections, parsed["source_doc_name"])
    for doc in docs:
        doc.metadata.setdefault("source_doc_name", parsed["source_doc_name"])
        doc.metadata["source_hash"] = parsed["source_hash"]
        doc.metadata.setdefault("content_type", "text")
    derived = build_schedule_table_summary_documents(parsed["text"], parsed["source_doc_name"])
    for doc in derived:
        doc.metadata["source_hash"] = parsed["source_hash"]
    return docs + derived


def get_vectorstore(documents: List[Document]) -> FAISS:
    return FAISS.from_documents(documents=documents, embedding=embeddings)


def safe_remove_vectorstore(dbpath: str) -> None:
    if os.path.isdir(dbpath):
        shutil.rmtree(dbpath)


def set_vectorstore(value: Optional[FAISS]) -> None:
    global VECTORSTORE
    with VECTOR_LOCK:
        VECTORSTORE = value


def get_vectorstore_snapshot() -> Optional[FAISS]:
    with VECTOR_LOCK:
        return VECTORSTORE


def same_dbpath(left: str, right: str) -> bool:
    return os.path.abspath(left) == os.path.abspath(right)


def set_vectorstore_for_dbpath(dbpath: str, value: Optional[FAISS]) -> None:
    current_dbpath = active_dbpath()
    if current_dbpath and same_dbpath(dbpath, current_dbpath):
        set_vectorstore(value)


def rebuild_vectorstore_from_registry(
    dbpath: str, registry: Dict[str, Any]
) -> Tuple[Optional[FAISS], int]:
    all_docs: List[Document] = []
    valid_docs_meta = []
    for item in registry.get("documents", []):
        parsed = load_cached_parsed_source(dbpath, item.get("sha256", ""))
        if not parsed:
            continue
        all_docs.extend(parsed_to_documents(parsed))
        valid_docs_meta.append(item)

    safe_remove_vectorstore(dbpath)
    if not all_docs:
        registry["documents"] = []
        registry["embedding_profile"] = EMBEDDING_PROFILE
        save_registry(dbpath, registry)
        set_vectorstore_for_dbpath(dbpath, None)
        return None, 0

    vectorstore = get_vectorstore(all_docs)
    vectorstore.save_local(dbpath)
    registry["documents"] = valid_docs_meta
    registry["embedding_profile"] = EMBEDDING_PROFILE
    save_registry(dbpath, registry)
    set_vectorstore_for_dbpath(dbpath, vectorstore)
    return vectorstore, len(all_docs)


def train_on_uploaded_pdfs(
    pdf_docs,
    dbpath: str,
    mode: str = "append",
    ocr_enabled: bool = True,
) -> Dict[str, Any]:
    parsed_docs = get_pdf_text(pdf_docs, ocr_enabled=ocr_enabled)
    if not parsed_docs:
        return {"ok": False, "message": "PDF 內容為空，無法建立知識庫"}

    registry = load_registry(dbpath)

    if (
        mode != "replace"
        and registry.get("documents")
        and registry.get("embedding_profile") != EMBEDDING_PROFILE
    ):
        if not registry_cache_complete(dbpath, registry):
            return {
                "ok": False,
                "message": "舊 FAISS 索引需要重建，但部分 PDF 快取已遺失；請使用『完全重建』重新上傳文件。",
            }
        rebuild_vectorstore_from_registry(dbpath, registry)
        registry = load_registry(dbpath)

    existing_hashes = {d.get("sha256") for d in registry.get("documents", [])}
    if mode == "replace":
        registry = {"version": 2, "embedding_profile": EMBEDDING_PROFILE, "documents": []}
        existing_hashes = set()
        safe_remove_vectorstore(dbpath)
        set_vectorstore_for_dbpath(dbpath, None)

    accepted: List[Dict[str, Any]] = []
    skipped: List[str] = []
    langchain_docs: List[Document] = []

    for parsed in parsed_docs:
        if parsed["source_hash"] in existing_hashes:
            skipped.append(parsed["source_doc_name"])
            continue
        cache_parsed_source(dbpath, parsed)
        docs = parsed_to_documents(parsed)
        if not docs:
            continue
        langchain_docs.extend(docs)
        registry["documents"].append(
            {
                "name": parsed["source_doc_name"],
                "sha256": parsed["source_hash"],
                "added_at": utc_now_iso(),
                "page_count": parsed["page_count"],
                "ocr_pages": parsed["ocr_pages"],
                "table_count": parsed["table_count"],
                "chunk_count": len(docs),
            }
        )
        existing_hashes.add(parsed["source_hash"])
        accepted.append(parsed)

    if not langchain_docs:
        return {
            "ok": False,
            "message": "沒有新增內容（可能都是重複檔案）",
            "skipped": skipped,
        }

    existing_store = None
    current_dbpath = active_dbpath()
    if mode != "replace" and current_dbpath and same_dbpath(dbpath, current_dbpath):
        existing_store = get_vectorstore_snapshot()
    if existing_store is None and mode != "replace":
        existing_store = load_vectorstore_if_exists(dbpath)

    if existing_store is not None:
        existing_store.add_documents(langchain_docs)
        vectorstore = existing_store
    else:
        vectorstore = get_vectorstore(langchain_docs)

    vectorstore.save_local(dbpath)
    save_registry(dbpath, registry)
    set_vectorstore_for_dbpath(dbpath, vectorstore)
    return {
        "ok": True,
        "message": f"知識庫更新完成：新增 {len(accepted)} 份文件、{len(langchain_docs)} chunks",
        "accepted": accepted,
        "skipped": skipped,
    }


def delete_knowledge_document(dbpath: str, sha256: str) -> Tuple[bool, str]:
    registry = load_registry(dbpath)
    before = len(registry.get("documents", []))
    registry["documents"] = [
        d for d in registry.get("documents", []) if d.get("sha256") != sha256
    ]
    if len(registry["documents"]) == before:
        return False, "找不到該文件"
    _, chunks = rebuild_vectorstore_from_registry(dbpath, registry)
    return True, f"已刪除並重建知識庫，目前 {chunks} chunks"


# -----------------------------------------------------------------------------
# RAG runtime diagnostics
# -----------------------------------------------------------------------------
RAG_DEBUG = os.getenv("RAG_DEBUG", "1").strip().lower() not in {"0", "false", "no", "off"}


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


# -----------------------------------------------------------------------------
# Logs / users
# -----------------------------------------------------------------------------
LINE_LOG_RE = re.compile(
    r"^(?P<ts>\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},\d+) .*?"
    r"(?P<channel>LINE|Website) chat completed session=(?P<session>\S+) "
    r"input_chars=(?P<input_chars>\d+) output_chars=(?P<output_chars>\d+)"
    r"(?: sources=(?P<sources>\d+))?"
)


def parse_service_log(log_path: str) -> List[Dict[str, Any]]:
    rows: List[Dict[str, Any]] = []
    if not log_path or not os.path.exists(log_path):
        return rows
    with open(log_path, "r", encoding="utf-8", errors="replace") as fp:
        for line in fp:
            match = LINE_LOG_RE.search(line.strip())
            if not match:
                continue
            d = match.groupdict()
            session = d["session"]
            user_key = session[len("line:user:") :] if session.startswith("line:user:") else session
            rows.append(
                {
                    "timestamp": d["ts"],
                    "channel": d["channel"].lower(),
                    "session": session,
                    "user_key": user_key,
                    "input_chars": int(d["input_chars"]),
                    "output_chars": int(d["output_chars"]),
                    "sources": int(d["sources"] or 0),
                }
            )
    return rows


def discover_sqlite_tables(db_path: str) -> List[str]:
    if not db_path or not os.path.exists(db_path):
        return []
    try:
        with sqlite3.connect(db_path) as conn:
            rows = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
            ).fetchall()
        return [r[0] for r in rows]
    except Exception:
        return []


def read_sqlite_table(
    db_path: str,
    table: str,
    limit: int = 500,
) -> Tuple[List[str], List[Tuple[Any, ...]]]:
    if table not in discover_sqlite_tables(db_path):
        return [], []
    with sqlite3.connect(db_path) as conn:
        cur = conn.execute(f'SELECT * FROM "{table}" ORDER BY rowid DESC LIMIT ?', (limit,))
        cols = [d[0] for d in cur.description]
        rows = cur.fetchall()
    return cols, rows


def count_sqlite_rows(db_path: str, table: str) -> int:
    if table not in discover_sqlite_tables(db_path):
        return 0
    with sqlite3.connect(db_path) as conn:
        row = conn.execute(f'SELECT COUNT(*) FROM "{table}"').fetchone()
    return int(row[0] if row else 0)


def json_safe_value(value: Any) -> Any:
    """Convert SQLite values to something Flask can JSON-encode safely."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, (bytes, bytearray, memoryview)):
        return bytes(value).hex()
    if isinstance(value, (datetime,)):
        return value.isoformat()
    return str(value)


def rows_to_dicts(cols: List[str], rows: List[Tuple[Any, ...]]) -> List[Dict[str, Any]]:
    return [
        {col: json_safe_value(value) for col, value in zip(cols, row)}
        for row in rows
    ]


def summarize_users(log_rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    stats: Dict[str, Dict[str, Any]] = {}
    for row in log_rows:
        key = row["user_key"]
        s = stats.setdefault(
            key,
            {
                "user_key": key,
                "channel": row["channel"],
                "sessions": set(),
                "messages": 0,
                "input_chars": 0,
                "output_chars": 0,
                "last_seen": row["timestamp"],
            },
        )
        s["sessions"].add(row["session"])
        s["messages"] += 1
        s["input_chars"] += row["input_chars"]
        s["output_chars"] += row["output_chars"]
        s["last_seen"] = max(s["last_seen"], row["timestamp"])

    out = []
    for s in stats.values():
        item = dict(s)
        item["sessions"] = len(item["sessions"])
        out.append(item)
    return sorted(out, key=lambda x: x["last_seen"], reverse=True)


# -----------------------------------------------------------------------------
# Initialization
# -----------------------------------------------------------------------------
def load_active_knowledge_store() -> str:
    """Load the active FAISS store and migrate its embedding profile if possible."""
    dbpath = active_dbpath()
    if not dbpath:
        set_vectorstore(None)
        return "尚未建立知識庫，請先輸入名稱建立第一個知識庫。"
    registry = load_registry(dbpath)
    migration_message = ""
    if registry.get("documents") and registry.get("embedding_profile") != EMBEDDING_PROFILE:
        if registry_cache_complete(dbpath, registry):
            _, chunk_count = rebuild_vectorstore_from_registry(dbpath, registry)
            migration_message = (
                f"已自動重建 FAISS：{chunk_count} chunks（E5 query/passage 語意索引）。"
            )
        else:
            migration_message = (
                "舊版 FAISS 與目前 E5 編碼格式不相容，而且部分來源快取遺失。"
                "請到『知識庫管理』選擇『完全重建』並重新上傳 PDF。"
            )
            set_vectorstore(None)
    else:
        set_vectorstore(load_vectorstore_if_exists(dbpath))
    return migration_message


def activate_knowledge_base(knowledge_id: str) -> Dict[str, Any]:
    global MIGRATION_MESSAGE
    knowledge_id = normalize_knowledge_base_id(knowledge_id or "") or ""
    with VECTOR_LOCK:
        with KNOWLEDGE_BASES_LOCK:
            catalog = load_knowledge_bases()
            item = next(
                (entry for entry in catalog.get("libraries", []) if entry.get("id") == knowledge_id),
                None,
            )
            if item is None:
                raise KeyError("找不到指定的知識庫")
            updated_config = dict(CONFIG)
            updated_config["faiss"] = knowledge_id
            temporary = CONFIG_PATH.with_suffix(CONFIG_PATH.suffix + ".tmp")
            fd = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            os.fchmod(fd, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as fp:
                json.dump(updated_config, fp, ensure_ascii=False, indent=2)
                fp.write("\n")
            os.replace(temporary, CONFIG_PATH)
            CONFIG.clear()
            CONFIG.update(updated_config)
            catalog["active_id"] = knowledge_id
            save_knowledge_bases(catalog)
        MIGRATION_MESSAGE = load_active_knowledge_store()
    return dict(item)


def select_active_knowledge_base_for_line() -> Dict[str, Any]:
    """Use the same per-application FAISS selection as the web RAG service."""
    item = active_knowledge_base()
    if item is None:
        raise RuntimeError("請在本服務的 --ini 設定檔指定有效的 faiss 知識庫 ID")
    return dict(item)


def ensure_initialized() -> None:
    global INITIALIZED, MIGRATION_MESSAGE
    if INITIALIZED:
        return
    with INIT_LOCK:
        if INITIALIZED:
            return

        load_knowledge_bases()
        MIGRATION_MESSAGE = load_active_knowledge_store()
        INITIALIZED = True


# -----------------------------------------------------------------------------
# Flask routes / JSON APIs
# -----------------------------------------------------------------------------
@app.get("/")
def index():
    ensure_initialized()
    return render_template_string(
        PAGE_HTML,
        page_title=PAGE_TITLE,
        main_title=MAIN_TITLE,
        avator_info=AVATOR_INFO,
        dbpath=active_dbpath(),
        log_path=SERVICE_LOG_PATH,
        sqlite_path=SQLITE_PATH,
        migration_message=MIGRATION_MESSAGE,
        default_top_k=DEFAULT_RAG_TOP_K,
        chat_session_turns=MAX_CHAT_TURNS,
        api_base=API_PREFIX,
    )


@app.get(f"{API_PREFIX}/status")
def api_status():
    ensure_initialized()
    active = active_knowledge_base()
    if active is None:
        return jsonify(
            {
                "ok": True,
                "documents": 0,
                "registry_chunks": 0,
                "index_chunks": 0,
                "ocr_pages": 0,
                "migration_message": MIGRATION_MESSAGE,
                "active_knowledge_base": None,
                "faiss": "",
                "service_log": SERVICE_LOG_PATH,
                "sqlite": SQLITE_PATH,
            }
        )
    dbpath = str(active["index_path"])
    registry = load_registry(dbpath)
    docs = registry.get("documents", [])
    vectorstore = get_vectorstore_snapshot()
    chunk_count = len(getattr(getattr(vectorstore, "docstore", None), "_dict", {}) or {}) if vectorstore else 0
    return jsonify(
        {
            "ok": True,
            "documents": len(docs),
            "registry_chunks": sum(int(d.get("chunk_count", 0)) for d in docs),
            "index_chunks": chunk_count,
            "ocr_pages": sum(int(d.get("ocr_pages", 0)) for d in docs),
            "migration_message": MIGRATION_MESSAGE,
            "active_knowledge_base": active,
            "faiss": dbpath,
            "service_log": SERVICE_LOG_PATH,
            "sqlite": SQLITE_PATH,
        }
    )


@app.post(f"{API_PREFIX}/chat")
def api_chat():
    ensure_initialized()
    payload = request.get_json(silent=True) or {}
    question = str(payload.get("question", "")).strip()
    session_id = normalize_chat_session_id(
        payload.get("session_id") or payload.get("sessionId")
    )
    try:
        top_k = max(2, min(12, int(payload.get("top_k", DEFAULT_RAG_TOP_K))))
    except Exception:
        top_k = DEFAULT_RAG_TOP_K

    if not question:
        return jsonify({"ok": False, "error": "請先輸入問題"}), 400
    if len(question) > MAX_CHAT_INPUT_CHARS:
        return jsonify(
            {
                "ok": False,
                "error": f"問題長度不可超過 {MAX_CHAT_INPUT_CHARS} 個字元",
            }
        ), 413

    vectorstore = get_vectorstore_snapshot()
    active = active_knowledge_base() or {}
    knowledge_prompt = str(active.get("system_prompt", "")).strip()
    effective_system_prompt = "\n\n".join(
        part for part in (knowledge_prompt, DEFAULT_SYSTEM_PROMPT) if part
    )
    chunk_count = len(getattr(getattr(vectorstore, "docstore", None), "_dict", {}) or {}) if vectorstore else 0
    rag_debug(f"/api/chat question={question!r} vectorstore_loaded={vectorstore is not None} chunks={chunk_count}")
    # For short acronym/name questions, confirm the literal token is present in the loaded docstore.
    query_terms = re.findall(r"[A-Za-z][A-Za-z0-9_.-]{1,30}", question)
    for term in query_terms[-3:]:
        if len(term) >= 3 and term.lower() not in {"what", "the", "is", "are", "who", "where", "when", "how"}:
            debug_docstore_term(vectorstore, term)

    events: queue.Queue[Dict[str, Any]] = queue.Queue()

    def run_chat() -> None:
        try:
            # Keep each conversation's history update in the same serialized
            # model section so concurrent turns cannot read stale history.
            with MODEL_LOCK:
                history = get_chat_history(session_id)
                if vectorstore is None:
                    result = {
                        "answer": NO_INFO_ANSWER,
                        "sources": [],
                        "candidates": [],
                        "grounded": False,
                        "retrieved_count": 0,
                        "llm_context": "",
                        "llm_prompt": "",
                        "llm_raw_answer": "",
                        "llm_thinking": "",
                        "llm_error": "FAISS 尚未載入或尚未建立知識庫",
                        "rerank_error": "",
                        "token_stats": {
                            "retrieval_candidates": 0,
                            "selected_chunks": 0,
                            "context_chars": 0,
                        },
                    }
                else:
                    result = grounded_answer(
                        question,
                        vectorstore,
                        top_k,
                        on_content_delta=lambda text: events.put(
                            {"type": "delta", "content": text}
                        ),
                        system_prompt=effective_system_prompt,
                        conversation_history=history,
                    )
                remember_chat_exchange(session_id, question, result.get("answer") or NO_INFO_ANSWER)

            rag_debug(
                f"/api/chat DONE grounded={result.get('grounded')} "
                f"retrieved_count={result.get('retrieved_count')} "
                f"candidates={len(result.get('candidates', []))} "
                f"llm_error={result.get('llm_error')!r}"
            )
            logging.info(
                "Website RAG Q=%r grounded=%s best_score=%s sources=%s A=%r",
                question,
                result.get("grounded"),
                result.get("best_score"),
                [s.get("name") for s in result.get("sources", [])],
                result.get("answer"),
            )
            events.put(
                {
                    "type": "done",
                    "data": {
                        "ok": True,
                        "question": question,
                        "session_id": session_id,
                        **result,
                    },
                }
            )
        except Exception as exc:
            logging.exception("Website streaming RAG failed: %s", exc)
            events.put({"type": "error", "error": f"{type(exc).__name__}: {exc}"})

    def generate_events():
        worker = threading.Thread(target=run_chat, daemon=True, name="website-rag-stream")
        worker.start()
        yield json.dumps({"type": "start"}, ensure_ascii=False) + "\n"
        while True:
            event = events.get()
            yield json.dumps(event, ensure_ascii=False) + "\n"
            if event.get("type") in {"done", "error"}:
                break

    return Response(
        generate_events(),
        mimetype="application/x-ndjson",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
        },
    )


@app.post(f"{API_PREFIX}/chat/reset")
def api_chat_reset():
    payload = request.get_json(silent=True) or {}
    supplied_session_id = payload.get("session_id") or payload.get("sessionId")
    if not supplied_session_id:
        return jsonify({"ok": False, "error": "session_id 不可為空"}), 400
    session_id = normalize_chat_session_id(supplied_session_id)
    clear_chat_history(session_id)
    return jsonify({"ok": True, "session_id": session_id})


@app.get(f"{API_PREFIX}/knowledge")
def api_knowledge():
    ensure_initialized()
    active = active_knowledge_base()
    if active is None:
        return jsonify(
            {
                "ok": True,
                "documents": [],
                "document_count": 0,
                "chunk_count": 0,
                "ocr_pages": 0,
                "embedding_profile": EMBEDDING_PROFILE,
                "knowledge_base": None,
            }
        )
    registry = load_registry(str(active["index_path"]))
    docs = registry.get("documents", [])
    return jsonify(
        {
            "ok": True,
            "documents": docs,
            "document_count": len(docs),
            "chunk_count": sum(int(d.get("chunk_count", 0)) for d in docs),
            "ocr_pages": sum(int(d.get("ocr_pages", 0)) for d in docs),
            "embedding_profile": registry.get("embedding_profile"),
            "knowledge_base": active,
        }
    )


@app.get(f"{API_PREFIX}/knowledge-bases")
def api_knowledge_bases():
    ensure_initialized()
    catalog = load_knowledge_bases()
    configured_id = str(CONFIG.get("faiss", ""))
    libraries = [
        {
            **item,
            "active": item.get("id") == configured_id,
            "line_active": item.get("id") == configured_id,
        }
        for item in catalog.get("libraries", [])
    ]
    return jsonify({
        "ok": True,
        "active_id": configured_id,
        "line_active_id": configured_id,
        "libraries": libraries,
    })


@app.post(f"{API_PREFIX}/knowledge-bases")
def api_knowledge_bases_create():
    ensure_initialized()
    payload = request.get_json(silent=True) or {}
    try:
        item = create_knowledge_base(
            str(payload.get("name", "")),
            str(payload.get("system_prompt", "")),
        )
        item = activate_knowledge_base(str(item["id"]))
    except ValueError as exc:
        return jsonify({"ok": False, "message": str(exc)}), 400
    return jsonify({
        "ok": True,
        "message": f"已建立並選用知識庫「{item['name']}」",
        "knowledge_base": item,
    }), 201


@app.post(f"{API_PREFIX}/knowledge-bases/<knowledge_id>/activate")
def api_knowledge_bases_activate(knowledge_id: str):
    ensure_initialized()
    try:
        item = activate_knowledge_base(knowledge_id)
    except KeyError as exc:
        return jsonify({"ok": False, "message": str(exc).strip("'\"")}), 404
    return jsonify(
        {
            "ok": True,
            "message": f"目前使用「{item['name']}」",
            "knowledge_base": item,
            "migration_message": MIGRATION_MESSAGE,
        }
    )


@app.post(f"{API_PREFIX}/knowledge/stage-upload")
def api_knowledge_stage_upload():
    """Upload PDFs to a temporary batch only; do not build FAISS yet."""
    ensure_initialized()
    batch_id = normalize_batch_id(request.form.get("batch_id", ""))
    if not batch_id:
        return jsonify({"ok": False, "message": "無效的上傳批次編號"}), 400
    knowledge_id = normalize_knowledge_base_id(request.form.get("knowledge_id", ""))
    knowledge_base = get_knowledge_base(knowledge_id)
    if not knowledge_id or knowledge_base is None:
        return jsonify({"ok": False, "message": "請先選擇有效的知識庫"}), 400

    pdf_docs = request.files.getlist("pdfs")
    pdf_docs = [f for f in pdf_docs if f and (f.filename or "").lower().endswith(".pdf")]
    if not pdf_docs:
        return jsonify({"ok": False, "message": "請先選擇 PDF"}), 400

    result = stage_pdf_files(batch_id, knowledge_id, pdf_docs)
    return jsonify(result), (200 if result.get("ok") else 409)


@app.get(f"{API_PREFIX}/knowledge/staged/<batch_id>")
def api_knowledge_staged(batch_id: str):
    ensure_initialized()
    normalized = normalize_batch_id(batch_id)
    if not normalized:
        return jsonify({"ok": False, "message": "無效的上傳批次編號"}), 400
    manifest = load_pending_manifest(normalized)
    return jsonify({
        "ok": True,
        "batch_id": normalized,
        "knowledge_id": manifest.get("knowledge_id"),
        "files": manifest.get("files", []),
    })


@app.delete(f"{API_PREFIX}/knowledge/staged/<batch_id>/<file_id>")
def api_knowledge_staged_delete_file(batch_id: str, file_id: str):
    ensure_initialized()
    normalized = normalize_batch_id(batch_id)
    if not normalized or not re.fullmatch(r"[A-Fa-f0-9]{32}", file_id or ""):
        return jsonify({"ok": False, "message": "無效的檔案或批次編號"}), 400

    manifest = load_pending_manifest(normalized)
    files = manifest.get("files", [])
    target = next((x for x in files if x.get("id") == file_id), None)
    if not target:
        return jsonify({"ok": False, "message": "找不到待處理檔案"}), 404

    storage_name = str(target.get("storage_name", ""))
    if storage_name:
        try:
            os.remove(os.path.join(pending_batch_dir(normalized), storage_name))
        except FileNotFoundError:
            pass
    manifest["files"] = [x for x in files if x.get("id") != file_id]
    save_pending_manifest(normalized, manifest)
    return jsonify({"ok": True, "message": "已移除待處理檔案", "files": manifest["files"]})


@app.delete(f"{API_PREFIX}/knowledge/staged/<batch_id>")
def api_knowledge_staged_clear(batch_id: str):
    ensure_initialized()
    normalized = normalize_batch_id(batch_id)
    if not normalized:
        return jsonify({"ok": False, "message": "無效的上傳批次編號"}), 400
    clear_pending_batch(normalized)
    return jsonify({"ok": True, "message": "已清除待處理 PDF"})


@app.post(f"{API_PREFIX}/knowledge/build")
def api_knowledge_build():
    """Build/update FAISS from PDFs that have already finished uploading."""
    ensure_initialized()
    payload = request.get_json(silent=True) or {}
    batch_id = normalize_batch_id(str(payload.get("batch_id", "")))
    if not batch_id:
        return jsonify({"ok": False, "message": "無效的上傳批次編號"}), 400

    mode = str(payload.get("mode", "append")).strip().lower()
    mode = "replace" if mode == "replace" else "append"
    ocr_raw = payload.get("ocr_enabled", True)
    if isinstance(ocr_raw, str):
        ocr_enabled = ocr_raw.strip().lower() in {"1", "true", "yes", "on"}
    else:
        ocr_enabled = bool(ocr_raw)

    manifest = load_pending_manifest(batch_id)
    staged = manifest.get("files", [])
    if not staged:
        return jsonify({"ok": False, "message": "沒有已上傳完成的 PDF，請先完成上傳"}), 400
    requested_knowledge_id = normalize_knowledge_base_id(str(payload.get("knowledge_id", "")))
    manifest_knowledge_id = normalize_knowledge_base_id(str(manifest.get("knowledge_id", "")))
    knowledge_id = manifest_knowledge_id or requested_knowledge_id
    knowledge_base = get_knowledge_base(knowledge_id)
    if not knowledge_id or knowledge_base is None:
        return jsonify({"ok": False, "message": "待處理 PDF 沒有對應到有效的知識庫"}), 400
    if requested_knowledge_id and requested_knowledge_id != knowledge_id:
        return jsonify({"ok": False, "message": "待處理 PDF 與目前選擇的知識庫不一致"}), 409
    dbpath = str(knowledge_base["index_path"])

    handles = []
    pdf_docs = []
    invalid_files = []
    try:
        for item in staged:
            path = os.path.join(pending_batch_dir(batch_id), str(item.get("storage_name", "")))
            display_name = str(item.get("name") or "uploaded.pdf")
            if not os.path.isfile(path):
                invalid_files.append(f"{display_name}（暫存檔遺失）")
                continue

            try:
                fp = open(path, "rb")
                magic = fp.read(5)
                fp.seek(0)
            except Exception as exc:
                invalid_files.append(f"{display_name}（無法讀取：{exc}）")
                continue

            if magic != b"%PDF-":
                fp.close()
                invalid_files.append(f"{display_name}（檔案內容不是有效 PDF）")
                continue

            handles.append(fp)
            pdf_docs.append(
                FileStorage(
                    stream=fp,
                    filename=display_name,
                    content_type="application/pdf",
                )
            )

        if invalid_files:
            return jsonify({
                "ok": False,
                "message": "部分待處理檔案無法建立 FAISS：" + "；".join(invalid_files),
                "stage": "validate_pdf",
                "invalid_files": invalid_files,
            }), 400

        if not pdf_docs:
            return jsonify({"ok": False, "message": "待處理 PDF 已遺失，請重新上傳"}), 400

        logging.info(
            "FAISS build start batch=%s mode=%s ocr=%s files=%s",
            batch_id, mode, ocr_enabled, [x.get("name") for x in staged],
        )
        try:
            with VECTOR_LOCK:
                result = train_on_uploaded_pdfs(
                    pdf_docs,
                    dbpath,
                    mode=mode,
                    ocr_enabled=ocr_enabled,
                )
        except Exception as exc:
            logging.exception(
                "FAISS build failed batch=%s mode=%s files=%s",
                batch_id, mode, [x.get("name") for x in staged],
            )
            return jsonify({
                "ok": False,
                "message": f"{type(exc).__name__}: {exc}",
                "stage": "build_faiss",
                "error_type": type(exc).__name__,
                "error": str(exc),
                "batch_id": batch_id,
                "staged_files": [x.get("name") for x in staged],
            }), 500

        if result.get("ok"):
            clear_pending_batch(batch_id)
            logging.info("FAISS build complete batch=%s message=%s", batch_id, result.get("message"))
        status = 200 if result.get("ok") else 400
        return jsonify(result), status
    finally:
        for fp in handles:
            try:
                fp.close()
            except Exception:
                pass


# Backward-compatible endpoint: existing scripts can still upload+build in one request.
@app.post(f"{API_PREFIX}/knowledge/upload")
def api_knowledge_upload():
    ensure_initialized()
    pdf_docs = request.files.getlist("pdfs")
    mode = request.form.get("mode", "append").strip().lower()
    mode = "replace" if mode == "replace" else "append"
    ocr_enabled = request.form.get("ocr_enabled", "true").lower() in {"1", "true", "yes", "on"}

    pdf_docs = [f for f in pdf_docs if f and (f.filename or "").lower().endswith(".pdf")]
    if not pdf_docs:
        return jsonify({"ok": False, "message": "請先上傳 PDF"}), 400

    knowledge_id = normalize_knowledge_base_id(request.form.get("knowledge_id", ""))
    knowledge_base = get_knowledge_base(knowledge_id) if knowledge_id else active_knowledge_base()
    if knowledge_base is None:
        return jsonify({"ok": False, "message": "請先建立並選擇知識庫"}), 400

    with VECTOR_LOCK:
        result = train_on_uploaded_pdfs(
            pdf_docs,
            str(knowledge_base["index_path"]),
            mode=mode,
            ocr_enabled=ocr_enabled,
        )
    status = 200 if result.get("ok") else 400
    return jsonify(result), status


@app.delete(f"{API_PREFIX}/knowledge/<sha256>")
def api_knowledge_delete(sha256: str):
    ensure_initialized()
    dbpath = active_dbpath()
    if not dbpath:
        return jsonify({"ok": False, "message": "請先建立並選擇知識庫"}), 400
    with VECTOR_LOCK:
        ok, message = delete_knowledge_document(dbpath, sha256)
    result: Dict[str, Any] = {"ok": ok, "message": message}
    return jsonify(result), (200 if ok else 404)


def notify_line_reload() -> Dict[str, Any]:
    if not LINE_URL:
        return {"ok": False, "message": "設定檔未設定 qiguan_line.py 的 line_url"}
    try:
        response = requests.get(LINE_URL, timeout=8)
        if response.ok:
            return {"ok": True, "message": "已通知 qiguan_line.py 重新載入知識庫"}
        return {
            "ok": False,
            "message": f"更新失敗 HTTP {response.status_code}: {response.text[:200]}",
        }
    except Exception as exc:
        return {"ok": False, "message": f"更新失敗：{exc}"}


@app.post(f"{API_PREFIX}/reload-line")
def api_reload_line():
    try:
        item = select_active_knowledge_base_for_line()
    except RuntimeError as exc:
        return jsonify({"ok": False, "message": str(exc)}), 400
    result = notify_line_reload()
    if result.get("ok"):
        result["message"] = f"已將「{item['name']}」更新為 LINE 知識庫"
    else:
        result["message"] = f"已指定「{item['name']}」為 LINE 知識庫，但{result['message']}"
    result["knowledge_base"] = item
    return jsonify(result), (200 if result.get("ok") else 502)


@app.get(f"{API_PREFIX}/logs")
def api_logs():
    tables = discover_sqlite_tables(SQLITE_PATH)
    cols, rows = read_sqlite_table(SQLITE_PATH, "_log")
    chat_rows = rows_to_dicts(cols, rows)

    return jsonify(
        {
            "ok": True,
            "log_path": SERVICE_LOG_PATH,
            "sqlite_path": SQLITE_PATH,
            "tables": tables,
            "selected_table": "_log" if "_log" in tables else "",
            "chat_count": count_sqlite_rows(SQLITE_PATH, "_log"),
            "sqlite_rows": chat_rows,
        }
    )


@app.get(f"{API_PREFIX}/users")
def api_users():
    tables = discover_sqlite_tables(SQLITE_PATH)
    cols, rows = read_sqlite_table(SQLITE_PATH, "_users")
    users = rows_to_dicts(cols, rows)

    return jsonify(
        {
            "ok": True,
            "users": users,
            "user_count": count_sqlite_rows(SQLITE_PATH, "_users"),
            "tables": tables,
            "selected_table": "_users" if "_users" in tables else "",
            "sqlite_rows": users,
            "sqlite_path": SQLITE_PATH,
        }
    )


@app.errorhandler(413)
def request_too_large(_exc):
    max_mb = CONFIG.get("flask_max_upload_mb", 1024)
    return jsonify({"ok": False, "message": f"上傳內容過大，限制為 {max_mb} MB"}), 413


# -----------------------------------------------------------------------------
# Single-file HTML GUI
# -----------------------------------------------------------------------------
PAGE_HTML = r"""
<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{{ page_title }}</title>
<style>
:root {
  color-scheme: light dark;
  --bg: #f6f7fb;
  --card: #ffffff;
  --text: #17181c;
  --muted: #68707d;
  --line: #e1e5eb;
  --soft: #f0f2f6;
  --primary: #2563eb;
  --primary2: #1d4ed8;
  --ok: #15803d;
  --warn: #a16207;
  --bad: #b91c1c;
  --code: #f7f8fa;
  --sidebar: #fbfcfe;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0d1117; --card: #151b23; --text: #e6edf3; --muted: #9da7b3;
    --line: #30363d; --soft: #202833; --primary: #4f8cff; --primary2: #76a4ff;
    --ok: #4ade80; --warn: #facc15; --bad: #f87171; --code: #0f141b; --sidebar:#111821;
  }
}
* { box-sizing: border-box; }
body { margin:0; font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background:var(--bg); color:var(--text); }
.shell { display:grid; grid-template-columns:290px minmax(0,1fr); min-height:100vh; }
aside { background:var(--sidebar); border-right:1px solid var(--line); padding:24px 18px; position:sticky; top:0; height:100vh; overflow:auto; }
main { padding:28px 34px 56px; min-width:0; }
h1 { margin:0 0 22px; font-size:29px; }
h2 { margin:0 0 16px; font-size:21px; }
h3 { margin:22px 0 12px; }
.caption,.muted { color:var(--muted); font-size:13px; line-height:1.5; }
.sidebar-title { font-weight:700; font-size:17px; margin-bottom:15px; }
.sidebar-block { border-top:1px solid var(--line); padding-top:16px; margin-top:18px; }
label { display:block; margin:10px 0 7px; font-weight:600; font-size:14px; }
input[type=text], input[type=number], select, textarea, input[type=file] { width:100%; border:1px solid var(--line); border-radius:8px; background:var(--card); color:var(--text); padding:10px 12px; }
input[type=range] { width:100%; }
button { border:0; border-radius:8px; padding:10px 14px; background:var(--soft); color:var(--text); cursor:pointer; font-weight:650; }
button:hover { filter:brightness(.97); }
button.primary { background:var(--primary); color:white; }
button.primary:hover { background:var(--primary2); }
button.danger { background:#fee2e2; color:#991b1b; }
button.full { width:100%; }
button:disabled { opacity:.55; cursor:wait; }
.tabs { display:flex; gap:6px; border-bottom:1px solid var(--line); margin-bottom:22px; overflow-x:auto; }
.tabbtn { background:transparent; border-radius:8px 8px 0 0; color:var(--muted); padding:11px 15px; white-space:nowrap; }
.tabbtn.active { color:var(--text); border-bottom:3px solid var(--primary); }
.tab { display:none; }
.tab.active { display:block; }
.card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:18px; margin-bottom:16px; }
.metrics { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-bottom:20px; }
.metric { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:16px; }
.metric .v { font-size:26px; font-weight:760; margin-top:4px; }
.row { display:flex; gap:12px; align-items:end; flex-wrap:wrap; }
.row > * { flex:1; min-width:180px; }
.chat-form { display:flex; gap:10px; align-items:center; }
.chat-form input { flex:1; font-size:15px; }
.chat-form button { min-width:100px; }
.msg { border-radius:12px; padding:13px 15px; margin:12px 0; line-height:1.65; white-space:pre-wrap; }
.msg.user { background:var(--soft); margin-left:10%; }
.msg.bot { background:var(--card); border:1px solid var(--line); margin-right:6%; }
.msg.bot.streaming::after { content:'▋'; margin-left:2px; color:var(--primary); animation:blink 1s steps(2,start) infinite; }
@keyframes blink { 50% { opacity:0; } }
details { border:1px solid var(--line); background:var(--card); border-radius:9px; padding:9px 12px; margin:10px 0; }
summary { cursor:pointer; font-weight:650; }
pre { white-space:pre-wrap; word-break:break-word; background:var(--code); border:1px solid var(--line); border-radius:8px; padding:12px; max-height:520px; overflow:auto; font-size:12.5px; }
.notice { border-radius:9px; padding:11px 13px; margin:10px 0; }
.notice.info { background:#dbeafe; color:#1e3a8a; }
.notice.ok { background:#dcfce7; color:#14532d; }
.notice.warn { background:#fef3c7; color:#713f12; }
.notice.error { background:#fee2e2; color:#7f1d1d; }
@media (prefers-color-scheme: dark) {
  .notice.info { background:#132a4a; color:#b9d7ff; } .notice.ok {background:#103421;color:#bbf7d0;}
  .notice.warn {background:#3d3010;color:#fde68a;} .notice.error {background:#421a1a;color:#fecaca;}
  button.danger {background:#4a1f1f;color:#fecaca;}
}
.doc { border:1px solid var(--line); border-radius:10px; padding:14px; margin:10px 0; }
.doc-head { display:flex; justify-content:space-between; gap:10px; align-items:center; }
.doc-title { font-weight:720; overflow-wrap:anywhere; }
.kv { display:grid; grid-template-columns:150px 1fr; gap:5px 12px; font-size:13px; margin-top:10px; }
.table-wrap { overflow:auto; border:1px solid var(--line); border-radius:9px; }
table { width:100%; border-collapse:collapse; font-size:13px; }
th,td { padding:9px 10px; border-bottom:1px solid var(--line); text-align:left; vertical-align:top; white-space:nowrap; }
th { background:var(--soft); position:sticky; top:0; }
.spinner { width:18px; height:18px; border:2px solid var(--line); border-top-color:var(--primary); border-radius:50%; animation:spin .8s linear infinite; display:inline-block; vertical-align:middle; }
@keyframes spin { to { transform:rotate(360deg); } }
.hidden { display:none !important; }
.badge { display:inline-block; font-size:12px; padding:2px 7px; border-radius:999px; background:var(--soft); margin-left:6px; }
.drop-zone { border:2px dashed var(--line); border-radius:14px; padding:28px 18px; text-align:center; background:var(--soft); transition:.18s ease; cursor:pointer; }
.drop-zone:hover,.drop-zone.dragover { border-color:var(--primary); background:color-mix(in srgb, var(--primary) 8%, var(--card)); }
.drop-zone .drop-title { font-size:16px; font-weight:760; margin-bottom:5px; }
.drop-zone .drop-sub { color:var(--muted); font-size:13px; }
.upload-list { margin-top:14px; display:grid; gap:9px; }
.upload-item { border:1px solid var(--line); border-radius:10px; padding:11px 12px; background:var(--card); }
.upload-item-head { display:flex; justify-content:space-between; gap:10px; align-items:center; }
.upload-item-name { font-weight:680; overflow-wrap:anywhere; min-width:0; }
.upload-item-meta { color:var(--muted); font-size:12px; margin-top:3px; }
.progress-track { height:8px; border-radius:999px; overflow:hidden; background:var(--soft); margin-top:9px; }
.progress-bar { height:100%; width:0; background:var(--primary); transition:width .12s linear; }
.upload-actions { display:flex; gap:10px; flex-wrap:wrap; margin-top:14px; }
.upload-actions button { flex:1; min-width:180px; }
.step-note { display:flex; gap:8px; align-items:flex-start; margin-top:10px; color:var(--muted); font-size:13px; line-height:1.55; }
.candidate { margin:12px 0 16px; }
.candidate-title { font-size:13px; line-height:1.5; }
footer { margin-top:30px; color:var(--muted); font-size:12px; }
@media(max-width:900px) {
  .shell { grid-template-columns:1fr; }
  aside { position:relative; height:auto; border-right:0; border-bottom:1px solid var(--line); }
  main { padding:20px 15px 40px; }
  .metrics { grid-template-columns:1fr; }
  .chat-form { flex-direction:column; align-items:stretch; }
  .msg.user,.msg.bot { margin-left:0; margin-right:0; }
}
</style>
</head>
<body>
<div class="shell">
<aside>
  <div class="sidebar-title">目前知識庫</div>
  <select id="knowledgeBaseSelect" aria-label="選擇知識庫"></select>
  <div id="knowledgeBaseStatus"></div>
  <button id="updateLineKnowledgeBtn" class="full" style="margin-top:10px" type="button">更新 LINE 知識庫</button>
  <div id="lineKnowledgeStatus"></div>
  <div class="sidebar-block">
    <div class="sidebar-title">新增知識庫</div>
    <label for="newKnowledgeBaseName">知識庫名稱</label>
    <input id="newKnowledgeBaseName" type="text" maxlength="100" placeholder="例如：觀光法規">
    <label for="newKnowledgeBasePrompt" style="display:block;margin-top:10px">System Prompt（選填）</label>
    <textarea id="newKnowledgeBasePrompt" rows="4" maxlength="4000" placeholder="例如：你是觀光小幫手。"></textarea>
    <div class="caption">會套用在此知識庫的網頁與 LINE 回答；留空則只使用通用預設。</div>
    <button id="createKnowledgeBaseBtn" class="full primary" style="margin-top:10px" type="button">建立並選用</button>
  </div>

  <div class="sidebar-block">
  <div class="sidebar-title">RAG 參數</div>
  <label for="topK">回答候選 Top-K：<span id="topKValue">{{ default_top_k }}</span></label>
  <input id="topK" type="range" min="2" max="12" step="1" value="{{ default_top_k }}">
  </div>


  <div class="sidebar-block">
    <button class="full" onclick="refreshAll()">重新整理狀態</button>
  </div>
</aside>

<main>
  <h1>{{ main_title }} 📚</h1>
  {% if migration_message %}<div class="notice info">{{ migration_message }}</div>{% endif %}

  <div class="tabs">
    <button class="tabbtn active" data-tab="chat">RAG 測試</button>
    <button class="tabbtn" data-tab="kb">知識庫管理</button>
    <button class="tabbtn" data-tab="logs">聊天記錄</button>
    <button class="tabbtn" data-tab="users">用戶記錄</button>
  </div>

  <section id="tab-chat" class="tab active">
    <h2>RAG 測試</h2>
    <div class="row" style="justify-content:flex-end;margin-bottom:10px"><div class="caption">對話記憶依瀏覽器分頁隔離，最多保留 {{ chat_session_turns }} 輪。</div><button id="clearChatBtn" type="button">清除對話</button></div>
    <form id="chatForm" class="chat-form">
      <input id="question" type="text" autocomplete="off" placeholder="{{ avator_info }}" autofocus>
      <button id="sendBtn" type="submit" class="primary">送出</button>
    </form>
    <div id="chatStatus"></div>
    <div id="chatResult"></div>
    <div class="caption">Grounded RAG。</div>
  </section>

  <section id="tab-kb" class="tab">
    <div class="metrics">
      <div class="metric"><div class="muted">知識文件</div><div id="mDocs" class="v">-</div></div>
      <div class="metric"><div class="muted">Chunks</div><div id="mChunks" class="v">-</div></div>
      <div class="metric"><div class="muted">OCR 頁</div><div id="mOcr" class="v">-</div></div>
    </div>

    <div class="card">
      <h2>新增 / 重建知識庫</h2>
      <div class="caption" style="margin-bottom:12px">先把 PDF 完整上傳到暫存區；全部顯示「上傳完成」後，才可按「建立 / 更新 FAISS」。</div>

      <input id="pdfs" name="pdfs" type="file" accept="application/pdf,.pdf" multiple class="hidden">
      <div id="dropZone" class="drop-zone" tabindex="0" role="button" aria-label="拖拉或選擇 PDF">
        <div class="drop-title">把 PDF 拖到這裡</div>
        <div class="drop-sub">支援多檔案；也可以點此選擇 PDF</div>
        <button id="browsePdfBtn" type="button" style="margin-top:12px">選擇 PDF</button>
      </div>

      <div id="uploadQueue" class="upload-list"></div>
      <div id="overallUploadProgress" class="hidden">
        <div class="doc-head" style="margin-top:12px"><b>整體上傳進度</b><span id="overallUploadText" class="caption">0%</span></div>
        <div class="progress-track"><div id="overallUploadBar" class="progress-bar"></div></div>
      </div>

      <div class="row" style="margin-top:14px">
        <div>
          <label>索引模式</label>
          <select id="uploadMode" name="mode">
            <option value="append">追加（自動跳過重複檔）</option>
            <option value="replace">完全重建</option>
          </select>
        </div>
        <div>
          <label style="font-weight:500"><input id="ocrEnabled" type="checkbox" checked> 掃描/圖片型頁面啟用 OCR</label>
        </div>
      </div>

      <div class="upload-actions">
        <button id="uploadBtn" class="primary" type="button">1. 上傳 PDF</button>
        <button id="buildFaissBtn" class="primary" type="button" disabled>2. 建立 / 更新 FAISS</button>
        <button id="clearPendingBtn" type="button">清除待處理檔案</button>
      </div>
      <div class="step-note">
        <span>①</span><span>拖拉或選擇多份 PDF → 按「上傳 PDF」→ 每一份都到 100% 後，FAISS 按鈕才會開啟。</span>
      </div>
      <div id="uploadStatus"></div>
    </div>

    <div class="card">
      <div class="doc-head"><h2 style="margin:0">目前知識庫文件</h2><button onclick="loadKnowledge()">重新整理</button></div>
      <div id="knowledgeList"></div>
    </div>

    <details>
      <summary>PDF 清洗規則</summary>
      <ul>
        <li><b>一般文字</b>：保留標題、段落、頁碼來源，只移除抽取雜訊。</li>
        <li><b>表格</b>：使用 pdfplumber 轉成逐列「欄名：值」文字。</li>
        <li><b>掃描頁</b>：文字太少才啟動 OCR。</li>
        <li><b>純圖片/流程圖</b>：OCR 只能讀文字，不會自行猜圖意。</li>
        <li><b>重複檔</b>：以 SHA-256 去重。</li>
      </ul>
    </details>
  </section>

  <section id="tab-logs" class="tab">
    <div class="doc-head"><h2 style="margin:0">LINE 聊天記錄</h2><button onclick="loadLogs()">重新整理</button></div>
    <div class="metrics">
      <div class="metric"><div class="caption">聊天訊息數</div><div class="v" id="chatRecordCount">0</div></div>
    </div>
    <div id="logsSqlite"></div>
  </section>

  <section id="tab-users" class="tab">
    <div class="doc-head"><h2 style="margin:0">LINE 用戶記錄</h2><button onclick="loadUsers()">重新整理</button></div>
    <div class="metrics">
      <div class="metric"><div class="caption">用戶總數</div><div class="v" id="userRecordCount">0</div></div>
    </div>
    <div id="usersTable"></div>
  </section>

  <footer>CopyRight @eric</footer>
</main>
</div>

<script>
const API_BASE = {{ api_base|tojson }};
const $ = (id) => document.getElementById(id);
let currentKnowledgeId = '';
let chatSessionId = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const esc = (v) => String(v ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const fmt = (v, n=4) => (v === null || v === undefined || Number.isNaN(Number(v))) ? '—' : Number(v).toFixed(n);

function notice(text, type='info') {
  return `<div class="notice ${type}">${esc(text)}</div>`;
}
function pre(text) { return `<pre>${esc(text || '')}</pre>`; }
function details(title, body, open=false) { return `<details ${open?'open':''}><summary>${esc(title)}</summary>${body}</details>`; }
function tableFromRows(rows) {
  if (!rows || !rows.length) return notice('目前沒有資料','info');
  const cols = Array.from(new Set(rows.flatMap(r => Object.keys(r))));
  return `<div class="table-wrap"><table><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>` +
    rows.map(r=>`<tr>${cols.map(c=>`<td>${esc(typeof r[c] === 'object' ? JSON.stringify(r[c]) : r[c])}</td>`).join('')}</tr>`).join('') +
    `</tbody></table></div>`;
}
function setBusy(btn, busy, textBusy='處理中...') {
  if (!btn) return;
  if (busy) { btn.dataset.old = btn.textContent; btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> ${esc(textBusy)}`; }
  else { btn.disabled = false; btn.textContent = btn.dataset.old || '送出'; }
}

// Tabs
for (const btn of document.querySelectorAll('.tabbtn')) {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tabbtn').forEach(x=>x.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
    btn.classList.add('active');
    $(`tab-${btn.dataset.tab}`).classList.add('active');
    if (btn.dataset.tab === 'kb') loadKnowledge();
    if (btn.dataset.tab === 'logs') loadLogs();
    if (btn.dataset.tab === 'users') loadUsers();
  });
}
$('topK').addEventListener('input', e => $('topKValue').textContent = e.target.value);

async function getJSON(url, options={}) {
  const r = await fetch(url, options);
  const raw = await r.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; }
  catch (_) {
    const preview = (raw || '').replace(/\s+/g,' ').trim().slice(0,500);
    data = {ok:false, error:preview || `HTTP ${r.status}`};
  }
  if (!r.ok) {
    const msg = data.message || data.error || `HTTP ${r.status}`;
    const err = new Error(msg);
    err.status = r.status;
    err.data = data;
    throw err;
  }
  return data;
}

async function streamChat(question, topK, sessionId, onDelta) {
  const response = await fetch(`${API_BASE}/chat`, {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({question, top_k:topK, session_id:sessionId})
  });
  if (!response.ok) {
    const raw = await response.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch (_) {}
    throw new Error(data.message || data.error || raw || `HTTP ${response.status}`);
  }
  if (!response.body) throw new Error('瀏覽器無法讀取串流回應');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result = null;
  let streamError = '';

  const consumeLine = (line) => {
    line = line.trim();
    if (!line) return;
    const event = JSON.parse(line);
    if (event.type === 'delta' && event.content) onDelta(String(event.content));
    else if (event.type === 'done') result = event.data;
    else if (event.type === 'error') streamError = event.error || '串流回答失敗';
  };

  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, {stream:true});
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    lines.forEach(consumeLine);
  }
  buffer += decoder.decode();
  if (buffer.trim()) consumeLine(buffer);
  if (streamError) throw new Error(streamError);
  if (!result) throw new Error('串流已中斷，未收到完整結果');
  return result;
}

async function loadKnowledgeBases() {
  const d = await getJSON(`${API_BASE}/knowledge-bases`);
  currentKnowledgeId = d.active_id || '';
  const select = $('knowledgeBaseSelect');
  select.innerHTML = (d.libraries || []).length
    ? d.libraries.map(x => `<option value="${esc(x.id)}" ${x.id===currentKnowledgeId?'selected':''}>${esc(x.name)}</option>`).join('')
    : '<option value="">尚未建立知識庫</option>';
  const lineKnowledge = (d.libraries || []).find(x => x.id === d.line_active_id);
  $('lineKnowledgeStatus').innerHTML = lineKnowledge
    ? `<div class="caption" style="margin-top:7px">LINE 目前使用：${esc(lineKnowledge.name)}</div>`
    : '<div class="caption" style="margin-top:7px">LINE 尚未指定知識庫</div>';
  $('updateLineKnowledgeBtn').disabled = !currentKnowledgeId;
  return d;
}

async function activateKnowledgeBase(knowledgeId) {
  if (!knowledgeId || knowledgeId === currentKnowledgeId) return;
  if (knowledgeControlsLocked()) {
    $('knowledgeBaseStatus').innerHTML = notice('請先等 PDF 上傳或 FAISS 建立完成，再切換知識庫。','warn');
    $('knowledgeBaseSelect').value = currentKnowledgeId;
    return;
  }
  const select = $('knowledgeBaseSelect');
  uploadState.knowledgeChanging=true;
  updateKnowledgeControls();
  try {
    const d = await getJSON(`${API_BASE}/knowledge-bases/${encodeURIComponent(knowledgeId)}/activate`, {method:'POST'});
    currentKnowledgeId = d.knowledge_base.id;
    selectUploadBatchForKnowledge(currentKnowledgeId);
    await syncStagedBatch(false);
    await loadKnowledgeBases();
    await loadKnowledge();
    $('knowledgeBaseStatus').innerHTML = notice(d.message,'ok');
  } catch (e) {
    $('knowledgeBaseStatus').innerHTML = notice(e.message,'error');
    select.value = currentKnowledgeId;
  } finally {
    uploadState.knowledgeChanging=false;
    updateKnowledgeControls();
  }
}

async function createKnowledgeBaseFromInput() {
  const name = $('newKnowledgeBaseName').value.trim();
  const systemPrompt = $('newKnowledgeBasePrompt').value.trim();
  if (!name) { $('knowledgeBaseStatus').innerHTML = notice('請輸入知識庫名稱','warn'); return; }
  if (knowledgeControlsLocked()) { $('knowledgeBaseStatus').innerHTML = notice('請先等 PDF 上傳或 FAISS 建立完成','warn'); return; }
  const promptStatus = systemPrompt ? '使用自訂 System Prompt' : '使用通用預設 Prompt';
  if (!confirm(`確定要建立並選用知識庫「${name}」？\n${promptStatus}\n\n此操作不會更新 LINE 知識庫；如需更新，請另外按「更新 LINE 知識庫」。`)) return;
  const btn = $('createKnowledgeBaseBtn'); setBusy(btn,true,'建立中');
  uploadState.knowledgeChanging=true;
  updateKnowledgeControls();
  try {
    const d = await getJSON(`${API_BASE}/knowledge-bases`, {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name, system_prompt:systemPrompt})
    });
    currentKnowledgeId = d.knowledge_base.id;
    $('newKnowledgeBaseName').value = '';
    $('newKnowledgeBasePrompt').value = '';
    selectUploadBatchForKnowledge(currentKnowledgeId);
    await syncStagedBatch(false);
    await loadKnowledgeBases();
    await loadKnowledge();
    $('knowledgeBaseStatus').innerHTML = notice(d.message,'ok');
  } catch (e) { $('knowledgeBaseStatus').innerHTML = notice(e.message,'error'); }
  finally {
    uploadState.knowledgeChanging=false;
    setBusy(btn,false);
    updateKnowledgeControls();
  }
}

$('knowledgeBaseSelect').addEventListener('change', e => activateKnowledgeBase(e.target.value));
$('createKnowledgeBaseBtn').addEventListener('click', createKnowledgeBaseFromInput);
$('newKnowledgeBaseName').addEventListener('keydown', e => { if (e.key === 'Enter') createKnowledgeBaseFromInput(); });

// Chat: Enter submits naturally because this is a normal single-line form.
$('chatForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const question = $('question').value.trim();
  if (!question) { $('chatStatus').innerHTML = notice('請先輸入問題','warn'); return; }
  const btn = $('sendBtn'); setBusy(btn,true,'回答中');
  $('chatStatus').innerHTML = notice('正在跨文件檢索、rerank 並呼叫本機 LLM…','info');
  $('question').value = '';
  const turn = document.createElement('div');
  turn.className = 'chat-turn';
  const userMessage = document.createElement('div');
  userMessage.className = 'msg user';
  userMessage.textContent = question;
  const answerMessage = document.createElement('div');
  answerMessage.className = 'msg bot streaming';
  turn.append(userMessage, answerMessage);
  $('chatResult').appendChild(turn);
  let streamedAnswer = '';
  try {
    const data = await streamChat(question, Number($('topK').value), chatSessionId, (delta) => {
      streamedAnswer += delta;
      answerMessage.textContent = streamedAnswer;
      $('chatStatus').innerHTML = notice('正在產生回答…','info');
    });
    $('chatStatus').innerHTML = '';
    answerMessage.classList.remove('streaming');
    if (!streamedAnswer) answerMessage.textContent = data.answer || '';
    renderChat(data, turn);
  } catch (err) {
    answerMessage.classList.remove('streaming');
    $('chatStatus').innerHTML = notice(err.message,'error');
  } finally { setBusy(btn,false); $('question').focus(); }
});

function renderChat(d, turn) {
  let html = '';
  if (d.sources && d.sources.length) {
    html += `<div class="caption">本次使用 ${esc(d.retrieved_count)} 個知識庫 RAG 片段回答。</div>`;
    let b='';
    d.sources.forEach(s=>{
      let parts=[];
      if (s.score !== null && s.score !== undefined) parts.push(`semantic distance=${fmt(s.score)}`);
      if (s.lexical_rank !== null && s.lexical_rank !== undefined) parts.push(`lexical rank=${s.lexical_rank} / score=${fmt(s.lexical_score)}`);
      if (s.rerank_score !== null && s.rerank_score !== undefined) parts.push(`rerank=${fmt(s.rerank_score)}`);
      b += `<div class="candidate"><div class="candidate-title"><b>${esc(s.name)}</b> | ${esc(parts.join(' | '))} | ${esc(s.section||'')} | <code>${esc(s.chunk||'')}</code></div>${pre(s.preview||'')}</div>`;
    });
    html += details('實際使用的 RAG 片段', b);
  } else if (!d.grounded) html += `<div class="caption">檢索內容不足以支持答案，因此 Grounded RAG 不使用模型記憶補答。</div>`;

  if (d.llm_context) html += details('實際送給 LLM 的 RAG 內容', pre(d.llm_context)+`<div class="caption">Evidence chars: ${d.llm_context.length}</div>`);
  if (d.llm_raw_answer) html += details('LLM 原始輸出', pre(d.llm_raw_answer));
  if (d.llm_error) html += notice(`模型 API 錯誤：${d.llm_error}`,'error');
  if (d.rerank_error) html += notice(`Reranker 載入/執行失敗，已暫時退回 hybrid 排序：${d.rerank_error}`,'warn');
  if (d.llm_thinking) html += details('LLM thinking（診斷）', pre(d.llm_thinking));
  if (d.llm_prompt) html += details('實際送給模型的 messages', pre(d.llm_prompt));

  if (d.candidates && d.candidates.length) {
    let b='';
    d.candidates.forEach((x,i)=>{
      let p=[];
      if (x.rank !== null && x.rank !== undefined && x.distance !== null && x.distance !== undefined) p.push(`semantic rank=${x.rank} / distance=${fmt(x.distance)}`);
      if (x.lexical_rank !== null && x.lexical_rank !== undefined) p.push(`lexical rank=${x.lexical_rank} / score=${fmt(x.lexical_score)}`);
      p.push(`RRF=${fmt(x.rrf_score,5)}`);
      const rr = x.rerank_score !== null && x.rerank_score !== undefined ? `rerank=${fmt(x.rerank_score)}` : 'rerank=未執行';
      b += `<div class="candidate"><div class="candidate-title"><b>#${i+1} ${x.selected?'✓ 提供給 AI':'候選'}</b> — ${esc(x.name)} | ${esc(rr)} | ${esc(p.join(' | '))} | <code>${esc(x.chunk||'')}</code></div>${pre(x.preview||'')}</div>`;
    });
    html += details('RAG Top-10 檢索診斷', b);
  }
  if (d.token_stats) {
    const s = d.token_stats;
    const value = (v, suffix='') => v === null || v === undefined ? '—' : `${esc(v)}${suffix}`;
    const b = `<div class="kv">
      <div>檢索候選 chunks</div><div>${value(s.retrieval_candidates)}</div>
      <div>最終採用 chunks</div><div>${value(s.selected_chunks)}</div>
      <div>context 字元數</div><div>${value(s.context_chars)}</div>
      <div>輸入 token</div><div>${value(s.input_tokens)}</div>
      <div>輸出 token</div><div>${value(s.output_tokens)}</div>
      <div>總 token</div><div>${value(s.total_tokens)}</div>
      <div>首次耗時</div><div>${value(s.time_to_first_token_ms, ' ms')}</div>
      <div>總耗時</div><div>${value(s.total_time_ms, ' ms')}</div>
      <div>tokens/s</div><div>${value(s.tokens_per_second)}</div>
    </div>`;
    html += details('Token／效能統計', b);
  }
  if (html) turn.insertAdjacentHTML('beforeend', html);
}

$('clearChatBtn').addEventListener('click', async () => {
  const btn = $('clearChatBtn');
  btn.disabled = true;
  try {
    await getJSON(`${API_BASE}/chat/reset`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({session_id:chatSessionId})
    });
    $('chatResult').innerHTML = '';
    $('chatStatus').innerHTML = notice('已清除這個分頁的對話。','ok');
    chatSessionId = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
  } catch (err) {
    $('chatStatus').innerHTML = notice(err.message,'error');
  } finally { btn.disabled = false; }
});

async function loadKnowledge() {
  try {
    const d = await getJSON(`${API_BASE}/knowledge`);
    if (d.knowledge_base) currentKnowledgeId = d.knowledge_base.id;
    $('mDocs').textContent=d.document_count; $('mChunks').textContent=d.chunk_count; $('mOcr').textContent=d.ocr_pages;
    if (!d.documents.length) { $('knowledgeList').innerHTML = notice('尚未建立知識庫','info'); return; }
    $('knowledgeList').innerHTML = d.documents.map(x=>`<div class="doc"><div class="doc-head"><div class="doc-title">${esc(x.name)} <span class="badge">${esc(x.chunk_count||0)} chunks</span></div><button class="danger" onclick="deleteDoc('${esc(x.sha256)}')">刪除此文件並重建索引</button></div><div class="kv"><div>pages</div><div>${esc(x.page_count)}</div><div>tables</div><div>${esc(x.table_count)}</div><div>OCR pages</div><div>${esc(x.ocr_pages)}</div><div>added_at</div><div>${esc(x.added_at)}</div><div>sha256</div><div style="overflow-wrap:anywhere">${esc(x.sha256)}</div></div></div>`).join('');
  } catch(e) { $('knowledgeList').innerHTML = notice(e.message,'error'); }
}

// ------------------------------------------------------------------
// Two-step knowledge upload: 1) stage PDFs with progress 2) build FAISS
// ------------------------------------------------------------------
const uploadState = {
  batchId: '',
  items: [],
  uploading: false,
  building: false,
  knowledgeChanging: false,
};

function makeUploadBatchId() {
  return `batch_${Date.now()}_${Math.random().toString(36).slice(2,10)}`;
}

function uploadBatchStorageKey(knowledgeId) {
  return `ragUploadBatchId:${knowledgeId || 'none'}`;
}

function selectUploadBatchForKnowledge(knowledgeId) {
  const key=uploadBatchStorageKey(knowledgeId);
  let batchId=sessionStorage.getItem(key);
  if (!batchId) {
    batchId=sessionStorage.getItem('ragUploadBatchId') || makeUploadBatchId();
    sessionStorage.setItem(key,batchId);
    sessionStorage.removeItem('ragUploadBatchId');
  }
  uploadState.batchId=batchId;
  uploadState.items=[];
  $('uploadStatus').innerHTML='';
  renderUploadQueue();
}

function newUploadBatch(knowledgeId=currentKnowledgeId) {
  uploadState.batchId=makeUploadBatchId();
  sessionStorage.setItem(uploadBatchStorageKey(knowledgeId),uploadState.batchId);
}

function knowledgeControlsLocked() {
  return uploadState.uploading || uploadState.building || uploadState.knowledgeChanging ||
    uploadState.items.some(x=>x.status!=='staged');
}

function updateKnowledgeControls() {
  const locked=knowledgeControlsLocked();
  $('knowledgeBaseSelect').disabled=locked;
  $('createKnowledgeBaseBtn').disabled=locked;
  $('newKnowledgeBaseName').disabled=locked;
  $('newKnowledgeBasePrompt').disabled=locked;
}

function humanBytes(bytes) {
  const n=Number(bytes||0);
  if (n < 1024) return `${n} B`;
  if (n < 1024*1024) return `${(n/1024).toFixed(1)} KB`;
  return `${(n/1024/1024).toFixed(1)} MB`;
}

function addPdfFiles(fileList) {
  const incoming=Array.from(fileList||[]);
  let added=0, rejected=0;
  for (const file of incoming) {
    const isPdf=(file.type==='application/pdf') || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) { rejected++; continue; }
    const duplicate=uploadState.items.some(x=>x.file && x.file.name===file.name && x.file.size===file.size && x.status!=='error');
    if (duplicate) continue;
    uploadState.items.push({
      key:`local_${Date.now()}_${Math.random().toString(36).slice(2)}`, file, name:file.name, size:file.size,
      status:'pending', progress:0, serverId:null, error:''
    });
    added++;
  }
  renderUploadQueue();
  if (rejected) $('uploadStatus').innerHTML=notice(`已忽略 ${rejected} 個非 PDF 檔案`,'warn');
  else if (added) $('uploadStatus').innerHTML=notice(`已加入 ${added} 個 PDF，請按「1. 上傳 PDF」`,'info');
}

function statusLabel(item) {
  if (item.status==='pending') return '等待上傳';
  if (item.status==='uploading') return `上傳中 ${Math.round(item.progress||0)}%`;
  if (item.status==='staged') return '上傳完成';
  if (item.status==='error') return `上傳失敗：${item.error||'未知錯誤'}`;
  return item.status||'';
}

function canBuildFaiss() {
  const staged=uploadState.items.filter(x=>x.status==='staged').length;
  const unfinished=uploadState.items.some(x=>['pending','uploading','error'].includes(x.status));
  return staged>0 && !unfinished && !uploadState.uploading && !uploadState.building;
}

function renderUploadQueue() {
  const box=$('uploadQueue');
  if (!uploadState.items.length) {
    box.innerHTML='<div class="caption" style="margin-top:10px">尚未選擇待處理 PDF。</div>';
  } else {
    box.innerHTML=uploadState.items.map(item=>{
      const pct=item.status==='staged' ? 100 : Math.max(0,Math.min(100,Number(item.progress||0)));
      const type=item.status==='error'?'error':item.status==='staged'?'ok':'info';
      const removeDisabled=(uploadState.uploading||uploadState.building||item.status==='uploading')?'disabled':'';
      return `<div class="upload-item">
        <div class="upload-item-head">
          <div style="min-width:0">
            <div class="upload-item-name">${esc(item.name)}</div>
            <div class="upload-item-meta">${esc(humanBytes(item.size))} · <span class="${type}">${esc(statusLabel(item))}</span></div>
          </div>
          <button type="button" ${removeDisabled} onclick="removeUploadItem('${esc(item.key)}')">移除</button>
        </div>
        <div class="progress-track"><div class="progress-bar" style="width:${pct}%"></div></div>
      </div>`;
    }).join('');
  }
  $('buildFaissBtn').disabled=!canBuildFaiss();
  $('uploadBtn').disabled=uploadState.uploading || uploadState.building || !uploadState.items.some(x=>x.file && ['pending','error'].includes(x.status));
  $('clearPendingBtn').disabled=uploadState.uploading || uploadState.building || !uploadState.items.length;
  updateKnowledgeControls();
  updateOverallProgress();
}

function updateOverallProgress() {
  const items=uploadState.items;
  const wrap=$('overallUploadProgress');
  if (!items.length) { wrap.classList.add('hidden'); return; }
  wrap.classList.remove('hidden');
  const total=items.reduce((a,x)=>a+Math.max(1,Number(x.size||0)),0);
  const loaded=items.reduce((a,x)=>{
    const pct=x.status==='staged'?100:Number(x.progress||0);
    return a+Math.max(1,Number(x.size||0))*Math.max(0,Math.min(100,pct))/100;
  },0);
  const pct=total?Math.round(loaded/total*100):0;
  $('overallUploadBar').style.width=`${pct}%`;
  const staged=items.filter(x=>x.status==='staged').length;
  $('overallUploadText').textContent=`${pct}%（${staged}/${items.length} 檔完成）`;
}

async function syncStagedBatch(keepErrors=true) {
  try {
    const d=await getJSON(`${API_BASE}/knowledge/staged/${encodeURIComponent(uploadState.batchId)}`);
    if (d.knowledge_id && currentKnowledgeId && d.knowledge_id !== currentKnowledgeId) {
      newUploadBatch(currentKnowledgeId);
      uploadState.items=[];
      renderUploadQueue();
      return;
    }
    const errors=keepErrors ? uploadState.items.filter(x=>x.status==='error' && x.file) : [];
    uploadState.items=(d.files||[]).map(x=>({
      key:`server_${x.id}`, file:null, name:x.name, size:x.size_bytes||0, status:'staged', progress:100, serverId:x.id, error:''
    })).concat(errors);
    renderUploadQueue();
    if ((d.files||[]).length && !keepErrors) {
      $('uploadStatus').innerHTML=notice(`此知識庫有 ${(d.files||[]).length} 個已上傳 PDF，尚未建立 FAISS。`,'info');
    }
  } catch(e) {
    console.warn('sync staged batch failed',e);
  }
}

function uploadOnePdf(item) {
  return new Promise((resolve)=>{
    const fd=new FormData();
    fd.append('batch_id',uploadState.batchId);
    fd.append('knowledge_id',currentKnowledgeId);
    fd.append('pdfs',item.file,item.file.name);
    const xhr=new XMLHttpRequest();
    xhr.open('POST',`${API_BASE}/knowledge/stage-upload`);
    item.status='uploading'; item.progress=0; item.error=''; renderUploadQueue();
    xhr.upload.onprogress=(e)=>{
      if (e.lengthComputable) { item.progress=(e.loaded/e.total)*100; renderUploadQueue(); }
    };
    xhr.onload=()=>{
      let data={};
      try { data=JSON.parse(xhr.responseText||'{}'); } catch(_) {}
      if (xhr.status>=200 && xhr.status<300 && data.ok) {
        item.status='staged'; item.progress=100;
        const matched=(data.staged||[]).find(x=>x.name===item.name) || (data.files||[]).find(x=>x.name===item.name);
        item.serverId=matched?.id||null;
      } else {
        item.status='error'; item.error=data.message||`HTTP ${xhr.status}`;
      }
      renderUploadQueue(); resolve();
    };
    xhr.onerror=()=>{ item.status='error'; item.error='網路錯誤'; renderUploadQueue(); resolve(); };
    xhr.send(fd);
  });
}

async function uploadPendingPdfs() {
  const pending=uploadState.items.filter(x=>x.file && ['pending','error'].includes(x.status));
  if (!pending.length) { $('uploadStatus').innerHTML=notice('沒有需要上傳的 PDF','warn'); return; }
  uploadState.uploading=true; renderUploadQueue();
  $('uploadStatus').innerHTML=notice(`正在上傳 ${pending.length} 個 PDF；請等每一檔都到 100%…`,'info');
  for (const item of pending) await uploadOnePdf(item);
  uploadState.uploading=false;
  await syncStagedBatch(true);
  const errors=uploadState.items.filter(x=>x.status==='error');
  if (errors.length) $('uploadStatus').innerHTML=notice(`有 ${errors.length} 個檔案上傳失敗，請重試或移除後再建立 FAISS`,'error');
  else $('uploadStatus').innerHTML=notice('全部 PDF 已上傳完成。現在可以按「2. 建立 / 更新 FAISS」。','ok');
  renderUploadQueue();
}

async function removeUploadItem(key) {
  const item=uploadState.items.find(x=>x.key===key);
  if (!item || uploadState.uploading || uploadState.building) return;
  if (item.serverId) {
    try {
      await getJSON(`${API_BASE}/knowledge/staged/${encodeURIComponent(uploadState.batchId)}/${encodeURIComponent(item.serverId)}`,{method:'DELETE'});
    } catch(e) { $('uploadStatus').innerHTML=notice(e.message,'error'); return; }
  }
  uploadState.items=uploadState.items.filter(x=>x.key!==key);
  renderUploadQueue();
}

async function clearPendingUploads() {
  if (!uploadState.items.length) return;
  if (!confirm('確定清除這一批待處理 PDF？尚未建立 FAISS 的檔案會從暫存區刪除。')) return;
  try { await getJSON(`${API_BASE}/knowledge/staged/${encodeURIComponent(uploadState.batchId)}`,{method:'DELETE'}); } catch(_) {}
  uploadState.items=[]; newUploadBatch(); renderUploadQueue();
  $('uploadStatus').innerHTML=notice('已清除待處理 PDF','info');
}

async function buildFaissFromStaged() {
  if (!canBuildFaiss()) { $('uploadStatus').innerHTML=notice('請先等所有 PDF 上傳完成','warn'); return; }
  uploadState.building=true; renderUploadQueue();
  const btn=$('buildFaissBtn'); setBusy(btn,true,'建立 FAISS');
  $('uploadStatus').innerHTML=notice('PDF 已完整上傳。現在正在抽取文字/表格、OCR、切 chunk、Embedding 並建立 FAISS…','info');
  try {
    const d=await getJSON(`${API_BASE}/knowledge/build`,{
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({batch_id:uploadState.batchId,knowledge_id:currentKnowledgeId,mode:$('uploadMode').value,ocr_enabled:$('ocrEnabled').checked})
    });
    let extra='';
    if (d.accepted) extra += d.accepted.map(x=>`${esc(x.source_doc_name)}：pages=${esc(x.page_count)} / tables=${esc(x.table_count)} / OCR pages=${esc(x.ocr_pages)}`).join('<br>');
    if (d.skipped && d.skipped.length) extra += `<br>重複檔已跳過：${esc(d.skipped.join('、'))}`;
    $('uploadStatus').innerHTML=notice(d.message,'ok')+(extra?`<div class="caption">${extra}</div>`:'');
    uploadState.items=[]; newUploadBatch();
    await loadKnowledge();
  } catch(e) {
    const stage=e.data?.stage ? `［${e.data.stage}］` : '';
    $('uploadStatus').innerHTML=notice(`FAISS 建立失敗${stage}：${e.message}。已上傳 PDF 仍保留，可修正後重試。`,'error');
    console.error('FAISS build failed', e.data || e);
  } finally {
    uploadState.building=false; setBusy(btn,false); renderUploadQueue();
  }
}

const dropZone=$('dropZone');
const fileInput=$('pdfs');
$('browsePdfBtn').addEventListener('click',(e)=>{ e.stopPropagation(); fileInput.click(); });
dropZone.addEventListener('click',()=>fileInput.click());
dropZone.addEventListener('keydown',(e)=>{ if (e.key==='Enter'||e.key===' ') { e.preventDefault(); fileInput.click(); } });
fileInput.addEventListener('change',(e)=>{ addPdfFiles(e.target.files); fileInput.value=''; });
for (const evt of ['dragenter','dragover']) dropZone.addEventListener(evt,(e)=>{ e.preventDefault(); e.stopPropagation(); dropZone.classList.add('dragover'); });
for (const evt of ['dragleave','drop']) dropZone.addEventListener(evt,(e)=>{ e.preventDefault(); e.stopPropagation(); dropZone.classList.remove('dragover'); });
dropZone.addEventListener('drop',(e)=>addPdfFiles(e.dataTransfer.files));
$('uploadBtn').addEventListener('click',uploadPendingPdfs);
$('buildFaissBtn').addEventListener('click',buildFaissFromStaged);
$('clearPendingBtn').addEventListener('click',clearPendingUploads);

renderUploadQueue();

async function deleteDoc(hash) {
  if (!confirm('確定刪除此文件並重建索引？')) return;
  try { const d=await getJSON(`${API_BASE}/knowledge/${encodeURIComponent(hash)}`,{method:'DELETE'}); alert(d.message); await loadKnowledge(); }
  catch(e) { alert(e.message); }
}
async function reloadLine() {
  const btn=$('updateLineKnowledgeBtn'); setBusy(btn,true,'更新中');
  try {
    const d=await getJSON(`${API_BASE}/reload-line`,{method:'POST'});
    await loadKnowledgeBases();
    $('lineKnowledgeStatus').innerHTML=notice(d.message,'ok');
  }
  catch(e) { $('lineKnowledgeStatus').innerHTML=notice(e.message,'error'); }
  finally { setBusy(btn,false); }
}
$('updateLineKnowledgeBtn').addEventListener('click',reloadLine);

async function loadLogs() {
  try {
    const d=await getJSON(`${API_BASE}/logs`);
    $('chatRecordCount').textContent=d.chat_count ?? 0;
    $('logsSqlite').innerHTML=tableFromRows(d.sqlite_rows);
  }
  catch(e) { $('logsSqlite').innerHTML=notice(e.message,'error'); }
}
async function loadUsers() {
  try {
    const d=await getJSON(`${API_BASE}/users`);
    $('userRecordCount').textContent=d.user_count ?? 0;
    $('usersTable').innerHTML=tableFromRows(d.users);
  }
  catch(e) { $('usersTable').innerHTML=notice(e.message,'error'); }
}
async function refreshAll() {
  try { const d=await getJSON(`${API_BASE}/status`); if (d.migration_message) alert(d.migration_message); await Promise.all([loadKnowledge(),loadLogs(),loadUsers()]); }
  catch(e) { alert(e.message); }
}

// Initial lightweight status, keep focus on chat field.
loadKnowledgeBases().then(()=>{
  selectUploadBatchForKnowledge(currentKnowledgeId);
  return Promise.all([loadKnowledge(),syncStagedBatch(false)]);
}).catch(e=>{
  $('knowledgeBaseStatus').innerHTML=notice(e.message,'error');
});
$('question').focus();
</script>
</body>
</html>
"""


if __name__ == "__main__":
    # Startup path diagnostics: useful when one ragmain.py serves multiple projects.
    ensure_initialized()
    _active_knowledge = active_knowledge_base()
    _active_db = str(_active_knowledge["index_path"]) if _active_knowledge else ""
    _index_faiss = os.path.join(_active_db, "index.faiss") if _active_db else ""
    _index_pkl = os.path.join(_active_db, "index.pkl") if _active_db else ""
    _registry = registry_path(_active_db) if _active_db else ""

    print("=" * 72)
    print(f"[RAGMAIN] CONFIG_PATH       = {CONFIG_PATH}")
    print(f"[RAGMAIN] CASENAME          = {CASENAME}")
    print(f"[RAGMAIN] API_PREFIX        = {API_PREFIX}")
    print(f"[RAGMAIN] HOME_PATH         = {HOME_PATH}")
    _active_label = (
        f"{_active_knowledge['name']} ({_active_knowledge['id']})"
        if _active_knowledge
        else "尚未建立"
    )
    print(f"[RAGMAIN] active KB         = {_active_label}")
    print(f"[RAGMAIN] active DB         = {_active_db}")
    print(f"[RAGMAIN] active DB exists  = {os.path.isdir(_active_db)}")
    print(f"[RAGMAIN] index.faiss       = {_index_faiss}")
    print(f"[RAGMAIN] index.faiss exists= {os.path.isfile(_index_faiss)}")
    print(f"[RAGMAIN] index.pkl         = {_index_pkl}")
    print(f"[RAGMAIN] index.pkl exists  = {os.path.isfile(_index_pkl)}")
    print(f"[RAGMAIN] registry          = {_registry}")
    print(f"[RAGMAIN] registry exists   = {os.path.isfile(_registry)}")
    print(f"[RAGMAIN] SERVICE_LOG_PATH  = {SERVICE_LOG_PATH}")
    print(f"[RAGMAIN] SQLITE_PATH       = {SQLITE_PATH}")
    print("=" * 72)

    _vectorstore = get_vectorstore_snapshot()
    _chunk_count = (
        len(getattr(getattr(_vectorstore, "docstore", None), "_dict", {}) or {})
        if _vectorstore is not None
        else 0
    )
    print(f"[RAGMAIN] FAISS loaded      = {_vectorstore is not None}")
    print(f"[RAGMAIN] FAISS chunks      = {_chunk_count}")
    if MIGRATION_MESSAGE:
        print(f"[RAGMAIN] migration         = {MIGRATION_MESSAGE}")
    print(f"[RAGMAIN] {MAIN_TITLE}")
    print(f"[RAGMAIN] Listening on http://0.0.0.0:{TCP_PORT}")
    print(f"[RAGMAIN] Local URL: http://127.0.0.1:{TCP_PORT}")
    # use_reloader=False is important: the Flask reloader would load E5/reranker twice.
    app.run(host=HOST, port=TCP_PORT, debug=False, threaded=True, use_reloader=False)

#!/usr/bin/env python3
"""SSAS AI customer-service API for the website and LINE.

Both channels use the same local Ollama + RAG answer engine.  Conversation
history is isolated by channel and user/session so a LINE conversation can
never leak into a website conversation.
"""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import logging
import os
import re
import sys
import threading
import uuid
from collections import OrderedDict, deque
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Deque, Dict, List, Optional, Sequence, Tuple
from postgres_chat import connect as pg_connect, ensure_chat_schema


def restart_with_configured_python() -> None:
    """Restart only when SSAS_PYTHON_BIN explicitly requests another Python.

    Do not infer the interpreter from CONDA_PREFIX: service launchers and IDEs
    can leave a stale prefix in the environment even when the current Python is
    already the intended one.
    """
    if __name__ != "__main__":
        return

    configured = os.getenv("SSAS_PYTHON_BIN", "").strip()
    if not configured:
        return

    python_path = Path(configured)
    if not python_path.is_file() or not os.access(python_path, os.X_OK):
        return
    if python_path.resolve() == Path(sys.executable).resolve():
        return
    os.execv(str(python_path), [str(python_path), str(Path(__file__).resolve()), *sys.argv[1:]])


restart_with_configured_python()

import requests
from flask import Flask, abort, jsonify, request
from linebot.v3 import WebhookHandler
from linebot.v3.exceptions import InvalidSignatureError
from linebot.v3.messaging import (
    ApiClient,
    Configuration,
    MessagingApi,
    ReplyMessageRequest,
    TextMessage,
)
from linebot.v3.webhooks import MessageEvent, TextMessageContent


BASE_DIR = Path(__file__).resolve().parent


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="LINE + RAG webhook service")
    parser.add_argument(
        "--ini",
        default="gdbus.json",
        help="JSON 設定檔，例如 qiguan.json",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=5175,
        help="Webhook HTTP port，例如 8001",
    )
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("--port 必須介於 1 到 65535")

    if not args.ini.lower().endswith(".json"):
        parser.error("--ini 必須指定 JSON 設定檔，例如 qiguan.json")
    return args


ARGS = parse_args()
CONFIG_PATH = Path(ARGS.ini).expanduser()
if not CONFIG_PATH.is_absolute():
    CONFIG_PATH = BASE_DIR / CONFIG_PATH
CONFIG_PATH = CONFIG_PATH.resolve()
HTTP_PORT = ARGS.port


def load_json_object(path: Path) -> Dict[str, Any]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise RuntimeError(f"無法讀取設定檔 {path}: {exc}") from exc
    if not isinstance(value, dict):
        raise RuntimeError(f"設定檔必須是 JSON object：{path}")
    return value


project_config = load_json_object(CONFIG_PATH)
_configured_home = Path(str(project_config.get("homepath", BASE_DIR))).expanduser()
HOME_PATH = _configured_home.resolve()
CASENAME = str(project_config.get("casename", "qiguan")).strip().strip("/")
if not re.fullmatch(r"[A-Za-z0-9_-]+", CASENAME):
    raise RuntimeError(f"casename 僅允許英文字母、數字、底線與連字號：{CASENAME!r}")
API_PREFIX = f"/{CASENAME}/api"

# Resolve all project-specific paths and the FAISS selection from the same
# config file used by this service instance.
CONFIGURED_KNOWLEDGE_BASE_ID = str(project_config.get("faiss", "")).strip()
DEFAULT_VECTORSTORE_PATH = HOME_PATH / "knowledges" / "library_stores" / "__none__" / "faiss"
KNOWLEDGE_BASES_PATH = HOME_PATH / "knowledges" / "knowledge_bases.json"

RAG_API_BASE_URL = os.getenv("SSAS_RAG_API_BASE_URL", "http://127.0.0.1:5174").rstrip("/")
RAG_TIMEOUT_SECONDS = int(os.getenv("SSAS_RAG_TIMEOUT_SECONDS", "600"))

EMBEDDING_MODEL = "intfloat/multilingual-e5-base"
EMBEDDING_DEVICE = os.getenv("SSAS_EMBEDDING_DEVICE", "cpu").strip() or "cpu"
RETRIEVAL_K = max(1, min(int(os.getenv("SSAS_RETRIEVAL_K", "5")), 12))
RETRIEVAL_SCORE_THRESHOLD = float(
    os.getenv("SSAS_RETRIEVAL_SCORE_THRESHOLD", "1.15")
)
MAX_INPUT_CHARS = max(500, int(os.getenv("SSAS_MAX_INPUT_CHARS", "4000")))
MAX_SESSION_TURNS = max(1, min(int(os.getenv("SSAS_SESSION_TURNS", "6")), 20))
MAX_SESSIONS = max(20, int(os.getenv("SSAS_MAX_SESSIONS", "2000")))


def resolve_knowledge_base_settings() -> Tuple[Path, str, str]:
    """Resolve the same configured knowledge base used by this app's RAG UI."""
    try:
        catalog = load_json_object(KNOWLEDGE_BASES_PATH)
    except RuntimeError as exc:
        logger.warning("Unable to load knowledge-base catalog: %s", exc)
        return DEFAULT_VECTORSTORE_PATH, "", ""

    # The web management service can update the selected ID in this same ini
    # file. Reload it on webhook reload so LINE follows that selection too.
    current_config = load_json_object(CONFIG_PATH)
    active_id = str(current_config.get("faiss", "")).strip()
    libraries = catalog.get("libraries", [])
    if isinstance(libraries, list):
        for item in libraries:
            if not isinstance(item, dict) or str(item.get("id", "")) != active_id:
                continue
            index_path = str(item.get("index_path", "")).strip()
            if index_path:
                system_prompt = str(item.get("system_prompt", "")).strip()
                return Path(index_path).expanduser(), active_id, system_prompt
    return DEFAULT_VECTORSTORE_PATH, "", ""


def resolve_vectorstore_path() -> Tuple[Path, str]:
    """Compatibility helper for callers that only need the path and id."""
    path, knowledge_base_id, _ = resolve_knowledge_base_settings()
    return path, knowledge_base_id


OLLAMA_MODEL = str(project_config.get("ollama_model", "nemotron-3.5-lightning:latest")).strip() or "nemotron-3.5-lightning:latest"
OLLAMA_BASE_URL = str(project_config.get("ollama_base_url", "http://127.0.0.1:11434")).strip().rstrip("/")
DEFAULT_SYSTEM_PROMPT = str(project_config.get("default_system_prompt", "")).strip()
NO_INFO_ANSWER = str(
    project_config.get("no_info_answer", "資料中沒有相關資訊")
).strip() or "資料中沒有相關資訊"
LINE_CHANNEL_ACCESS_TOKEN = str(project_config.get("LINE_CHANNEL_ACCESS_TOKEN", "")).strip()
LINE_CHANNEL_SECRET = str(project_config.get("LINE_CHANNEL_SECRET", "")).strip()

log_path = Path(os.getenv("SSAS_LINE_LOG_PATH", str(BASE_DIR / "ssas_line.log")))
log_path.parent.mkdir(parents=True, exist_ok=True)
logging.basicConfig(
    filename=log_path,
    filemode="a",
    format="%(asctime)s %(levelname)s %(message)s",
    encoding="utf-8",
    level=logging.INFO,
)
logger = logging.getLogger("ssas_line")

def ensure_chat_database() -> None:
    """Ensure chat profiles and audit entries are stored in PostgreSQL."""
    ensure_chat_schema()


try:
    ensure_chat_database()
except Exception:
    logger.exception("Failed to initialize LINE chat tables in PostgreSQL gdserver")

app = Flask(__name__)
line_configuration = Configuration(access_token=LINE_CHANNEL_ACCESS_TOKEN)
line_handler = WebhookHandler(LINE_CHANNEL_SECRET)


@dataclass(frozen=True)
class AnswerResult:
    answer: str
    sources: List[str]


_knowledge_lock = threading.RLock()
_knowledge_initialized = False
_knowledge_store: Optional[Any] = None
_knowledge_error: Optional[str] = None
_knowledge_path: Path = DEFAULT_VECTORSTORE_PATH
_knowledge_base_id = ""
_knowledge_system_prompt = ""

_sessions_lock = threading.RLock()
_session_histories: "OrderedDict[str, Deque[Dict[str, str]]]" = OrderedDict()
_session_locks: "OrderedDict[str, threading.RLock]" = OrderedDict()


def initialize_knowledge(force: bool = False) -> bool:
    """Read index metadata only; all model and FAISS work belongs to 5174."""
    global _knowledge_initialized, _knowledge_store, _knowledge_error
    global _knowledge_path, _knowledge_base_id, _knowledge_system_prompt
    with _knowledge_lock:
        _knowledge_path, _knowledge_base_id, _knowledge_system_prompt = resolve_knowledge_base_settings()
        available = (_knowledge_path / "index.faiss").is_file() and (_knowledge_path / "index.pkl").is_file()
        _knowledge_initialized = True
        _knowledge_store = True if available else None
        _knowledge_error = None if available else "知識庫索引尚未建立"
        return available


def inference_session_id(session_key: str) -> str:
    # Separate support conversations from the 5174 management/test UI.
    return "support:" + hashlib.sha256(session_key.encode("utf-8")).hexdigest()


def normalize_session_component(value: str, fallback: str) -> str:
    # ``\w`` is Unicode-aware in Python, so Chinese session IDs remain distinct.
    safe = re.sub(r"[^\w.:-]+", "-", value.strip()).strip("-.")
    if not safe:
        safe = fallback
    return safe[:128]


def build_web_session_key(session_id: str) -> str:
    return f"web:{normalize_session_component(session_id, 'anonymous')}"


def get_line_source_type(event: Any) -> str:
    return str(getattr(event.source, "type", "") or "user").lower()


def build_line_session_key(event: Any) -> str:
    source_type = get_line_source_type(event)
    user_id = str(getattr(event.source, "user_id", "") or "unknown-user")
    if source_type == "group":
        scope_id = str(getattr(event.source, "group_id", "") or "unknown-group")
    elif source_type == "room":
        scope_id = str(getattr(event.source, "room_id", "") or "unknown-room")
    else:
        scope_id = user_id
    raw = f"{source_type}:{scope_id}:{user_id}"
    # Hash LINE identifiers before using them as an in-memory key or log field.
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:32]
    return f"line:{source_type}:{digest}"


def _get_session_lock(session_key: str) -> threading.RLock:
    with _sessions_lock:
        lock = _session_locks.get(session_key)
        if lock is None:
            lock = threading.RLock()
            _session_locks[session_key] = lock
        else:
            _session_locks.move_to_end(session_key)
        while len(_session_locks) > MAX_SESSIONS:
            old_key, _ = _session_locks.popitem(last=False)
            _session_histories.pop(old_key, None)
        return lock


def get_session_history(session_key: str) -> List[Dict[str, str]]:
    with _sessions_lock:
        history = _session_histories.get(session_key)
        if history is None:
            return []
        _session_histories.move_to_end(session_key)
        return [dict(message) for message in history]


def remember_exchange(session_key: str, question: str, answer: str) -> None:
    with _sessions_lock:
        history = _session_histories.get(session_key)
        if history is None:
            history = deque(maxlen=MAX_SESSION_TURNS * 2)
            _session_histories[session_key] = history
        history.append({"role": "user", "content": question})
        history.append({"role": "assistant", "content": answer})
        _session_histories.move_to_end(session_key)
        while len(_session_histories) > MAX_SESSIONS:
            old_key, _ = _session_histories.popitem(last=False)
            _session_locks.pop(old_key, None)


def clear_session(session_key: str) -> None:
    with _sessions_lock:
        _session_histories.pop(session_key, None)
    response = requests.post(
        f"{RAG_API_BASE_URL}{API_PREFIX}/chat/reset",
        json={"session_id": inference_session_id(session_key)}, timeout=(5, 10),
    )
    response.raise_for_status()


def _retrieval_query(question: str, history: Sequence[Dict[str, str]]) -> str:
    """Give short follow-up questions enough context for vector retrieval."""
    if len(question) >= 36:
        return question
    previous_questions = [
        item["content"]
        for item in reversed(history)
        if item.get("role") == "user" and item.get("content")
    ]
    if not previous_questions:
        return question
    return f"{previous_questions[0]}\n後續問題：{question}"


def answer_support_question(question: str, session_key: str) -> AnswerResult:
    """Forward website/LINE inference to the single GPU model owner (5174)."""
    with _get_session_lock(session_key):
        with requests.post(
            f"{RAG_API_BASE_URL}{API_PREFIX}/chat",
            json={"question": question, "session_id": inference_session_id(session_key), "top_k": RETRIEVAL_K},
            stream=True, timeout=(5, RAG_TIMEOUT_SECONDS),
        ) as response:
            response.raise_for_status()
            for raw in response.iter_lines():
                if not raw:
                    continue
                event = json.loads(raw)
                if event.get("type") == "error":
                    raise RuntimeError(event.get("error") or "RAG 推論失敗")
                if event.get("type") == "done":
                    result = event.get("data", {})
                    if not result.get("ok") or result.get("llm_error") or result.get("rerank_error"):
                        raise RuntimeError(result.get("llm_error") or result.get("rerank_error") or "RAG 推論失敗")
                    answer = result.get("answer") or NO_INFO_ANSWER
                    sources = list(dict.fromkeys(item["name"] for item in result.get("sources", []) if item.get("name")))
                    return AnswerResult(answer=answer, sources=sources)
            raise RuntimeError("RAG 回應中斷，沒有完成結果")


def get_web_chat_cors_headers() -> Dict[str, str]:
    configured = os.getenv("WEB_CHAT_ALLOWED_ORIGINS", "*").strip()
    origin = request.headers.get("Origin", "").strip()
    if configured == "*":
        allowed_origin = "*"
    else:
        allowed = {item.strip() for item in configured.split(",") if item.strip()}
        allowed_origin = origin if origin in allowed else ""

    headers = {
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
    }
    if allowed_origin:
        headers["Access-Control-Allow-Origin"] = allowed_origin
        if allowed_origin != "*":
            headers["Vary"] = "Origin"
    return headers


def extract_web_chat_message(payload: Dict[str, Any]) -> str:
    direct = payload.get("message") or payload.get("question")
    if isinstance(direct, str):
        return direct.strip()

    messages = payload.get("messages")
    if isinstance(messages, list):
        for item in reversed(messages):
            if not isinstance(item, dict) or item.get("role") != "user":
                continue
            content = item.get("content")
            if isinstance(content, str):
                return content.strip()
    return ""


@app.route(f"{API_PREFIX}/chat", methods=["POST", "OPTIONS"])
def web_chat_api():
    """Receive website chat messages and return an SSAS customer-service answer."""
    cors_headers = get_web_chat_cors_headers()
    if request.method == "OPTIONS":
        return "", 204, cors_headers

    if not request.is_json:
        response = jsonify(ok=False, error="Content-Type 必須是 application/json")
        response.headers.update(cors_headers)
        return response, 415

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        response = jsonify(ok=False, error="JSON 格式不正確")
        response.headers.update(cors_headers)
        return response, 400

    question = extract_web_chat_message(payload)
    if not question:
        response = jsonify(ok=False, error="message 不可為空")
        response.headers.update(cors_headers)
        return response, 400
    if len(question) > MAX_INPUT_CHARS:
        response = jsonify(
            ok=False,
            error=f"message 長度不可超過 {MAX_INPUT_CHARS} 個字元",
        )
        response.headers.update(cors_headers)
        return response, 413

    supplied_session_id = str(
        payload.get("session_id") or payload.get("sessionId") or ""
    ).strip()
    session_id = normalize_session_component(
        supplied_session_id or uuid.uuid4().hex,
        uuid.uuid4().hex,
    )
    session_key = build_web_session_key(session_id)
    try:
        if payload.get("reset") is True:
            clear_session(session_key)
        result = answer_support_question(question, session_key)
    except Exception:
        logger.exception("Website chat failed session=%s", session_key)
        response = jsonify(ok=False, error="AI 服務暫時無法處理此問題")
        response.headers.update(cors_headers)
        return response, 503

    logger.info(
        "Website chat completed session=%s input_chars=%d output_chars=%d sources=%d",
        session_key,
        len(question),
        len(result.answer),
        len(result.sources),
    )
    response = jsonify(
        ok=True,
        answer=result.answer,
        reply=result.answer,
        session_id=session_id,
        sources=result.sources,
        model=OLLAMA_MODEL,
    )
    response.headers.update(cors_headers)
    return response, 200


def is_group_or_room_message(event: Any) -> bool:
    return get_line_source_type(event) in {"group", "room"}


def get_bot_mentionees(event: Any) -> List[Any]:
    mention = getattr(event.message, "mention", None)
    mentionees = getattr(mention, "mentionees", None) or []
    return [item for item in mentionees if bool(getattr(item, "is_self", False))]


def is_bot_mentioned(event: Any) -> bool:
    return bool(get_bot_mentionees(event))


def remove_bot_mentions(text: str, event: Any) -> str:
    spans: List[Tuple[int, int]] = []
    for mentionee in get_bot_mentionees(event):
        index = getattr(mentionee, "index", None)
        length = getattr(mentionee, "length", None)
        if isinstance(index, int) and isinstance(length, int) and length > 0:
            spans.append((index, index + length))
    cleaned = text
    for start, end in sorted(spans, reverse=True):
        cleaned = cleaned[:start] + cleaned[end:]
    return re.sub(r"\s+", " ", cleaned).strip() or text.strip()


def get_line_user_profile(api: MessagingApi, event: Any, user_id: str) -> Any:
    source_type = get_line_source_type(event)
    if source_type == "group":
        group_id = getattr(event.source, "group_id", None)
        if group_id:
            return api.get_group_member_profile(group_id, user_id)
    if source_type == "room":
        room_id = getattr(event.source, "room_id", None)
        if room_id:
            return api.get_room_member_profile(room_id, user_id)
    return api.get_profile(user_id)


def build_chat_user_id(event: Any, user_id: Optional[str]) -> Optional[str]:
    if not user_id:
        return None
    source_type = get_line_source_type(event)
    if source_type == "group":
        group_id = getattr(event.source, "group_id", None)
        return f"{group_id}:{user_id}" if group_id else user_id
    if source_type == "room":
        room_id = getattr(event.source, "room_id", None)
        return f"{room_id}:{user_id}" if room_id else user_id
    return user_id


def object_field(value: Any, name: str) -> Any:
    if isinstance(value, dict):
        return value.get(name)
    return getattr(value, name, None)


def record_line_turn(
    profile: Any,
    event: Any,
    text: str,
    chat_user_id: str,
    session_key: str,
    role: str,
) -> None:
    """Save one user/assistant turn to the database shared with ragmain."""
    now = datetime.now().astimezone().isoformat(timespec="seconds")
    source_type = get_line_source_type(event)
    source = getattr(event, "source", None)
    line_user_id = str(getattr(source, "user_id", "") or chat_user_id)
    group_id = (
        getattr(source, "group_id", None)
        or getattr(source, "room_id", None)
    )
    display_name = object_field(profile, "display_name")
    message = getattr(event, "message", None)
    message_id = str(getattr(message, "id", "") or "") if role == "user" else None
    message_type = str(getattr(message, "type", "text") or "text")
    try:
        knowledge_base_id = resolve_vectorstore_path()[1] or "unassigned"
    except Exception:
        knowledge_base_id = _knowledge_base_id or "unassigned"

    try:
        with pg_connect() as conn:
            if role == "user":
                conn.execute("""
                    INSERT INTO line_chat_user (
                        knowledge_base_id, user_id, display_name, picture_url,
                        status_message, language, source_type, group_id,
                        first_seen_at, last_seen_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (knowledge_base_id, user_id) DO UPDATE SET
                        display_name = COALESCE(EXCLUDED.display_name, line_chat_user.display_name),
                        picture_url = COALESCE(EXCLUDED.picture_url, line_chat_user.picture_url),
                        status_message = COALESCE(EXCLUDED.status_message, line_chat_user.status_message),
                        language = COALESCE(EXCLUDED.language, line_chat_user.language),
                        source_type = EXCLUDED.source_type,
                        group_id = EXCLUDED.group_id,
                        last_seen_at = EXCLUDED.last_seen_at
                """, (
                    knowledge_base_id, line_user_id, display_name,
                    object_field(profile, "picture_url"),
                    object_field(profile, "status_message"),
                    object_field(profile, "language"), source_type, group_id, now, now,
                ))
            conn.execute("""
                INSERT INTO line_chat_log (
                    session_key, user_id, displayname, source_type, group_id,
                    role, message_type, message_id, text,
                    knowledge_base_id, created_at
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """, (
                session_key, line_user_id, display_name, source_type, group_id,
                role, message_type, message_id, text, knowledge_base_id, now,
            ))
    except Exception:
        logger.exception(
            "Failed to save LINE %s turn in PostgreSQL gdserver user=%s",
            role,
            line_user_id,
        )


@app.route("/callback", methods=["POST"])
def callback():
    """Receive and verify LINE webhook events."""
    if not LINE_CHANNEL_ACCESS_TOKEN or not LINE_CHANNEL_SECRET:
        return "LINE webhook 尚未設定", 503
    signature = request.headers.get("X-Line-Signature", "")
    if not signature:
        abort(400)
    body = request.get_data(as_text=True)
    try:
        line_handler.handle(body, signature)
    except InvalidSignatureError:
        logger.warning("Rejected LINE webhook with an invalid signature")
        abort(400)
    logger.info("LINE webhook accepted body_chars=%d", len(body))
    return "OK", 200


@line_handler.add(MessageEvent, message=TextMessageContent)
def handle_line_message(event: Any) -> None:
    """Answer LINE text events with the same engine used by the namespaced chat API."""
    user_text = str(event.message.text or "").strip()
    if not user_text:
        return

    user_id = getattr(event.source, "user_id", None)
    chat_user_id = build_chat_user_id(event, user_id)
    session_key = build_line_session_key(event)

    with ApiClient(line_configuration) as api_client:
        line_api = MessagingApi(api_client)
        profile = None
        if user_id:
            try:
                profile = get_line_user_profile(line_api, event, user_id)
            except Exception:
                logger.exception("Failed to load LINE user profile")
        if chat_user_id:
            record_line_turn(
                profile,
                event,
                user_text,
                chat_user_id,
                session_key,
                "user",
            )

        if is_group_or_room_message(event) and not is_bot_mentioned(event):
            logger.info("Recorded LINE group/room message without bot mention")
            return

        question = (
            remove_bot_mentions(user_text, event)
            if is_group_or_room_message(event)
            else user_text
        )
        try:
            result = answer_support_question(question, session_key)
            answer = result.answer
        except Exception:
            logger.exception("LINE answer failed session=%s", session_key)
            answer = "AI 服務目前暫時無法處理此問題，請稍後再試。"

        line_api.reply_message_with_http_info(
            ReplyMessageRequest(
                reply_token=event.reply_token,
                messages=[TextMessage(text=answer[:4900])],
            )
        )
        if chat_user_id:
            record_line_turn(
                profile,
                event,
                answer[:4900],
                chat_user_id,
                session_key,
                "assistant",
            )
        logger.info(
            "LINE chat completed session=%s input_chars=%d output_chars=%d",
            session_key,
            len(question),
            len(answer),
        )


@app.route("/", methods=["GET"])
def home():
    return (
        "SSAS AI customer-service server is running.\n"
        f"Website endpoint: POST {API_PREFIX}/chat\n"
        "LINE endpoint: POST /callback\n"
        f"Health endpoint: GET {API_PREFIX}/healthz\n",
        200,
        {"Content-Type": "text/plain; charset=utf-8"},
    )


def ollama_model_installed() -> Optional[bool]:
    try:
        response = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=(2, 4))
        response.raise_for_status()
        models = response.json().get("models", [])
    except Exception:
        return None
    names = {
        str(item.get("name") or item.get("model") or "")
        for item in models
        if isinstance(item, dict)
    }
    return OLLAMA_MODEL in names


@app.route(f"{API_PREFIX}/healthz", methods=["GET"])
def healthz():
    initialize_knowledge()
    model_status = ollama_model_installed()
    return jsonify(
        status="ok",
        line_configured=bool(LINE_CHANNEL_ACCESS_TOKEN and LINE_CHANNEL_SECRET),
        ollama_reachable=model_status is not None,
        ollama_model=OLLAMA_MODEL,
        ollama_model_installed=model_status,
        embedding_model=EMBEDDING_MODEL,
        inference_url=RAG_API_BASE_URL,
        local_models=False,
        knowledge_initialized=_knowledge_initialized,
        knowledge_available=_knowledge_store is not None,
        knowledge_base_id=_knowledge_base_id,
        knowledge_index_path=str(_knowledge_path),
        knowledge_error=_knowledge_error,
    ), 200


def reload_authorized() -> bool:
    token = os.getenv("SSAS_ADMIN_TOKEN", "").strip()
    if token:
        supplied = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
        return hmac.compare_digest(supplied, token)
    return request.remote_addr in {"127.0.0.1", "::1"}

def reload_knowledge_background():
    try:
        initialize_knowledge(force=True)
        logger.info("SSAS knowledge reload completed")
    except Exception:
        logger.exception("SSAS knowledge reload failed")

@app.route(f"{API_PREFIX}/reload", methods=["GET", "POST"])
def reload_knowledge():
    if not reload_authorized():
        abort(403)

    threading.Thread(
        target=reload_knowledge_background,
        daemon=True,
    ).start()

    return jsonify(ok=True), 200

if __name__ == "__main__":
    host = os.getenv("SSAS_LINE_HOST", "0.0.0.0")
    print(f"[QIGUAN_LINE] INI    = {CONFIG_PATH}")
    print(f"[QIGUAN_LINE] CASENAME = {CASENAME}")
    print(f"[QIGUAN_LINE] FAISS  = {CONFIGURED_KNOWLEDGE_BASE_ID}")
    print(f"[QIGUAN_LINE] Host   = {host}")
    print(f"[QIGUAN_LINE] Port   = {HTTP_PORT}")
    print(f"[QIGUAN_LINE] Webhook= http://127.0.0.1:{HTTP_PORT}/callback")
    print(f"[QIGUAN_LINE] API    = {API_PREFIX}")
    app.run(
        host=host,
        port=HTTP_PORT,
        threaded=True,
    )

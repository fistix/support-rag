from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from threading import Lock


@dataclass
class UsageStats:
    chat_requests: int = 0
    chat_tokens_input: int = 0
    chat_tokens_output: int = 0
    embedding_tokens: int = 0
    documents_ingested: int = 0
    chunks_ingested: int = 0
    last_reset: str = datetime.utcnow().isoformat()


_lock = Lock()
_stats = UsageStats()


def record_chat(input_tokens: int | None, output_tokens: int | None):
    with _lock:
        _stats.chat_requests += 1
        if input_tokens is not None:
            _stats.chat_tokens_input += input_tokens
        if output_tokens is not None:
            _stats.chat_tokens_output += output_tokens


def record_ingest(tokens: int, chunks: int):
    with _lock:
        _stats.documents_ingested += 1
        _stats.chunks_ingested += chunks
        _stats.embedding_tokens += tokens


def snapshot():
    with _lock:
        return {
            "chatRequests": _stats.chat_requests,
            "chatTokensInput": _stats.chat_tokens_input,
            "chatTokensOutput": _stats.chat_tokens_output,
            "embeddingTokens": _stats.embedding_tokens,
            "documentsIngested": _stats.documents_ingested,
            "chunksIngested": _stats.chunks_ingested,
            "lastReset": _stats.last_reset,
        }


def reset():
    global _stats
    with _lock:
        _stats = UsageStats(last_reset=datetime.utcnow().isoformat())

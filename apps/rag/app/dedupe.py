from __future__ import annotations

import hashlib
import sqlite3
import time
from typing import Optional, Tuple

from .config import settings


def hash_text(text: str) -> str:
    normalized = " ".join(text.split())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


class DedupeStore:
    def __init__(self, path: str) -> None:
        self._path = path
        self._init_db()

    def _init_db(self) -> None:
        with sqlite3.connect(self._path) as conn:
            conn.execute(
                "CREATE TABLE IF NOT EXISTS content_hashes (hash TEXT PRIMARY KEY, document_id TEXT, updated_at REAL)"
            )
            conn.execute(
                "CREATE TABLE IF NOT EXISTS doc_hashes (document_id TEXT PRIMARY KEY, content_hash TEXT, updated_at REAL)"
            )

    def get_by_hash(self, content_hash: str) -> Optional[Tuple[str, str]]:
        with sqlite3.connect(self._path) as conn:
            cur = conn.execute(
                "SELECT hash, document_id FROM content_hashes WHERE hash = ?", (content_hash,)
            )
            row = cur.fetchone()
            return (row[0], row[1]) if row else None

    def get_doc_hash(self, document_id: str) -> Optional[str]:
        with sqlite3.connect(self._path) as conn:
            cur = conn.execute(
                "SELECT content_hash FROM doc_hashes WHERE document_id = ?", (document_id,)
            )
            row = cur.fetchone()
            return row[0] if row else None

    def record(self, document_id: str, content_hash: str) -> None:
        now = time.time()
        with sqlite3.connect(self._path) as conn:
            conn.execute(
                "INSERT OR REPLACE INTO content_hashes (hash, document_id, updated_at) VALUES (?, ?, ?)",
                (content_hash, document_id, now),
            )
            conn.execute(
                "INSERT OR REPLACE INTO doc_hashes (document_id, content_hash, updated_at) VALUES (?, ?, ?)",
                (document_id, content_hash, now),
            )


dedupe_store = DedupeStore(settings.DEDUP_DB_PATH)

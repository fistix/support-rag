from __future__ import annotations

import sqlite3
import time
from dataclasses import dataclass
from typing import List, Dict

from ..config import settings


@dataclass
class Message:
    role: str
    content: str
    timestamp: float


class ConversationStore:
    def append(self, session_id: str, role: str, content: str) -> None:
        raise NotImplementedError

    def get(self, session_id: str) -> List[Message]:
        raise NotImplementedError

    def clear(self, session_id: str) -> None:
        raise NotImplementedError


class MemoryConversationStore(ConversationStore):
    def __init__(self) -> None:
        self._store: Dict[str, List[Message]] = {}
        self._updated_at: Dict[str, float] = {}

    def _is_expired(self, session_id: str) -> bool:
        updated = self._updated_at.get(session_id)
        if updated is None:
            return False
        ttl = settings.CONVERSATION_HISTORY_TTL_HOURS * 3600
        return (time.time() - updated) > ttl

    def append(self, session_id: str, role: str, content: str) -> None:
        if self._is_expired(session_id):
            self._store.pop(session_id, None)
        messages = self._store.get(session_id, [])
        messages.append(Message(role=role, content=content, timestamp=time.time()))
        if len(messages) > settings.CONVERSATION_HISTORY_MAX_MESSAGES:
            messages = messages[-settings.CONVERSATION_HISTORY_MAX_MESSAGES :]
        self._store[session_id] = messages
        self._updated_at[session_id] = time.time()

    def get(self, session_id: str) -> List[Message]:
        if self._is_expired(session_id):
            self._store.pop(session_id, None)
            self._updated_at.pop(session_id, None)
            return []
        return self._store.get(session_id, [])

    def clear(self, session_id: str) -> None:
        self._store.pop(session_id, None)
        self._updated_at.pop(session_id, None)


class SQLiteConversationStore(ConversationStore):
    def __init__(self, db_path: str = "conversation.db") -> None:
        self._db_path = db_path
        self._init_db()

    def _init_db(self) -> None:
        with sqlite3.connect(self._db_path) as conn:
            conn.execute(
                "CREATE TABLE IF NOT EXISTS messages (session_id TEXT, role TEXT, content TEXT, ts REAL)"
            )
            conn.execute(
                "CREATE TABLE IF NOT EXISTS sessions (session_id TEXT PRIMARY KEY, updated_at REAL)"
            )

    def _is_expired(self, conn: sqlite3.Connection, session_id: str) -> bool:
        cur = conn.execute("SELECT updated_at FROM sessions WHERE session_id = ?", (session_id,))
        row = cur.fetchone()
        if not row:
            return False
        ttl = settings.CONVERSATION_HISTORY_TTL_HOURS * 3600
        return (time.time() - row[0]) > ttl

    def append(self, session_id: str, role: str, content: str) -> None:
        with sqlite3.connect(self._db_path) as conn:
            if self._is_expired(conn, session_id):
                conn.execute("DELETE FROM messages WHERE session_id = ?", (session_id,))
                conn.execute("DELETE FROM sessions WHERE session_id = ?", (session_id,))
            conn.execute(
                "INSERT INTO messages (session_id, role, content, ts) VALUES (?, ?, ?, ?)",
                (session_id, role, content, time.time()),
            )
            conn.execute(
                "INSERT INTO sessions (session_id, updated_at) VALUES (?, ?) ON CONFLICT(session_id) DO UPDATE SET updated_at=excluded.updated_at",
                (session_id, time.time()),
            )

            cur = conn.execute(
                "SELECT rowid FROM messages WHERE session_id = ? ORDER BY ts DESC LIMIT ?",
                (session_id, settings.CONVERSATION_HISTORY_MAX_MESSAGES),
            )
            rows = cur.fetchall()
            if rows:
                keep_ids = tuple(row[0] for row in rows)
                conn.execute(
                    f"DELETE FROM messages WHERE session_id = ? AND rowid NOT IN ({','.join(['?'] * len(keep_ids))})",
                    (session_id, *keep_ids),
                )

    def get(self, session_id: str) -> List[Message]:
        with sqlite3.connect(self._db_path) as conn:
            if self._is_expired(conn, session_id):
                conn.execute("DELETE FROM messages WHERE session_id = ?", (session_id,))
                conn.execute("DELETE FROM sessions WHERE session_id = ?", (session_id,))
                return []
            cur = conn.execute(
                "SELECT role, content, ts FROM messages WHERE session_id = ? ORDER BY ts ASC",
                (session_id,),
            )
            return [Message(role=row[0], content=row[1], timestamp=row[2]) for row in cur.fetchall()]

    def clear(self, session_id: str) -> None:
        with sqlite3.connect(self._db_path) as conn:
            conn.execute("DELETE FROM messages WHERE session_id = ?", (session_id,))
            conn.execute("DELETE FROM sessions WHERE session_id = ?", (session_id,))


store: ConversationStore
if settings.CONVERSATION_STORAGE_TYPE.lower() == "sqlite":
    store = SQLiteConversationStore()
else:
    store = MemoryConversationStore()

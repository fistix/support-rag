from __future__ import annotations

from typing import Any, Dict, List


FALLBACK_ANSWER = "I don't have enough information to answer that. Would you like to contact support?"


def build_context(matches: List[Dict[str, Any]]) -> str:
    blocks = []
    for match in matches:
        meta = match.get("metadata", {}) or {}
        title = meta.get("title", "")
        chunk_index = meta.get("chunkIndex", "")
        vector_id = match.get("id", "")
        text = meta.get("text", "")
        blocks.append(f"[Document: {title} | Chunk: {chunk_index} | Id: {vector_id}]\n{text}")
    return "\n\n".join(blocks)


def build_history_text(history) -> str:
    if not history:
        return ""
    lines = ["Previous conversation:"]
    for msg in history:
        role = "User" if msg.role == "user" else "Assistant"
        lines.append(f"{role}: {msg.content}")
    return "\n".join(lines)


def map_citations(citation_ids: List[str], matches: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    by_id = {m.get("id"): m for m in matches}
    citations = []
    for cid in citation_ids:
        match = by_id.get(cid)
        if not match:
            continue
        meta = match.get("metadata", {}) or {}
        citations.append(
            {
                "id": match.get("id"),
                "documentId": meta.get("documentId"),
                "title": meta.get("title"),
                "chunkIndex": meta.get("chunkIndex"),
                "score": match.get("score", 0.0),
            }
        )
    return citations

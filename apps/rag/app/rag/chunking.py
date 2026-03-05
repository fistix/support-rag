from __future__ import annotations

import re
from typing import List


def _split_paragraphs(text: str) -> List[str]:
    parts = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    return parts if parts else [text.strip()]


def _split_long(text: str, size: int, overlap: int) -> List[str]:
    chunks = []
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        chunks.append(text[start:end])
        if end == len(text):
            break
        start = max(end - overlap, 0)
    return chunks


def chunk_text(text: str, chunk_size: int, overlap: int) -> List[str]:
    paragraphs = _split_paragraphs(text)
    chunks: List[str] = []
    current = ""
    for para in paragraphs:
        if len(para) > chunk_size:
            if current:
                chunks.append(current.strip())
                current = ""
            chunks.extend(_split_long(para, chunk_size, overlap))
            continue

        if len(current) + len(para) + 2 <= chunk_size:
            current = f"{current}\n\n{para}".strip()
        else:
            if current:
                chunks.append(current.strip())
            current = para

    if current:
        chunks.append(current.strip())

    # apply overlap across chunks
    if overlap > 0 and len(chunks) > 1:
        with_overlap: List[str] = [chunks[0]]
        for i in range(1, len(chunks)):
            prev = with_overlap[-1]
            prefix = prev[-overlap:] if len(prev) >= overlap else prev
            with_overlap.append(prefix + chunks[i])
        chunks = with_overlap

    return [c.strip() for c in chunks if c.strip()]

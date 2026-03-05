from __future__ import annotations

from typing import List

from .chunking import chunk_text
from .interfaces import Chunker
from ..config import settings


class DefaultChunker(Chunker):
    def __init__(self, chunk_size: int | None = None, overlap: int | None = None) -> None:
        self._chunk_size = chunk_size or settings.CHUNK_SIZE_CHARS
        self._overlap = overlap or settings.CHUNK_OVERLAP_CHARS

    def chunk(self, text: str) -> List[str]:
        return chunk_text(text, self._chunk_size, self._overlap)

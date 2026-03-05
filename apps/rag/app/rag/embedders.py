from __future__ import annotations

from typing import List

from .interfaces import Embedder
from .llm import get_embeddings


class OpenAIEmbedder(Embedder):
    def __init__(self) -> None:
        self._client = get_embeddings()

    def embed_query(self, text: str) -> List[float]:
        return self._client.embed_query(text)

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return self._client.embed_documents(texts)

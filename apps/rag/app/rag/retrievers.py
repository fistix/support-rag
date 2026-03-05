from __future__ import annotations

from typing import Dict, List, Optional

from .embedders import OpenAIEmbedder
from .interfaces import Embedder, Retriever, VectorStore
from .vector_store import get_vector_store
from ..config import settings


class DefaultRetriever(Retriever):
    def __init__(self, embedder: Embedder | None = None, vector_store: VectorStore | None = None) -> None:
        self._embedder = embedder or OpenAIEmbedder()
        self._vector_store = vector_store or get_vector_store()

    def retrieve(self, query: str, namespace: Optional[str] = None) -> List[Dict]:
        query_vec = self._embedder.embed_query(query)
        results = self._vector_store.query(
            vector=query_vec,
            top_k=settings.TOP_K,
            include_metadata=True,
            namespace=namespace or settings.PINECONE_NAMESPACE,
        )

        matches = []
        raw_matches = results.get("matches", []) if isinstance(results, dict) else []
        for match in raw_matches:
            score = match.get("score", 0.0)
            if score >= settings.MIN_SCORE:
                matches.append(match)

        # fallback to raw top-K if min-score filtered everything but results exist
        if not matches and raw_matches:
            matches = list(raw_matches)

        return matches[: settings.MAX_CONTEXT_CHUNKS]

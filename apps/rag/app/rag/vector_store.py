from __future__ import annotations

from typing import Any, Dict, List, Optional, Sequence

from .interfaces import VectorStore
from .pinecone_utils import get_index


class PineconeVectorStore(VectorStore):
    def __init__(self, auto_create: bool = False) -> None:
        self._index = get_index(auto_create=auto_create)

    def upsert(self, vectors: Sequence[tuple[str, List[float], Dict[str, Any]]], namespace: Optional[str] = None) -> None:
        self._index.upsert(vectors=vectors, namespace=namespace)

    def _normalize_response(self, response: Any) -> Dict[str, Any]:
        if isinstance(response, dict):
            return response
        if hasattr(response, "to_dict"):
            return response.to_dict()
        if hasattr(response, "dict"):
            return response.dict()
        if hasattr(response, "matches"):
            return {"matches": list(response.matches or [])}
        return {}

    def query(self, vector: List[float], top_k: int, include_metadata: bool, namespace: Optional[str] = None) -> Dict[str, Any]:
        res = self._index.query(vector=vector, top_k=top_k, include_metadata=include_metadata, namespace=namespace)
        return self._normalize_response(res)

    def delete(self, filter: Dict[str, Any], namespace: Optional[str] = None) -> None:
        self._index.delete(filter=filter, namespace=namespace)

    def describe_stats(self) -> Dict[str, Any]:
        res = self._index.describe_index_stats()
        return self._normalize_response(res)


def get_vector_store(auto_create: bool = False) -> VectorStore:
    return PineconeVectorStore(auto_create=auto_create)

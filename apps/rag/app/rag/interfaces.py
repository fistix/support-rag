from __future__ import annotations

from typing import Any, Dict, List, Optional, Protocol, Sequence


class Embedder(Protocol):
    def embed_query(self, text: str) -> List[float]:
        ...

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        ...


class Chunker(Protocol):
    def chunk(self, text: str) -> List[str]:
        ...


class VectorStore(Protocol):
    def upsert(self, vectors: Sequence[tuple[str, List[float], Dict[str, Any]]], namespace: Optional[str] = None) -> None:
        ...

    def query(self, vector: List[float], top_k: int, include_metadata: bool, namespace: Optional[str] = None) -> Dict[str, Any]:
        ...

    def delete(self, filter: Dict[str, Any], namespace: Optional[str] = None) -> None:
        ...

    def describe_stats(self) -> Dict[str, Any]:
        ...


class Retriever(Protocol):
    def retrieve(self, query: str, namespace: Optional[str] = None) -> List[Dict[str, Any]]:
        ...

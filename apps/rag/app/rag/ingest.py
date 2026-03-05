from __future__ import annotations

from typing import Dict, Any, Tuple

from .chunkers import DefaultChunker
from .embedders import OpenAIEmbedder
from .interfaces import Chunker, Embedder, VectorStore
from .vector_store import get_vector_store
from .llm import count_tokens
from ..dedupe import hash_text
from ..config import settings


def ingest_document(
    document_id: str,
    title: str,
    text: str,
    metadata: Dict[str, Any] | None,
    namespace: str | None = None,
    content_hash: str | None = None,
    *,
    chunker: Chunker | None = None,
    embedder: Embedder | None = None,
    vector_store: VectorStore | None = None,
) -> Tuple[int, int]:
    chunker = chunker or DefaultChunker()
    embedder = embedder or OpenAIEmbedder()
    vector_store = vector_store or get_vector_store(auto_create=settings.PINECONE_AUTO_CREATE_INDEX)
    chunks = chunker.chunk(text)
    vectors = []
    tokens_used = 0
    doc_hash = content_hash or hash_text(text)

    for idx, chunk in enumerate(chunks):
        embedding = embedder.embed_query(chunk)
        tokens_used += count_tokens(chunk)
        vector_id = f"{document_id}:{idx}"
        meta = {
            "documentId": document_id,
            "title": title,
            "chunkIndex": idx,
            "text": chunk,
            "contentHash": doc_hash,
        }
        if metadata:
            meta.update(metadata)
        vectors.append((vector_id, embedding, meta))

    vector_store.upsert(vectors=vectors, namespace=namespace or settings.PINECONE_NAMESPACE)

    return len(chunks), tokens_used

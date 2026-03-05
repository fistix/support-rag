from __future__ import annotations

from typing import Optional
from pinecone import Pinecone
from ..config import settings


pc = Pinecone(api_key=settings.PINECONE_API_KEY)


def _default_dimension(model_name: str) -> Optional[int]:
    if model_name == "text-embedding-3-small":
        return 1536
    if model_name == "text-embedding-3-large":
        return 3072
    return None


def get_index(auto_create: bool = False):
    indexes = [idx["name"] for idx in pc.list_indexes()]
    if settings.PINECONE_INDEX_NAME not in indexes:
        if auto_create or settings.PINECONE_AUTO_CREATE_INDEX:
            dimension = settings.PINECONE_DIMENSION or _default_dimension(settings.OPENAI_EMBEDDING_MODEL)
            if not dimension:
                raise ValueError("PINECONE_DIMENSION is required to create index")
            pc.create_index(
                name=settings.PINECONE_INDEX_NAME,
                dimension=dimension,
                metric=settings.PINECONE_METRIC,
                spec={"serverless": {"cloud": "aws", "region": "us-east-1"}},
            )
        else:
            raise ValueError("INDEX_NOT_READY")
    return pc.Index(settings.PINECONE_INDEX_NAME)

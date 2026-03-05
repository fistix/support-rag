from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from ..config import settings
from ..errors import AppError
from ..rag.pinecone_utils import get_index
from ..security import verify_internal_token
from ..analytics import snapshot


router = APIRouter()


@router.delete("/v1/rag/documents/{document_id}")
def delete_document(
    document_id: str,
    namespace: str | None = Query(None),
    _: str = Depends(verify_internal_token),
):
    try:
        index = get_index(auto_create=False)
        index.delete(filter={"documentId": {"$eq": document_id}}, namespace=namespace or settings.PINECONE_NAMESPACE)
        return {"ok": True, "documentId": document_id}
    except ValueError:
        raise AppError(status_code=503, code="INDEX_NOT_READY", message="Index is not ready")


@router.get("/v1/rag/namespaces")
def list_namespaces(_: str = Depends(verify_internal_token)):
    try:
        index = get_index()
        stats = index.describe_index_stats()
        namespaces = stats.get("namespaces", {}) if isinstance(stats, dict) else {}
        return {"ok": True, "namespaces": namespaces}
    except ValueError:
        raise AppError(status_code=503, code="INDEX_NOT_READY", message="Index is not ready")


@router.get("/v1/rag/usage")
def usage(_: str = Depends(verify_internal_token)):
    return {"ok": True, "usage": snapshot()}

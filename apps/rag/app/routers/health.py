from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from ..config import settings
from ..errors import AppError
from ..rag.pinecone_utils import get_index
from ..security import verify_internal_token


router = APIRouter()


@router.get("/v1/rag/health")
def health():
    return {"ok": True, "service": "supportrag-rag", "time": datetime.utcnow().isoformat()}


@router.get("/v1/rag/health/ready")
def health_ready():
    try:
        get_index(auto_create=settings.PINECONE_AUTO_CREATE_INDEX)
    except ValueError as exc:
        if str(exc) == "INDEX_NOT_READY":
            return JSONResponse(status_code=503, content={"ok": False, "error": "INDEX_NOT_READY"})
        return JSONResponse(status_code=503, content={"ok": False, "error": str(exc)})
    if not settings.OPENAI_API_KEY:
        return JSONResponse(status_code=503, content={"ok": False, "error": "OPENAI_API_KEY missing"})
    return {"ok": True}


@router.get("/v1/rag/ping")
def ping(_: str = Depends(verify_internal_token)):
    try:
        index = get_index()
        _ = index.describe_index_stats()
        return {"ok": True, "pinecone": "ok"}
    except ValueError:
        raise AppError(status_code=503, code="INDEX_NOT_READY", message="Index is not ready")

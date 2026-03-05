from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile

from ..models import BulkIngestRequest, BulkIngestResponse, IngestRequest, IngestResponse
from ..security import verify_internal_token
from ..services.ingest_service import (
    ingest_bulk,
    ingest_file_upload,
    ingest_files_upload,
    ingest_text,
    ingest_zip_upload,
)


router = APIRouter()


@router.post("/v1/rag/ingest")
def ingest(request: IngestRequest, _: str = Depends(verify_internal_token)) -> IngestResponse:
    return ingest_text(
        request.documentId,
        request.title,
        request.text,
        request.metadata,
        request.namespace,
        sanitize_body=True,
    )


@router.post("/v1/rag/ingest/bulk")
def ingest_bulk_endpoint(request: BulkIngestRequest, _: str = Depends(verify_internal_token)) -> BulkIngestResponse:
    return ingest_bulk(request.documents, request.namespace)


@router.post("/v1/rag/ingest/file")
async def ingest_file(
    file: UploadFile,
    documentId: str = Form(...),
    title: str = Form(...),
    namespace: str | None = Form(None),
    _: str = Depends(verify_internal_token),
) -> IngestResponse:
    return ingest_file_upload(file, documentId, title, namespace)


@router.post("/v1/rag/ingest/files")
async def ingest_files(
    files: List[UploadFile] = File(...),
    documentIds: List[str] | None = Form(None),
    titles: List[str] | None = Form(None),
    namespace: str | None = Form(None),
    _: str = Depends(verify_internal_token),
) -> BulkIngestResponse:
    return ingest_files_upload(files, documentIds, titles, namespace)


@router.post("/v1/rag/ingest/zip")
async def ingest_zip(
    file: UploadFile = File(...),
    namespace: str | None = Form(None),
    _: str = Depends(verify_internal_token),
) -> BulkIngestResponse:
    return ingest_zip_upload(file, namespace)

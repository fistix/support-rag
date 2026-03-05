from __future__ import annotations

from typing import Dict, List, Optional, Tuple

from fastapi import HTTPException, UploadFile

from ..analytics import record_ingest
from ..config import settings
from ..dedupe import dedupe_store, hash_text
from ..models import BulkIngestResponse, IngestRequest, IngestResponse
from ..rag.document_sources import UploadFileSource, ZipUploadSource
from ..rag.file_parser import parse_upload
from ..rag.ingest import ingest_document
from ..utils.sanitize import sanitize_text


def _dedupe_check(document_id: str, text: str) -> Tuple[bool, str, Optional[str]]:
    content_hash = hash_text(text)
    if not settings.DEDUP_ENABLED:
        return False, content_hash, None
    if settings.DEDUP_STRATEGY == "document_id":
        existing = dedupe_store.get_doc_hash(document_id)
        if existing == content_hash:
            return True, content_hash, "duplicate_document_id"
    else:
        existing = dedupe_store.get_by_hash(content_hash)
        if existing and settings.DEDUP_ON_CONFLICT == "skip":
            return True, content_hash, f"duplicate_hash:{existing[1]}"
    return False, content_hash, None


def ingest_text(
    document_id: str,
    title: str,
    text: str,
    metadata: Dict | None,
    namespace: str | None,
    *,
    sanitize_body: bool = True,
) -> IngestResponse:
    doc_id = sanitize_text(document_id)
    doc_title = sanitize_text(title)
    body_text = sanitize_text(text) if sanitize_body else text

    if not body_text.strip():
        return IngestResponse(ok=True, documentId=doc_id, chunks=0, tokensUsed=0, skippedReason="empty_text")

    is_dup, content_hash, reason = _dedupe_check(doc_id, body_text)
    if is_dup:
        return IngestResponse(
            ok=True,
            documentId=doc_id,
            chunks=0,
            tokensUsed=0,
            skippedReason=reason,
        )

    chunks, tokens_used = ingest_document(doc_id, doc_title, body_text, metadata or {}, namespace, content_hash)
    record_ingest(tokens_used or 0, chunks)
    if settings.DEDUP_ENABLED:
        dedupe_store.record(doc_id, content_hash)
    return IngestResponse(ok=True, documentId=doc_id, chunks=chunks, tokensUsed=tokens_used)


def ingest_bulk(documents: List[IngestRequest], namespace: str | None) -> BulkIngestResponse:
    results: List[IngestResponse] = []
    skipped: List[Dict[str, str]] = []
    for doc in documents:
        resp = ingest_text(
            doc.documentId,
            doc.title,
            doc.text,
            doc.metadata,
            doc.namespace or namespace,
            sanitize_body=True,
        )
        if resp.skippedReason:
            skipped.append({"filename": resp.documentId, "reason": resp.skippedReason})
            continue
        results.append(resp)
    return BulkIngestResponse(ok=True, results=results, skipped=skipped)


def ingest_file_upload(
    file: UploadFile,
    document_id: str,
    title: str,
    namespace: str | None,
) -> IngestResponse:
    source = UploadFileSource(file, document_id, title)
    documents, skipped = source.load()
    if not documents:
        reason = skipped[0]["reason"] if skipped else "empty_text"
        return IngestResponse(ok=True, documentId=document_id, chunks=0, tokensUsed=0, skippedReason=reason)
    doc = documents[0]
    return ingest_text(doc.document_id, doc.title, doc.text, doc.metadata, namespace, sanitize_body=False)


def ingest_files_upload(
    files: List[UploadFile],
    document_ids: Optional[List[str]],
    titles: Optional[List[str]],
    namespace: str | None,
) -> BulkIngestResponse:
    results: List[IngestResponse] = []
    skipped: List[Dict[str, str]] = []
    for idx, file in enumerate(files):
        doc_id = document_ids[idx] if document_ids and idx < len(document_ids) else file.filename
        title = titles[idx] if titles and idx < len(titles) else file.filename
        doc_id = sanitize_text(doc_id or "")
        title = sanitize_text(title or "")
        try:
            text, _ = parse_upload(file)
        except HTTPException as exc:
            skipped.append({"filename": file.filename or doc_id, "reason": str(exc.detail)})
            continue
        resp = ingest_text(doc_id, title, text, {}, namespace, sanitize_body=False)
        if resp.skippedReason:
            skipped.append({"filename": file.filename or doc_id, "reason": resp.skippedReason})
            continue
        results.append(resp)
    return BulkIngestResponse(ok=True, results=results, skipped=skipped)


def ingest_zip_upload(file: UploadFile, namespace: str | None) -> BulkIngestResponse:
    source = ZipUploadSource(file)
    documents, skipped = source.load()

    results: List[IngestResponse] = []
    for doc in documents:
        resp = ingest_text(doc.document_id, doc.title, doc.text, doc.metadata, namespace, sanitize_body=False)
        if resp.skippedReason:
            skipped.append({"filename": doc.document_id, "reason": resp.skippedReason})
            continue
        results.append(resp)

    return BulkIngestResponse(ok=True, results=results, skipped=skipped)

from __future__ import annotations

import io
from typing import Tuple
from fastapi import HTTPException, UploadFile
from PyPDF2 import PdfReader
from docx import Document

from ..config import settings


def _check_size(data: bytes) -> None:
    max_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(status_code=413, detail="File too large")


def _check_mime(file: UploadFile) -> None:
    allowed = settings.allowed_mime_types()
    if file.content_type not in allowed:
        raise HTTPException(status_code=415, detail="Unsupported file type")


def _parse_pdf(data: bytes) -> str:
    reader = PdfReader(io.BytesIO(data))
    texts = []
    for page in reader.pages:
        texts.append(page.extract_text() or "")
    return "\n".join(texts).strip()


def _parse_docx(data: bytes) -> str:
    doc = Document(io.BytesIO(data))
    return "\n".join([p.text for p in doc.paragraphs]).strip()


def _parse_txt(data: bytes) -> str:
    return data.decode("utf-8", errors="ignore").strip()


def parse_file_path(filename: str, path: str) -> str:
    name = filename.lower()
    if name.endswith(".pdf"):
        reader = PdfReader(path)
        texts = []
        for page in reader.pages:
            texts.append(page.extract_text() or "")
        return "\n".join(texts).strip()
    if name.endswith(".docx"):
        doc = Document(path)
        return "\n".join([p.text for p in doc.paragraphs]).strip()
    if name.endswith(".txt") or name.endswith(".md") or name.endswith(".markdown") or name.endswith(".json") or name.endswith(".jsonl"):
        with open(path, "rb") as f:
            return f.read().decode("utf-8", errors="ignore").strip()
    raise HTTPException(status_code=415, detail=f"Unsupported file type: {filename}")

def parse_bytes(filename: str, data: bytes) -> str:
    name = filename.lower()
    if name.endswith(".pdf"):
        return _parse_pdf(data)
    if name.endswith(".txt") or name.endswith(".md") or name.endswith(".markdown") or name.endswith(".json") or name.endswith(".jsonl"):
        return _parse_txt(data)
    if name.endswith(".docx"):
        return _parse_docx(data)
    raise HTTPException(status_code=415, detail=f"Unsupported file type: {filename}")


def parse_upload(file: UploadFile) -> Tuple[str, str]:
    _check_mime(file)
    data = file.file.read()
    _check_size(data)

    if file.content_type == "application/pdf":
        return _parse_pdf(data), "pdf"
    if file.content_type in ("text/plain", "text/markdown"):
        return _parse_txt(data), "txt"
    if file.content_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        return _parse_docx(data), "docx"

    raise HTTPException(status_code=415, detail="Unsupported file type")

from __future__ import annotations

import os
import shutil
import tempfile
import zipfile
from dataclasses import dataclass
from typing import Dict, List, Optional, Protocol, Tuple

from fastapi import HTTPException, UploadFile

from ..config import settings
from .file_parser import parse_file_path, parse_upload


@dataclass
class Document:
    document_id: str
    title: str
    text: str
    metadata: Optional[Dict] = None


class DocumentSource(Protocol):
    def load(self) -> Tuple[List[Document], List[Dict[str, str]]]:
        ...


class UploadFileSource:
    def __init__(self, file: UploadFile, document_id: str, title: str) -> None:
        self._file = file
        self._document_id = document_id
        self._title = title

    def load(self) -> Tuple[List[Document], List[Dict[str, str]]]:
        try:
            text, _ = parse_upload(self._file)
        except HTTPException as exc:
            return [], [{"filename": self._file.filename or self._document_id, "reason": str(exc.detail)}]
        if not text.strip():
            return [], [{"filename": self._file.filename or self._document_id, "reason": "empty_text"}]
        return [Document(self._document_id, self._title, text, {})], []


class ZipUploadSource:
    def __init__(self, file: UploadFile) -> None:
        self._file = file

    def load(self) -> Tuple[List[Document], List[Dict[str, str]]]:
        if not self._file.filename or not self._file.filename.lower().endswith(".zip"):
            raise HTTPException(status_code=415, detail="Zip file required")

        max_zip_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024
        self._file.file.seek(0, os.SEEK_END)
        size = self._file.file.tell()
        self._file.file.seek(0)
        if size > max_zip_bytes:
            raise HTTPException(status_code=413, detail="Zip file too large")

        documents: List[Document] = []
        skipped: List[Dict[str, str]] = []
        with zipfile.ZipFile(self._file.file) as zf:
            file_infos = [info for info in zf.infolist() if not info.is_dir()]
            if len(file_infos) > settings.MAX_ZIP_FILES:
                raise HTTPException(status_code=413, detail="Too many files in zip")

            total_uncompressed = sum(info.file_size for info in file_infos)
            if total_uncompressed > settings.MAX_ZIP_UNCOMPRESSED_MB * 1024 * 1024:
                raise HTTPException(status_code=413, detail="Zip contents too large")

            for info in file_infos:
                name = info.filename
                if name.startswith("__MACOSX") or name.endswith("/"):
                    skipped.append({"filename": name, "reason": "hidden_or_directory"})
                    continue
                if info.file_size > settings.MAX_FILE_SIZE_MB * 1024 * 1024:
                    skipped.append({"filename": name, "reason": "file_too_large"})
                    continue
                if info.compress_size and info.file_size / max(info.compress_size, 1) > settings.MAX_ZIP_COMPRESSION_RATIO:
                    skipped.append({"filename": name, "reason": "compression_ratio_exceeded"})
                    continue

                tmp_path = None
                try:
                    with zf.open(info) as src, tempfile.NamedTemporaryFile(delete=False) as tmp:
                        shutil.copyfileobj(src, tmp)
                        tmp_path = tmp.name
                    text = parse_file_path(name, tmp_path)
                except HTTPException as exc:
                    skipped.append({"filename": name, "reason": str(exc.detail)})
                    continue
                finally:
                    if tmp_path:
                        try:
                            os.unlink(tmp_path)
                        except Exception:
                            pass

                if not text.strip():
                    skipped.append({"filename": name, "reason": "empty_text"})
                    continue

                base = os.path.basename(name)
                doc_id = os.path.splitext(base)[0]
                documents.append(Document(doc_id, doc_id, text, {}))

        return documents, skipped

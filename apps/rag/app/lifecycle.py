from __future__ import annotations

import logging

from .config import settings
from .rag.pinecone_utils import get_index


logger = logging.getLogger("supportrag-rag")


def validate_settings() -> None:
    missing = []
    if not settings.INTERNAL_TOKEN:
        missing.append("INTERNAL_TOKEN")
    if not settings.OPENAI_API_KEY:
        missing.append("OPENAI_API_KEY")
    if not settings.PINECONE_API_KEY:
        missing.append("PINECONE_API_KEY")
    if not settings.PINECONE_INDEX_NAME:
        missing.append("PINECONE_INDEX_NAME")
    if missing:
        logger.error("missing_required_settings", extra={"error_code": "CONFIG_MISSING", "detail": ",".join(missing)})
        raise RuntimeError(f"Missing required settings: {', '.join(missing)}")


def startup_checks() -> None:
    validate_settings()
    try:
        index = get_index(auto_create=settings.PINECONE_AUTO_CREATE_INDEX)
        stats = index.describe_index_stats()
        logger.info("Pinecone connected index=%s stats=%s", settings.PINECONE_INDEX_NAME, stats)
    except Exception as exc:
        logger.warning("Pinecone connection failed on startup: %s", exc)

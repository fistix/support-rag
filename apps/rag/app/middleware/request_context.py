from __future__ import annotations

import logging
import time
from uuid import uuid4

from fastapi import Request

from ..logging_utils import set_request_id, reset_request_id


logger = logging.getLogger("supportrag-rag")


async def request_context_middleware(request: Request, call_next):
    request_id = request.headers.get("x-request-id") or str(uuid4())
    token = set_request_id(request_id)
    request.state.request_id = request_id
    start = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        duration_ms = round((time.perf_counter() - start) * 1000, 2)
        logger.error(
            "request_failed",
            extra={"method": request.method, "path": request.url.path, "status_code": 500, "duration_ms": duration_ms},
            exc_info=True,
        )
        reset_request_id(token)
        raise
    duration_ms = round((time.perf_counter() - start) * 1000, 2)
    response.headers["x-request-id"] = request_id
    logger.info(
        "request_completed",
        extra={
            "method": request.method,
            "path": request.url.path,
            "status_code": response.status_code,
            "duration_ms": duration_ms,
        },
    )
    reset_request_id(token)
    return response

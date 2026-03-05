from __future__ import annotations

import logging
from typing import Any

from fastapi import Request, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


logger = logging.getLogger("supportrag-rag")

ERROR_CODES = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    413: "PAYLOAD_TOO_LARGE",
    415: "UNSUPPORTED_MEDIA_TYPE",
    422: "VALIDATION_ERROR",
    500: "INTERNAL_ERROR",
    503: "DEPENDENCY_UNAVAILABLE",
}


class AppError(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        self.status_code = status_code
        self.code = code
        self.message = message
        super().__init__(message)


def _error_response(request: Request, status_code: int, code: str, message: str) -> JSONResponse:
    request_id = getattr(request.state, "request_id", None)
    payload = {"error": {"code": code, "message": message, "requestId": request_id}}
    return JSONResponse(status_code=status_code, content=payload)


async def app_error_handler(request: Request, exc: AppError):
    logger.warning(
        "app_error",
        extra={"status_code": exc.status_code, "error_code": exc.code},
    )
    return _error_response(request, exc.status_code, exc.code, exc.message)


async def http_error_handler(request: Request, exc: HTTPException):
    detail: Any = exc.detail
    if isinstance(detail, dict):
        code = detail.get("code") or ERROR_CODES.get(exc.status_code, "HTTP_ERROR")
        message = detail.get("message") or detail.get("detail") or "Request failed"
    else:
        code = ERROR_CODES.get(exc.status_code, "HTTP_ERROR")
        message = str(detail)
    logger.info(
        "http_error",
        extra={"status_code": exc.status_code, "error_code": code},
    )
    return _error_response(request, exc.status_code, code, message)


async def validation_error_handler(request: Request, exc: RequestValidationError):
    logger.info(
        "validation_error",
        extra={"status_code": 422, "error_code": ERROR_CODES[422]},
    )
    return _error_response(request, 422, ERROR_CODES[422], "Validation error")


async def unhandled_error_handler(request: Request, exc: Exception):
    logger.error("unhandled_exception", exc_info=True)
    return _error_response(request, 500, ERROR_CODES[500], "Internal server error")


def register_exception_handlers(app) -> None:
    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(HTTPException, http_error_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)
    app.add_exception_handler(Exception, unhandled_error_handler)

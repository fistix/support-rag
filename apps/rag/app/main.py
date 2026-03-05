from __future__ import annotations

from fastapi import FastAPI

from .config import settings
from .errors import register_exception_handlers
from .lifecycle import startup_checks
from .logging_utils import configure_logging
from .middleware.request_context import request_context_middleware
from .routers import admin_router, chat_router, health_router, ingest_router, classify_router


configure_logging(settings.LOG_LEVEL)

app = FastAPI(title="SupportRAG RAG Service")
app.middleware("http")(request_context_middleware)
register_exception_handlers(app)
app.add_event_handler("startup", startup_checks)

app.include_router(health_router)
app.include_router(ingest_router)
app.include_router(admin_router)
app.include_router(chat_router)
app.include_router(classify_router)

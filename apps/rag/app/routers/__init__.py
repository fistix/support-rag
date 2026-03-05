from .health import router as health_router
from .ingest import router as ingest_router
from .chat import router as chat_router
from .admin import router as admin_router
from .classify import router as classify_router

__all__ = ["health_router", "ingest_router", "chat_router", "admin_router", "classify_router"]

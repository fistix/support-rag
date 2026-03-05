from typing import Any, Dict, List, Optional
from pydantic import BaseModel


class IngestRequest(BaseModel):
    documentId: str
    title: str
    text: str
    metadata: Optional[Dict[str, Any]] = None
    namespace: Optional[str] = None


class IngestResponse(BaseModel):
    ok: bool
    documentId: str
    chunks: int
    tokensUsed: Optional[int] = None
    skippedReason: Optional[str] = None


class ChatRequest(BaseModel):
    sessionId: Optional[str] = None
    message: str
    namespace: Optional[str] = None


class Citation(BaseModel):
    id: str
    documentId: str
    title: str
    chunkIndex: int
    score: float


class ChatResponse(BaseModel):
    sessionId: str
    answer: str
    citations: List[Citation]
    tokensUsed: Optional[Dict[str, Optional[int]]] = None


class ClassifyRequest(BaseModel):
    message: str


class ClassifyResponse(BaseModel):
    label: str
    confidence: float
    reason: Optional[str] = None


class HistoryMessage(BaseModel):
    role: str
    content: str
    timestamp: str


class HistoryResponse(BaseModel):
    sessionId: str
    messages: List[HistoryMessage]


class BulkIngestRequest(BaseModel):
    documents: List[IngestRequest]
    namespace: Optional[str] = None


class BulkIngestResponse(BaseModel):
    ok: bool
    results: List[IngestResponse]
    skipped: Optional[List[Dict[str, str]]] = None

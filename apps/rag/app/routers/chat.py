from __future__ import annotations

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse

from ..models import ChatRequest, ChatResponse, HistoryResponse
from ..security import verify_internal_token
from ..services.chat_service import chat_response, chat_stream_generator
from ..storage.conversation import store
from datetime import datetime


router = APIRouter()


@router.post("/v1/rag/chat")
def chat(request: ChatRequest, _: str = Depends(verify_internal_token)) -> ChatResponse:
    return chat_response(request)


@router.post("/v1/rag/chat/stream")
async def chat_stream(request: ChatRequest, _: str = Depends(verify_internal_token)):
    return StreamingResponse(chat_stream_generator(request), media_type="text/event-stream")


@router.get("/v1/rag/history/{session_id}")
def history(session_id: str, _: str = Depends(verify_internal_token)):
    messages = store.get(session_id)
    return HistoryResponse(
        sessionId=session_id,
        messages=[
            {
                "role": msg.role,
                "content": msg.content,
                "timestamp": datetime.utcfromtimestamp(msg.timestamp).isoformat(),
            }
            for msg in messages
        ],
    )


@router.delete("/v1/rag/history/{session_id}")
def clear_history(session_id: str, _: str = Depends(verify_internal_token)):
    store.clear(session_id)
    return {"ok": True}

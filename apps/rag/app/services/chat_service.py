from __future__ import annotations

from typing import Any, AsyncGenerator, Dict, Tuple
from uuid import uuid4

from ..analytics import record_chat
from ..models import ChatRequest, ChatResponse
from ..rag.llm import build_prompt, get_chat_model, parse_json_response, count_message_tokens, count_tokens, tokenize_strategy
from ..rag.context import FALLBACK_ANSWER, build_context, build_history_text, map_citations
from ..rag.retrieve import retrieve
from ..rag.sse import format_sse
from ..storage.conversation import store
from ..utils.sanitize import sanitize_text


def _prepare_prompt(message: str, session_id: str, matches) -> Tuple[str, str, str]:
    context = build_context(matches)
    history_text = build_history_text(store.get(session_id))

    system_text = (
        "You are a helpful assistant for SupportRAG. "
        "Answer questions based only on the provided CONTEXT. "
        "If the context is insufficient, return the fallback answer exactly."
    )
    user_text = (
        f"{history_text}\n\n"
        f"CONTEXT:\n{context}\n\n"
        f"User: {message}\n\n"
        "Rules:\n"
        "- Answer ONLY using CONTEXT\n"
        "- Conversation history is for disambiguation only; factual claims must come from CONTEXT or fallback\n"
        f"- If insufficient, return: \"{FALLBACK_ANSWER}\"\n"
        "- Output MUST be JSON: {{ \"answer\": string, \"citation_ids\": string[] }}\n"
    )

    return system_text, user_text, context


def _finalize_answer(raw_text: str, matches, system_text: str, user_text: str) -> Tuple[str, Any, Dict[str, Any]]:
    parsed = parse_json_response(raw_text)
    if not parsed or "answer" not in parsed:
        answer = FALLBACK_ANSWER
        citation_ids = []
    else:
        answer = parsed.get("answer") or FALLBACK_ANSWER
        citation_ids = parsed.get("citation_ids") or []

    citations = map_citations(citation_ids, matches)

    tokens_used: Dict[str, Any] = {"input": None, "output": None}
    if tokenize_strategy() in ("tokenizer", "provider"):
        tokens_used["input"] = count_message_tokens(system_text, user_text)
        tokens_used["output"] = count_tokens(answer)

    record_chat(tokens_used.get("input"), tokens_used.get("output"))
    return answer, citations, tokens_used


def chat_response(request: ChatRequest) -> ChatResponse:
    message = sanitize_text(request.message)
    session_id = request.sessionId or str(uuid4())

    matches = retrieve(message, request.namespace)
    if not matches:
        store.append(session_id, "user", message)
        store.append(session_id, "assistant", FALLBACK_ANSWER)
        record_chat(0, 0)
        return ChatResponse(sessionId=session_id, answer=FALLBACK_ANSWER, citations=[], tokensUsed={"input": 0, "output": 0})

    system_text, user_text, _ = _prepare_prompt(message, session_id, matches)
    prompt = build_prompt(system_text, user_text)
    model = get_chat_model(streaming=False)
    response = model.invoke(prompt.format_messages())
    raw_text = response.content if hasattr(response, "content") else str(response)

    answer, citations, tokens_used = _finalize_answer(raw_text, matches, system_text, user_text)

    store.append(session_id, "user", message)
    store.append(session_id, "assistant", answer)

    return ChatResponse(sessionId=session_id, answer=answer, citations=citations, tokensUsed=tokens_used)


async def chat_stream_generator(request: ChatRequest) -> AsyncGenerator[str, None]:
    message = sanitize_text(request.message)
    session_id = request.sessionId or str(uuid4())
    matches = retrieve(message, request.namespace)

    yield format_sse("session", {"sessionId": session_id})

    if not matches:
        store.append(session_id, "user", message)
        store.append(session_id, "assistant", FALLBACK_ANSWER)
        yield format_sse("token", {"token": FALLBACK_ANSWER})
        yield format_sse("citations", {"citations": []})
        yield format_sse("tokens", {"input": 0, "output": 0})
        yield format_sse("done", {"ok": True})
        record_chat(0, 0)
        return

    system_text, user_text, _ = _prepare_prompt(message, session_id, matches)
    prompt = build_prompt(system_text, user_text)
    model = get_chat_model(streaming=True)

    full_text = ""
    async for chunk in model.astream(prompt.format_messages()):
        token = chunk.content or ""
        if token:
            full_text += token
            yield format_sse("token", {"token": token})

    answer, citations, tokens_used = _finalize_answer(full_text, matches, system_text, user_text)

    store.append(session_id, "user", message)
    store.append(session_id, "assistant", answer)

    yield format_sse("citations", {"citations": citations})
    yield format_sse("tokens", tokens_used)
    yield format_sse("done", {"ok": True})

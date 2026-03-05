from __future__ import annotations

import json
import re
from functools import lru_cache
from typing import Any, Dict, Optional, Tuple

import tiktoken
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langchain_core.messages import SystemMessage, HumanMessage
from langchain_core.prompts import ChatPromptTemplate

from ..config import settings


@lru_cache(maxsize=1)
def _embeddings_client() -> OpenAIEmbeddings:
    return OpenAIEmbeddings(model=settings.OPENAI_EMBEDDING_MODEL, api_key=settings.OPENAI_API_KEY)


def get_embeddings() -> OpenAIEmbeddings:
    return _embeddings_client()


@lru_cache(maxsize=2)
def _chat_client(streaming: bool):
    return ChatOpenAI(
        model=settings.OPENAI_MODEL,
        api_key=settings.OPENAI_API_KEY,
        temperature=settings.LLM_TEMPERATURE,
        max_tokens=settings.MAX_OUTPUT_TOKENS,
        streaming=streaming,
    )


def get_chat_model(streaming: bool = False):
    return _chat_client(streaming)


@lru_cache(maxsize=1)
def _classifier_client():
    model = settings.CLASSIFIER_MODEL or settings.OPENAI_MODEL
    return ChatOpenAI(
        model=model,
        api_key=settings.OPENAI_API_KEY,
        temperature=settings.CLASSIFIER_TEMPERATURE,
        max_tokens=settings.CLASSIFIER_MAX_TOKENS,
        streaming=False,
    )


def get_classifier_model():
    return _classifier_client()


def build_prompt(system_text: str, user_text: str):
    prompt = ChatPromptTemplate.from_messages([
        ("system", system_text),
        ("human", user_text)
    ])
    return prompt


def parse_json_response(text: str) -> Optional[Dict[str, Any]]:
    if not text:
        return None
    cleaned = text.strip()
    cleaned = re.sub(r"^```(json)?", "", cleaned, flags=re.IGNORECASE).strip()
    cleaned = re.sub(r"```$", "", cleaned).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        # Attempt to extract JSON object
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if match:
            try:
                return json.loads(match.group(0))
            except json.JSONDecodeError:
                return None
    return None


def count_tokens(text: str) -> int:
    try:
        enc = tiktoken.encoding_for_model(settings.OPENAI_MODEL)
    except Exception:
        enc = tiktoken.get_encoding("cl100k_base")
    return len(enc.encode(text))


def count_message_tokens(system_text: str, user_text: str) -> int:
    return count_tokens(system_text) + count_tokens(user_text)


def tokenize_strategy() -> str:
    return settings.TOKEN_COUNTING_STRATEGY.lower().strip()

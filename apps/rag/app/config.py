from __future__ import annotations

from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    ENV: str = "development"
    PORT: int = 8000
    LOG_LEVEL: str = "INFO"

    INTERNAL_TOKEN: str

    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"
    CLASSIFIER_MODEL: str = ""
    CLASSIFIER_TEMPERATURE: float = 0.0
    CLASSIFIER_MAX_TOKENS: int = 128

    PINECONE_API_KEY: str = ""
    PINECONE_INDEX_NAME: str = "supportrag"
    PINECONE_NAMESPACE: str = "default"

    TOP_K: int = 5
    MIN_SCORE: float = 0.75
    CHUNK_SIZE_CHARS: int = 800
    CHUNK_OVERLAP_CHARS: int = 150
    MAX_CONTEXT_CHUNKS: int = 6
    MAX_OUTPUT_TOKENS: int = 512
    LLM_TEMPERATURE: float = 0.2

    CONVERSATION_HISTORY_MAX_MESSAGES: int = 20
    CONVERSATION_HISTORY_TTL_HOURS: int = 24
    CONVERSATION_STORAGE_TYPE: str = "memory"

    TRACK_TOKEN_USAGE: bool = True
    TOKEN_COUNTING_STRATEGY: str = "tokenizer"

    MAX_FILE_SIZE_MB: int = 10
    ALLOWED_UPLOAD_MIME_TYPES: str = "application/pdf,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document"

    MAX_ZIP_FILES: int = 50
    MAX_ZIP_UNCOMPRESSED_MB: int = 50
    MAX_ZIP_COMPRESSION_RATIO: int = 100

    DEDUP_ENABLED: bool = True
    DEDUP_STRATEGY: str = "content_hash"  # content_hash | document_id
    DEDUP_DB_PATH: str = "dedupe.db"
    DEDUP_ON_CONFLICT: str = "skip"  # skip | overwrite

    PINECONE_AUTO_CREATE_INDEX: bool = False
    PINECONE_METRIC: str = "cosine"
    PINECONE_DIMENSION: Optional[int] = None

    @field_validator("ALLOWED_UPLOAD_MIME_TYPES")
    @classmethod
    def split_mime_types(cls, v: str) -> str:
        return v

    @field_validator("PINECONE_DIMENSION", mode="before")
    @classmethod
    def empty_int_to_none(cls, v):
        if v is None:
            return None
        if isinstance(v, str) and v.strip() == "":
            return None
        return v

    def allowed_mime_types(self) -> List[str]:
        return [m.strip() for m in self.ALLOWED_UPLOAD_MIME_TYPES.split(",") if m.strip()]


settings = Settings()

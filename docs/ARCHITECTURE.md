# SupportRAG Architecture

## Scope
This document describes the current architecture of the `SupportRAG` monorepo as reviewed on February 26, 2026.

## Monorepo Layout
- `apps/api`: Node.js/Express gateway API (public + admin + WhatsApp webhook).
- `apps/rag`: Python/FastAPI RAG service (LLM, embeddings, retrieval, ingestion, history).
- `apps/web`: Next.js web UI (chat + admin console).
- `packages/shared`: shared Zod schemas/types used by TypeScript apps.
- `dataset`: sample source content and QA test data.

Build/workspace tooling:
- `pnpm` workspaces
- `turbo` task orchestration (`dev`, `build`, `lint`, `typecheck`)

## High-Level Runtime Topology
1. User interacts with `apps/web` (`/chat` or `/admin`).
2. Web calls `apps/api` over HTTP.
3. API validates/sanitizes/authenticates and proxies to `apps/rag` with `x-internal-token`.
4. RAG service calls OpenAI (classification/chat/embeddings) and Pinecone (vector read/write).
5. API returns normalized JSON/SSE responses to web/clients.

Optional infra:
- Redis for API idempotency cache/locks and stream replay.
- SQLite (inside RAG service) for dedupe and optional conversation persistence.

## API Service (`apps/api`)
Entry and middleware:
- Boot: `src/server.ts` -> `src/app.ts`
- Middleware stack:
  - CORS (`WEB_ORIGIN`)
  - request ID
  - HTTP logging (`pino-http`)
  - raw body parser for WhatsApp webhook signatures
  - JSON parser for normal routes
  - rate limiting on chat endpoints
  - admin auth (`x-admin-key`) for `/v1/admin/*`
  - global error handler

Primary route groups:
- Health:
  - `GET /v1/health` liveness
  - `GET /v1/health/ready` checks RAG readiness by proxy
- Chat:
  - `POST /v1/chat`
  - `POST /v1/chat/stream` (SSE pass-through + extra `classification` event)
  - `POST /v1/chat/classify`
  - history get/delete endpoints
- Admin:
  - document upsert/bulk upsert
  - file upload/zip upload/bulk file upload
  - document delete
  - namespaces/usage/config/index ping
- WhatsApp:
  - provider abstraction (`meta`, `twilio`, `360dialog`)
  - webhook verification/signature handling
  - async message processing with idempotency + RAG call + provider send

Key subsystems:
- `ragClient.ts`: timeout + retry wrapper for outbound RAG calls.
- `idempotency.ts`:
  - key hashing and payload conflict detection
  - Redis-first lock/response/stream cache with in-memory fallback
  - support for both standard JSON and SSE replay
- `chatRouting.ts`:
  - classification-driven namespace routing (`FAQ_NAMESPACE` vs `PRODUCT_NAMESPACE`)

## RAG Service (`apps/rag`)
App composition:
- FastAPI app in `app/main.py`
- exception handlers, request context middleware, startup checks
- routers:
  - `health`
  - `ingest`
  - `admin`
  - `chat`
  - `classify`

Security model:
- Internal-only routes guarded by `x-internal-token` (`verify_internal_token`).

RAG pipeline:
1. Retrieve:
  - embed user query
  - Pinecone query (`TOP_K`, namespace)
  - score filter (`MIN_SCORE`) with fallback to raw top-k
2. Prompt build:
  - context blocks built from retrieved chunks
  - optional conversation history text (for disambiguation)
3. LLM generation:
  - strict JSON answer contract: `{ answer, citation_ids }`
  - fallback answer when context is insufficient or parse fails
4. Citation mapping:
  - citation IDs mapped to metadata-backed citation objects

Chat modes:
- Non-streaming returns final answer/citations/tokens.
- Streaming emits SSE events: `session`, `token`, `citations`, `tokens`, `done`.

Ingestion pipeline:
- Input sources:
  - JSON text ingest
  - single file upload
  - multiple file upload
  - zip upload
- Parsing supports txt/md/pdf/docx.
- Chunking + embedding + vector upsert to Pinecone.
- Optional dedupe using local SQLite (`content_hash` or `document_id` strategy).

Conversation/history:
- In-memory or SQLite-backed store.
- TTL and max-message retention controlled by config.

Usage analytics:
- In-process counters for chat/ingest token and volume metrics.

## Web App (`apps/web`)
Pages:
- `/` minimal landing page.
- `/chat` user chat UI:
  - session persistence in `localStorage`
  - supports non-stream and streaming modes
  - renders citations/tokens/classification
- `/admin` operations console:
  - health/readiness/usage
  - doc/file/zip/bulk ingest
  - namespace/config/index ping
  - history lookup/clear

Admin auth flow:
- admin key stored in browser localStorage and sent as `x-admin-key` to API.

## Data and Contracts
TypeScript shared package:
- `packages/shared/src/schemas.ts` defines common `ChatRequest/ChatResponse/Citation`.

Cross-service auth and headers:
- API -> RAG: `x-internal-token` and optional `x-request-id`.
- Web/Admin -> API: `x-admin-key` for admin endpoints.
- Optional idempotency: `x-idempotency-key`.

## Configuration Surface
Node/API:
- connectivity, auth keys, timeouts/retries, rate limits
- idempotency settings and Redis URL
- routing namespaces and WhatsApp provider credentials

Python/RAG:
- OpenAI, Pinecone, retrieval/chunking params
- history retention/storage mode
- dedupe and file-upload safeguards

## Deployment Model
Local/dev:
- `pnpm dev` for web+api
- separate `uvicorn` for rag
- optional Docker Compose includes `web`, `api`, `rag`, `redis`

Current operational characteristics:
- synchronous request path across API -> RAG
- no message queue/event bus
- no persistent metrics/trace backend by default
- partial durability via Redis/SQLite depending on config

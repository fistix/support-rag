# SupportRAG

SupportRAG uses LangChain + Pinecone to answer questions from company knowledge bases with citations.

## Prerequisites
- Node.js 20+
- pnpm
- Python 3.11+
- Redis (optional but recommended for idempotency + stream replay)

## Setup
1) Copy env examples:
   - `cp .env.example .env` (optional)
   - `cp apps/api/.env.example apps/api/.env`
   - `cp apps/rag/.env.example apps/rag/.env`
   - `cp apps/web/.env.example apps/web/.env`

2) Install dependencies:
   - `pnpm install`

3) Run RAG service:
   - `cd apps/rag && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000`

4) Run API + Web:
   - `pnpm dev`

## Docker Compose
- Use `docker compose up --build`
- In compose, API uses `RAG_SERVICE_BASE_URL=http://rag:8000`
- Redis is used for idempotency and streaming replay: `REDIS_URL=redis://redis:6379`
- If Redis is not used, idempotency falls back to in-memory and streaming replay is best-effort for the current process only

## Pinecone index setup
- Create an index in Pinecone named `supportrag` (or set `PINECONE_INDEX_NAME`)
- Or enable auto-create: set `PINECONE_AUTO_CREATE_INDEX=true` and provide `PINECONE_DIMENSION`

## Conversation history
- Stored per sessionId
- TTL controlled by `CONVERSATION_HISTORY_TTL_HOURS`
- Storage type: `memory` (default) or `sqlite`

## File upload
- Supported formats: PDF, TXT, MD, DOCX
- Max size: `MAX_FILE_SIZE_MB`
- Allowed MIME types: `ALLOWED_UPLOAD_MIME_TYPES`
- Zip upload supported for bulk ingest (`/v1/admin/documents/upload-zip`)
- Zip safeguards: `MAX_ZIP_FILES`, `MAX_ZIP_UNCOMPRESSED_MB`, `MAX_ZIP_COMPRESSION_RATIO`

## Admin panel
- Visit http://localhost:3000/admin
- Enter `x-admin-key` to enable admin actions
- Supports: document upsert, bulk upsert, file upload, bulk upload, document delete, namespaces, usage analytics, index ping, config view, history lookup/clear

## Token tracking
- Controlled by `TRACK_TOKEN_USAGE` and `TOKEN_COUNTING_STRATEGY`
- Strategy `tokenizer` uses tiktoken; `provider` attempts provider usage if available

## cURL examples

Health (liveness):
```bash
curl -s http://localhost:4000/v1/health | jq
```

Health (readiness):
```bash
curl -s http://localhost:4000/v1/health/ready | jq
```

Admin upsert:
```bash
curl -s -X POST http://localhost:4000/v1/admin/documents/upsert \
  -H "content-type: application/json" \
  -H "x-admin-key: changeme-admin-key" \
  -d '{
    "documentId":"doc-1",
    "title":"Refund Policy",
    "text":"We offer refunds within 14 days of purchase if the item is unused...",
    "metadata":{"source":"manual"}
  }' | jq
```

Admin upload:
```bash
curl -s -X POST http://localhost:4000/v1/admin/documents/upload \
  -H "x-admin-key: changeme-admin-key" \
  -F "file=@document.pdf" \
  -F "documentId=doc-1" \
  -F "title=Document Title" | jq
```

Chat:
```bash
curl -s -X POST http://localhost:4000/v1/chat \
  -H "content-type: application/json" \
  -d '{"message":"What is your refund policy?"}' | jq
```

Chat with session (conversation history):
```bash
SESSION_ID=$(curl -s -X POST http://localhost:4000/v1/chat \
  -H "content-type: application/json" \
  -d '{"message":"What is your refund policy?"}' | jq -r '.sessionId')

curl -s -X POST http://localhost:4000/v1/chat \
  -H "content-type: application/json" \
  -d "{\"sessionId\":\"$SESSION_ID\",\"message\":\"What about international orders?\"}" | jq
```

Streaming chat:
```bash
curl -N -X POST http://localhost:4000/v1/chat/stream \
  -H "content-type: application/json" \
  -d '{"message":"What is your refund policy?"}'
```

Chat with idempotency key:
```bash
curl -s -X POST http://localhost:4000/v1/chat \
  -H "content-type: application/json" \
  -H "x-idempotency-key: demo-123" \
  -d '{"message":"What is your refund policy?"}' | jq
```

Get conversation history:
```bash
curl -s http://localhost:4000/v1/chat/history/$SESSION_ID | jq
```

Clear conversation history:
```bash
curl -s -X DELETE http://localhost:4000/v1/chat/history/$SESSION_ID | jq
```

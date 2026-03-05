# SupportRAG RAG Service

FastAPI service implementing the RAG pipeline (chunking, embeddings, retrieval, citations, streaming SSE).

## Run locally
```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

OpenAPI docs are available at `/docs`.

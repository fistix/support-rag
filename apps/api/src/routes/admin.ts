import { Request, Router } from "express";
import { z } from "zod";
import { Readable } from "node:stream";
import { env } from "../config/env.js";
import { sanitizeText } from "../middleware/sanitize.js";
import { ragPostJson, ragGet } from "../services/ragClient.js";
import { AppError } from "../middleware/errorHandler.js";
import type { JsonValue } from "../types/json.js";

const router = Router();

const upsertSchema = z.object({
  documentId: z.string().min(1),
  title: z.string().min(1),
  text: z.string().min(1),
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
  namespace: z.string().optional()
});

const bulkUpsertSchema = z.object({
  documents: z.array(upsertSchema),
  namespace: z.string().optional()
});

async function parseJson(res: Response): Promise<JsonValue> {
  const text = await res.text();
  try {
    return text ? (JSON.parse(text) as JsonValue) : null;
  } catch {
    return text;
  }
}

function buildForwardHeaders(
  headersIn: Record<string, string | string[] | undefined>,
  requestId: string | undefined
) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(headersIn)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const entry of value) headers.append(key, entry);
      continue;
    }
    headers.set(key, value);
  }
  headers.set("x-internal-token", env.RAG_INTERNAL_TOKEN);
  if (requestId) headers.set("x-request-id", requestId);
  return headers;
}

async function proxyMultipart(req: Request, path: string, requestId: string | undefined) {
  const headers = buildForwardHeaders(req.headers, requestId);
  const response = await fetch(`${env.RAG_SERVICE_BASE_URL}${path}`, {
    method: "POST",
    headers,
    body: Readable.toWeb(req) as globalThis.ReadableStream,
    duplex: "half"
  });
  return response;
}

router.post("/documents/upsert", async (req, res, next) => {
  try {
    const parsed = upsertSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError("Invalid request body", 400, "BAD_REQUEST");
    }
    const body: JsonValue = {
      documentId: sanitizeText(parsed.data.documentId, 200),
      title: sanitizeText(parsed.data.title, 500),
      text: sanitizeText(parsed.data.text, env.MAX_MESSAGE_LENGTH * 10),
      metadata: parsed.data.metadata || null,
      ...(parsed.data.namespace ? { namespace: sanitizeText(parsed.data.namespace, 200) } : {})
    };
    const ragRes = await ragPostJson("/v1/rag/ingest", body, req.id, true);
    res.status(ragRes.status).json(await parseJson(ragRes));
  } catch (err) {
    next(err);
  }
});

router.post("/documents/bulk-upsert", async (req, res, next) => {
  try {
    const parsed = bulkUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError("Invalid request body", 400, "BAD_REQUEST");
    }
    const documents = parsed.data.documents.map((doc) => ({
      documentId: sanitizeText(doc.documentId, 200),
      title: sanitizeText(doc.title, 500),
      text: sanitizeText(doc.text, env.MAX_MESSAGE_LENGTH * 10),
      ...(doc.metadata ? { metadata: doc.metadata } : {}),
      ...(doc.namespace ? { namespace: sanitizeText(doc.namespace, 200) } : {})
    }));
    const body: JsonValue = {
      documents,
      ...(parsed.data.namespace ? { namespace: sanitizeText(parsed.data.namespace, 200) } : {})
    };
    const ragRes = await ragPostJson("/v1/rag/ingest/bulk", body, req.id, true);
    res.status(ragRes.status).json(await parseJson(ragRes));
  } catch (err) {
    next(err);
  }
});

router.post("/documents/upload", async (req, res, next) => {
  try {
    const contentLength = req.header("content-length");
    if (contentLength) {
      const maxBytes = env.MAX_FILE_SIZE_MB * 1024 * 1024;
      if (Number(contentLength) > maxBytes) {
        throw new AppError("File too large", 413, "PAYLOAD_TOO_LARGE");
      }
    }

    const ragRes = await proxyMultipart(req, "/v1/rag/ingest/file", req.id ? String(req.id) : undefined);
    res.status(ragRes.status).json(await parseJson(ragRes));
  } catch (err) {
    next(err);
  }
});

router.post("/documents/upload-zip", async (req, res, next) => {
  try {
    const contentLength = req.header("content-length");
    if (contentLength) {
      const maxBytes = env.MAX_FILE_SIZE_MB * 1024 * 1024;
      if (Number(contentLength) > maxBytes) {
        throw new AppError("File too large", 413, "PAYLOAD_TOO_LARGE");
      }
    }

    const ragRes = await proxyMultipart(req, "/v1/rag/ingest/zip", req.id ? String(req.id) : undefined);
    res.status(ragRes.status).json(await parseJson(ragRes));
  } catch (err) {
    next(err);
  }
});

router.post("/documents/bulk-upload", async (req, res, next) => {
  try {
    const ragRes = await proxyMultipart(req, "/v1/rag/ingest/files", req.id ? String(req.id) : undefined);
    res.status(ragRes.status).json(await parseJson(ragRes));
  } catch (err) {
    next(err);
  }
});

router.delete("/documents/:documentId", async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const namespace = req.query.namespace ? `?namespace=${encodeURIComponent(String(req.query.namespace))}` : "";
    const ragRes = await fetch(`${env.RAG_SERVICE_BASE_URL}/v1/rag/documents/${documentId}${namespace}`, {
      method: "DELETE",
      headers: {
        "x-internal-token": env.RAG_INTERNAL_TOKEN,
        ...(req.id !== undefined ? { "x-request-id": String(req.id) } : {})
      }
    });
    res.status(ragRes.status).json(await parseJson(ragRes));
  } catch (err) {
    next(err);
  }
});

router.post("/index/ping", async (req, res) => {
  const ragRes = await ragGet("/v1/rag/ping", req.id);
  res.status(ragRes.status).json(await parseJson(ragRes));
});

router.get("/namespaces", async (req, res) => {
  const ragRes = await ragGet("/v1/rag/namespaces", req.id);
  res.status(ragRes.status).json(await parseJson(ragRes));
});

router.get("/usage", async (req, res) => {
  const ragRes = await ragGet("/v1/rag/usage", req.id);
  res.status(ragRes.status).json(await parseJson(ragRes));
});

router.get("/config", (_req, res) => {
  res.json({
    ragBaseUrl: env.RAG_SERVICE_BASE_URL,
    rateLimitRpm: env.RATE_LIMIT_RPM,
    maxMessageLength: env.MAX_MESSAGE_LENGTH,
    maxFileSizeMb: env.MAX_FILE_SIZE_MB
  });
});

export default router;

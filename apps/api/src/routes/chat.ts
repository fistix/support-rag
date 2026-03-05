import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { sanitizeMessage, sanitizeText, validateIdempotencyKey } from "../middleware/sanitize.js";
import { ragPostJson, ragStream, ragGet } from "../services/ragClient.js";
import { classifyMessage } from "../services/classifier.js";
import { classifyAndResolveNamespace } from "../services/chatRouting.js";
import {
  appendStreamFrame,
  ensurePayloadHash,
  getCachedResponse,
  getCachedStreamFrames,
  hashPayload,
  markStreamMeta,
  acquireLock,
  releaseLock,
  storeResponse,
  waitForResponse
} from "../services/idempotency.js";
import { AppError } from "../middleware/errorHandler.js";
import { logger } from "../middleware/logger.js";
import type { JsonValue } from "../types/json.js";
import { isJsonObject } from "../types/json.js";

const router = Router();

// Schema that handles null values from frontend (null -> undefined)
const chatSchema = z.object({
  sessionId: z.string().nullable().optional().transform((val) => val ?? undefined),
  message: z.string().min(1, "Message must not be empty"),
  namespace: z.string().nullable().optional().transform((val) => val ?? undefined)
});
const classifySchema = z.object({
  message: z.string().min(1, "Message must not be empty")
});

function sseEvent(event: string, data: string) {
  return `event: ${event}\ndata: ${data}\n\n`;
}

function parseJsonText(text: string): JsonValue {
  try {
    return text ? (JSON.parse(text) as JsonValue) : null;
  } catch {
    return text;
  }
}

function isIdempotencyConflictError(err: object): boolean {
  return "code" in err && err.code === "IDEMPOTENCY_CONFLICT";
}

function parseSseFrames(chunk: string, buffer: { current: string }) {
  buffer.current += chunk;
  const frames: { event: string; data: string }[] = [];
  let idx: number;
  while ((idx = buffer.current.indexOf("\n\n")) !== -1) {
    const raw = buffer.current.slice(0, idx);
    buffer.current = buffer.current.slice(idx + 2);
    if (!raw.trim()) continue;
    let event = "message";
    let data = "";
    for (const line of raw.split("\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("event:")) event = line.slice(6).trim();
      if (line.startsWith("data:")) {
        const value = line.slice(5).trim();
        data = data ? `${data}\n${value}` : value;
      }
    }
    frames.push({ event, data });
  }
  return frames;
}

router.post("/v1/chat", async (req, res, next) => {
  try {
    logger.info({ requestId: req.id, body: req.body }, "CHAT REQUEST received");
    
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      logger.warn(
        { requestId: req.id, body: req.body, errors: parsed.error.errors },
        "CHAT REQUEST validation failed"
      );
      throw new AppError(
        `Invalid request body: ${parsed.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ")}`,
        400,
        "BAD_REQUEST"
      );
    }

    const sanitizedMessage = sanitizeMessage(parsed.data.message);
    const explicitNamespace = parsed.data.namespace ? sanitizeText(parsed.data.namespace, 200) : undefined;
    const { namespace, classification } = await classifyAndResolveNamespace(
      sanitizedMessage,
      req.id,
      "web",
      explicitNamespace
    );

    const body: JsonValue = {
      ...(parsed.data.sessionId ? { sessionId: parsed.data.sessionId } : {}),
      message: sanitizedMessage,
      namespace
    };

    const idempotencyKey = req.header(env.IDEMPOTENCY_HEADER.toLowerCase());
    const hasKey = idempotencyKey && validateIdempotencyKey(idempotencyKey);
    if (idempotencyKey && !hasKey) {
      throw new AppError("Invalid idempotency key", 400, "BAD_REQUEST");
    }

    let payloadHash = "";
    if (hasKey) {
      payloadHash = hashPayload(body);
      await ensurePayloadHash(idempotencyKey!, payloadHash);
      const cached = await getCachedResponse(idempotencyKey!, payloadHash).catch((err) => {
        if (err && typeof err === "object" && isIdempotencyConflictError(err)) {
          throw new AppError("Idempotency key conflict", 409, "IDEMPOTENCY_CONFLICT");
        }
        throw err;
      });
      if (cached) {
        return res.status(cached.status).json(cached.body);
      }

      const lockAcquired = await acquireLock(idempotencyKey!);
      if (!lockAcquired) {
        const waited = await waitForResponse(idempotencyKey!, payloadHash);
        if (waited) return res.status(waited.status).json(waited.body);
        throw new AppError("Idempotency request in progress", 409, "IDEMPOTENCY_IN_PROGRESS");
      }
    }

    const shouldRetry = Boolean(hasKey && env.ENABLE_CHAT_RETRIES);
    const ragRes = await ragPostJson("/v1/rag/chat", body, req.id, shouldRetry);
    const text = await ragRes.text();
    const json = parseJsonText(text);

    if (hasKey) {
      await storeResponse(idempotencyKey!, payloadHash, json, ragRes.status);
      await releaseLock(idempotencyKey!);
    }

    if (isJsonObject(json)) {
      res.status(ragRes.status).json({ ...json, classification });
      return;
    }
    res.status(ragRes.status).json({ result: json, classification });
  } catch (err) {
    next(err);
  }
});

router.post("/v1/chat/classify", async (req, res, next) => {
  try {
    const parsed = classifySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError("Invalid request body", 400, "BAD_REQUEST");
    }
    const data = await classifyMessage(sanitizeMessage(parsed.data.message), req.id);
    res.status(200).json(data || { label: "other", confidence: 0 });
  } catch (err) {
    next(err);
  }
});

router.post("/v1/chat/stream", async (req, res) => {
  logger.info({ requestId: req.id, body: req.body }, "CHAT STREAM REQUEST received");
  
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    logger.warn(
      { requestId: req.id, body: req.body, errors: parsed.error.errors },
      "CHAT STREAM REQUEST validation failed"
    );
    res.status(400).json({
      error: {
        code: "BAD_REQUEST",
        message: `Invalid request body: ${parsed.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ")}`,
        requestId: req.id || "unknown"
      }
    });
    return;
  }

  const sanitizedMessage = sanitizeMessage(parsed.data.message);
  const explicitNamespace = parsed.data.namespace ? sanitizeText(parsed.data.namespace, 200) : undefined;
  const resolved = await classifyAndResolveNamespace(
    sanitizedMessage,
    req.id,
    "web",
    explicitNamespace
  );
  const body: JsonValue = {
    ...(parsed.data.sessionId ? { sessionId: parsed.data.sessionId } : {}),
    message: sanitizedMessage,
    namespace: resolved.namespace
  };

  const idempotencyKey = req.header(env.IDEMPOTENCY_HEADER.toLowerCase());
  const hasKey = idempotencyKey && validateIdempotencyKey(idempotencyKey);
  if (idempotencyKey && !hasKey) {
    res.status(400).json({
      error: {
        code: "BAD_REQUEST",
        message: "Invalid idempotency key",
        requestId: req.id || "unknown"
      }
    });
    return;
  }

  let payloadHash = "";
  if (hasKey) {
    payloadHash = hashPayload(body);
    try {
      await ensurePayloadHash(idempotencyKey!, payloadHash);
      const cached = await getCachedStreamFrames(idempotencyKey!, payloadHash);
      if (cached && cached.length > 0) {
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        for (const frame of cached) {
          res.write(sseEvent(frame.event, frame.data));
        }
        res.end();
        return;
      }

      const lockAcquired = await acquireLock(idempotencyKey!);
      if (!lockAcquired) {
        res.setHeader("Content-Type", "text/event-stream");
        res.write(sseEvent("error", JSON.stringify({ code: "IDEMPOTENCY_IN_PROGRESS", message: "Request in progress" })));
        res.end();
        return;
      }
      await markStreamMeta(idempotencyKey!, payloadHash);
    } catch (err) {
      if (err && typeof err === "object" && isIdempotencyConflictError(err)) {
        res.setHeader("Content-Type", "text/event-stream");
        res.write(sseEvent("error", JSON.stringify({ code: "IDEMPOTENCY_CONFLICT", message: "Idempotency key conflict" })));
        res.end();
        return;
      }
      res.setHeader("Content-Type", "text/event-stream");
      res.write(sseEvent("error", JSON.stringify({ code: "IDEMPOTENCY_ERROR", message: "Idempotency failure" })));
      res.end();
      return;
    }
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const controller = new AbortController();
  req.on("close", () => controller.abort());

  try {
    const ragRes = await ragStream("/v1/rag/chat/stream", body, req.id, controller.signal);
    if (!ragRes.ok || !ragRes.body) {
      const errText = await ragRes.text();
      res.write(sseEvent("error", JSON.stringify({ code: "RAG_ERROR", message: errText || "RAG service error" })));
      res.end();
      if (hasKey) await releaseLock(idempotencyKey!);
      return;
    }

    const reader = ragRes.body.getReader();
    const buffer = { current: "" };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = new TextDecoder().decode(value);
      res.write(chunk);
      if (hasKey) {
        const frames = parseSseFrames(chunk, buffer);
        for (const frame of frames) {
          await appendStreamFrame(idempotencyKey!, frame);
        }
      }
    }

    res.write(sseEvent("classification", JSON.stringify(resolved.classification)));
    if (hasKey) {
      await appendStreamFrame(idempotencyKey!, {
        event: "classification",
        data: JSON.stringify(resolved.classification)
      });
      await releaseLock(idempotencyKey!);
    }
    res.end();
  } catch (err) {
    res.write(sseEvent("error", JSON.stringify({ code: "STREAM_ERROR", message: "Stream failed" })));
    res.end();
    if (hasKey) await releaseLock(idempotencyKey!);
  }
});

router.get("/v1/chat/history/:sessionId", async (req, res) => {
  const sessionId = req.params.sessionId;
  const ragRes = await ragGet(`/v1/rag/history/${sessionId}`, req.id);
  const text = await ragRes.text();
  const json = parseJsonText(text);
  res.status(ragRes.status).json(json);
});

router.delete("/v1/chat/history/:sessionId", async (req, res) => {
  const sessionId = req.params.sessionId;
  const deleteRes = await fetch(`${env.RAG_SERVICE_BASE_URL}/v1/rag/history/${sessionId}`, {
    method: "DELETE",
    headers: {
      "x-internal-token": env.RAG_INTERNAL_TOKEN,
      ...(req.id !== undefined ? { "x-request-id": String(req.id) } : {})
    }
  });
  const text = await deleteRes.text();
  const json = parseJsonText(text);
  return res.status(deleteRes.status).json(json);
});

export default router;

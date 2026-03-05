import express, { Router, Request, Response, RequestHandler } from "express";
import { env } from "../config/env.js";
import { sanitizeMessage } from "../middleware/sanitize.js";
import { ragPostJson } from "../services/ragClient.js";
import { classifyAndResolveNamespace } from "../services/chatRouting.js";
import {
  acquireLock,
  ensurePayloadHash,
  getCachedResponse,
  hashPayload,
  releaseLock,
  storeResponse,
  waitForResponse
} from "../services/idempotency.js";
import { getWhatsAppProvider } from "../services/whatsapp/index.js";
import { logger } from "../middleware/logger.js";
import { HeaderBag, IncomingMessage, QueryBag, WhatsAppProvider } from "../services/whatsapp/types.js";
import type { JsonObject, JsonValue } from "../types/json.js";
import type { ReqId } from "pino-http";

export const whatsappRawParser = express.raw({ type: "*/*", limit: "2mb" });

const router = Router();

type RequestWithId = Request & { id?: ReqId };

function preview(text: string, max = 160): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}…`;
}

function getRawBody(req: Request): string {
  const body = req.body;
  if (!body) return "";
  if (Buffer.isBuffer(body)) return body.toString("utf8");
  if (typeof body === "string") return body;
  if (typeof body === "object") {
    try {
      return JSON.stringify(body);
    } catch {
      return "";
    }
  }
  try {
    return JSON.stringify(body);
  } catch {
    return "";
  }
}

type WhatsAppCachedReply = {
  answer: string;
  namespace?: string;
  classification?: { label?: string; confidence?: number };
};

function normalizeForCache(text: string) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function buildCacheKey(prefix: string, value: JsonValue) {
  return `wa:${prefix}:${hashPayload(value)}`;
}

function extractCachedReply(payload: JsonValue): WhatsAppCachedReply | null {
  if (!payload || typeof payload !== "object") return null;
  if (Array.isArray(payload)) return null;
  const record = payload as JsonObject;
  if (typeof record.answer !== "string") return null;
  return {
    answer: record.answer,
    namespace: typeof record.namespace === "string" ? record.namespace : undefined,
    classification:
      record.classification && typeof record.classification === "object"
        ? (record.classification as { label?: string; confidence?: number })
        : undefined
  };
}

router.get("/", ((req: RequestWithId, res: Response) => {
  const provider = getWhatsAppProvider();
  if (!provider.verifyWebhook) {
    return res.status(200).send("ok");
  }
  const result = provider.verifyWebhook(req.query as QueryBag);
  return res.status(result.status).send(result.body);
}) as RequestHandler);

async function handleIncomingMessage(
  message: IncomingMessage,
  provider: WhatsAppProvider,
  requestId?: ReqId
) {
  const sanitizedText = sanitizeMessage(message.text || "");
  const normalizedText = normalizeForCache(sanitizedText);
  const payloadHash = hashPayload({
    provider: provider.name,
    from: message.from,
    text: normalizedText
  });
  const textKey = normalizedText
    ? buildCacheKey("text", { provider: provider.name, from: message.from, text: normalizedText })
    : undefined;
  const messageKey = message.messageId
    ? buildCacheKey("msg", { provider: provider.name, id: message.messageId })
    : undefined;
  const cacheKeys = [messageKey, textKey].filter(Boolean) as string[];
  const lockKey = textKey ?? messageKey;
  let lockAcquired = false;

  try {
    for (const key of cacheKeys) {
      const cached = await getCachedResponse(key, payloadHash).catch(() => null);
      const cachedReply = cached ? extractCachedReply(cached.body) : null;
      if (cachedReply) {
        logger.info(
          {
            requestId,
            to: message.from,
            cacheKey: key.includes(":text:") ? "text" : "message"
          },
          "WhatsApp idempotency cache hit"
        );
        await getWhatsAppProvider().sendText(message.from, cachedReply.answer);
        return;
      }
    }

    if (lockKey) {
      await ensurePayloadHash(lockKey, payloadHash);
      lockAcquired = await acquireLock(lockKey);
      if (!lockAcquired) {
        const waited = await waitForResponse(lockKey, payloadHash, 3000).catch(() => null);
        const cachedReply = waited ? extractCachedReply(waited.body) : null;
        if (cachedReply) {
          logger.info(
            {
              requestId,
              to: message.from,
              cacheKey: lockKey.includes(":text:") ? "text" : "message"
            },
            "WhatsApp idempotency cached reply"
          );
          await getWhatsAppProvider().sendText(message.from, cachedReply.answer);
        }
        return;
      }
    }

    for (const key of cacheKeys) {
      if (key !== lockKey) await ensurePayloadHash(key, payloadHash);
    }

    const { namespace, classification } = await classifyAndResolveNamespace(
      sanitizedText,
      requestId,
      "whatsapp"
    );
    let answer = env.WHATSAPP_FALLBACK_MESSAGE;
    const ragRes = await ragPostJson("/v1/rag/chat", { message: sanitizedText, namespace }, requestId);
    const ragText = await ragRes.text();
    try {
      const parsed = ragText ? JSON.parse(ragText) : null;
      answer = parsed?.answer || env.WHATSAPP_FALLBACK_MESSAGE;
    } catch {
      answer = env.WHATSAPP_FALLBACK_MESSAGE;
    }
    logger.info(
      {
        requestId,
        to: message.from,
        namespace,
        answer: preview(answer, 220)
      },
      "WhatsApp RAG reply"
    );
    const cacheBody = { answer, namespace, classification } satisfies WhatsAppCachedReply;
    for (const key of cacheKeys) {
      await storeResponse(key, payloadHash, cacheBody, ragRes.status).catch(() => undefined);
    }
    await getWhatsAppProvider().sendText(message.from, answer);
  } catch (err) {
    logger.error({ err, requestId }, "WhatsApp processing failed");
  } finally {
    if (lockKey && lockAcquired) {
      await releaseLock(lockKey).catch(() => undefined);
    }
  }
}

router.post("/", (async (req: RequestWithId, res: Response) => {
  const provider = getWhatsAppProvider();
  const rawBody = getRawBody(req);
  const requestId = req.id;

  if (provider.validateSignature && !provider.validateSignature(rawBody, req.headers as HeaderBag)) {
    logger.warn({ requestId }, "WhatsApp signature validation failed");
    return res.status(401).json({ ok: false });
  }

  const messages = provider.parseIncoming(rawBody, req.headers as HeaderBag);
  logger.info(
    {
      requestId,
      provider: provider.name,
      received: messages.length
    },
    "WhatsApp webhook received"
  );
  for (const msg of messages) {
    logger.info(
      {
        requestId,
        provider: provider.name,
        from: msg.from,
        messageId: msg.messageId,
        text: preview(msg.text)
      },
      "WhatsApp message parsed"
    );
  }
  if (!messages.length) {
    return res.status(200).json({ ok: true, received: 0 });
  }

  // Respond quickly to avoid provider timeouts; process async.
  res.status(200).json({ ok: true, received: messages.length });
  setImmediate(() => {
    for (const msg of messages) {
      void handleIncomingMessage(msg, provider, requestId);
    }
  });
}) as RequestHandler);

export default router;

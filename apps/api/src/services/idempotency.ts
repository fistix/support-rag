import { createHash } from "crypto";
import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../middleware/logger.js";
import type { JsonObject, JsonValue } from "../types/json.js";

export type CachedResponse = {
  payloadHash: string;
  body: JsonValue;
  status: number;
  type: "response" | "stream";
};

export type StreamFrame = { event: string; data: string };

const inMemoryStore = new Map<
  string,
  {
    payloadHash: string;
    response?: CachedResponse;
    stream?: StreamFrame[];
    inFlight: boolean;
    expiresAt: number;
  }
>();

class IdempotencyConflictError extends Error {
  code: "IDEMPOTENCY_CONFLICT";
  constructor() {
    super("IDEMPOTENCY_CONFLICT");
    this.code = "IDEMPOTENCY_CONFLICT";
  }
}

function throwConflict(): never {
  throw new IdempotencyConflictError();
}

function isObject(value: JsonValue): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJsonValue(raw: string): JsonValue | null {
  try {
    return JSON.parse(raw) as JsonValue;
  } catch {
    return null;
  }
}

function parseCachedResponse(raw: string): CachedResponse | null {
  const parsed = parseJsonValue(raw);
  if (!parsed || !isObject(parsed)) return null;
  const payloadHash = parsed.payloadHash;
  const body = parsed.body;
  const status = parsed.status;
  const type = parsed.type;
  if (typeof payloadHash !== "string") return null;
  if (typeof status !== "number") return null;
  if (type !== "response" && type !== "stream") return null;
  if (body === undefined) return null;
  return {
    payloadHash,
    body,
    status,
    type
  };
}

const redis = env.REDIS_URL
  ? new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false
    })
  : null;
let redisHealthy = !!redis;
if (redis) {
  redis.on("ready", () => {
    redisHealthy = true;
    logger.info("Redis connected for idempotency");
  });
  redis.on("error", (err: Error) => {
    redisHealthy = false;
    // Avoid crashing the process; fall back to in-memory cache.
    logger.warn({ err }, "Redis error, falling back to in-memory idempotency");
  });

  // Attempt eager connect to surface readiness in logs.
  redis.connect().catch((err: Error) => {
    redisHealthy = false;
    logger.warn({ err }, "Redis connection failed on startup, using in-memory idempotency");
  });
}

async function withRedis<T>(fn: (client: Redis) => Promise<T>): Promise<T | null> {
  if (!redis || !redisHealthy) return null;
  try {
    return await fn(redis);
  } catch (err) {
    redisHealthy = false;
    logger.warn({ err }, "Redis op failed, falling back to in-memory idempotency");
    return null;
  }
}

const lockKey = (key: string) => `idemp:${key}:lock`;
const responseKey = (key: string) => `idemp:${key}:response`;
const streamKey = (key: string) => `idemp:${key}:stream`;

function pruneMemory() {
  const now = Date.now();
  for (const [key, value] of inMemoryStore.entries()) {
    if (value.expiresAt <= now) {
      inMemoryStore.delete(key);
    }
  }
  if (inMemoryStore.size > env.IDEMPOTENCY_MAX_ENTRIES) {
    const excess = inMemoryStore.size - env.IDEMPOTENCY_MAX_ENTRIES;
    const keys = Array.from(inMemoryStore.keys()).slice(0, excess);
    for (const key of keys) inMemoryStore.delete(key);
  }
}

export function stableStringify(value: JsonValue): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => stableStringify(v)).join(",")}]`;
  const obj = value;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

export function hashPayload(value: JsonValue) {
  const stable = stableStringify(value);
  return createHash("sha256").update(stable).digest("hex");
}

export async function getCachedResponse(key: string, payloadHash: string): Promise<CachedResponse | null> {
  const raw = await withRedis((client) => client.get(responseKey(key)));
  if (raw) {
    const parsed = parseCachedResponse(raw);
    if (!parsed) return null;
    if (parsed.payloadHash !== payloadHash) throwConflict();
    if (parsed.type === "response") {
      if (parsed.body === null && parsed.status === 202) return null;
      return parsed;
    }
    return null;
  }

  pruneMemory();
  const entry = inMemoryStore.get(key);
  if (!entry) return null;
  if (entry.payloadHash !== payloadHash) throwConflict();
  return entry.response || null;
}

export async function getCachedStreamFrames(key: string, payloadHash: string): Promise<StreamFrame[] | null> {
  const rawResp = await withRedis((client) => client.get(responseKey(key)));
  if (rawResp) {
    const meta = parseCachedResponse(rawResp);
    if (!meta) return null;
    if (meta.payloadHash !== payloadHash) throwConflict();
    if (meta.type !== "stream") return null;
    const frames = await withRedis((client) => client.lrange(streamKey(key), 0, -1));
    if (frames && frames.length > 0) {
      const parsedFrames = frames
        .map((frameRaw) => parseJsonValue(frameRaw))
        .filter((frame): frame is JsonObject => !!frame && isObject(frame))
        .map((frame) => ({ event: String(frame.event ?? ""), data: String(frame.data ?? "") }))
        .filter((frame) => frame.event !== "");
      return parsedFrames.length ? parsedFrames : null;
    }
  }

  pruneMemory();
  const entry = inMemoryStore.get(key);
  if (!entry) return null;
  if (entry.payloadHash !== payloadHash) throwConflict();
  return entry.stream || null;
}

export async function acquireLock(key: string) {
  const result = await withRedis((client) =>
    client.set(lockKey(key), "1", "EX", env.IDEMPOTENCY_TTL_SECONDS, "NX")
  );
  if (result) return result === "OK";
  pruneMemory();
  const entry = inMemoryStore.get(key);
  if (entry?.inFlight) return false;
  inMemoryStore.set(key, {
    payloadHash: entry?.payloadHash || "",
    response: entry?.response,
    stream: entry?.stream,
    inFlight: true,
    expiresAt: Date.now() + env.IDEMPOTENCY_TTL_SECONDS * 1000
  });
  return true;
}

export async function ensurePayloadHash(key: string, payloadHash: string) {
  const raw = await withRedis((client) => client.get(responseKey(key)));
  if (raw) {
    const parsed = parseCachedResponse(raw);
    if (!parsed) return;
    if (parsed.payloadHash !== payloadHash) throwConflict();
    return;
  }
  const pending: CachedResponse = { payloadHash, body: null, status: 202, type: "response" };
  const setOk = await withRedis((client) =>
    client.set(
      responseKey(key),
      JSON.stringify(pending),
      "EX",
      env.IDEMPOTENCY_TTL_SECONDS,
      "NX"
    )
  );
  if (setOk !== null) return;
  pruneMemory();
  const entry = inMemoryStore.get(key);
  if (!entry) {
    inMemoryStore.set(key, {
      payloadHash,
      response: undefined,
      stream: undefined,
      inFlight: false,
      expiresAt: Date.now() + env.IDEMPOTENCY_TTL_SECONDS * 1000
    });
    return;
  }
  if (entry.payloadHash && entry.payloadHash !== payloadHash) {
    throwConflict();
  }
  entry.payloadHash = payloadHash;
  inMemoryStore.set(key, entry);
}

export async function releaseLock(key: string) {
  const deleted = await withRedis((client) => client.del(lockKey(key)));
  if (deleted !== null) return;
  const entry = inMemoryStore.get(key);
  if (entry) {
    entry.inFlight = false;
    inMemoryStore.set(key, entry);
  }
}

export async function markStreamMeta(key: string, payloadHash: string) {
  const payload = JSON.stringify({ payloadHash, type: "stream" });
  const setOk = await withRedis((client) =>
    client.set(responseKey(key), payload, "EX", env.IDEMPOTENCY_TTL_SECONDS)
  );
  if (setOk !== null) return;
  const entry = inMemoryStore.get(key);
  inMemoryStore.set(key, {
    payloadHash,
    response: { payloadHash, type: "stream", body: null, status: 200 },
    stream: entry?.stream || [],
    inFlight: true,
    expiresAt: Date.now() + env.IDEMPOTENCY_TTL_SECONDS * 1000
  });
}

export async function storeResponse(key: string, payloadHash: string, body: JsonValue, status = 200) {
  const payload: CachedResponse = { payloadHash, body, status, type: "response" };
  const setOk = await withRedis((client) =>
    client.set(responseKey(key), JSON.stringify(payload), "EX", env.IDEMPOTENCY_TTL_SECONDS)
  );
  if (setOk !== null) return;
  inMemoryStore.set(key, {
    payloadHash,
    response: payload,
    stream: undefined,
    inFlight: false,
    expiresAt: Date.now() + env.IDEMPOTENCY_TTL_SECONDS * 1000
  });
}

export async function appendStreamFrame(key: string, frame: StreamFrame) {
  const pushed = await withRedis((client) => client.rpush(streamKey(key), JSON.stringify(frame)));
  if (pushed !== null) {
    await withRedis((client) => client.expire(streamKey(key), env.IDEMPOTENCY_TTL_SECONDS));
    return;
  }
  const entry = inMemoryStore.get(key);
  const stream = entry?.stream || [];
  stream.push(frame);
  inMemoryStore.set(key, {
    payloadHash: entry?.payloadHash || "",
    response: entry?.response,
    stream,
    inFlight: entry?.inFlight || false,
    expiresAt: Date.now() + env.IDEMPOTENCY_TTL_SECONDS * 1000
  });
}

export async function waitForResponse(key: string, payloadHash: string, timeoutMs = 2000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const cached = await getCachedResponse(key, payloadHash).catch(() => null);
    if (cached) return cached;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

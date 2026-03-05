import { env } from "../config/env.js";
import type { ReqId } from "pino-http";
import type { JsonValue } from "../types/json.js";

type RequestId = ReqId | undefined;

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}, timeoutMs = env.RAG_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const signal = init.signal ? AbortSignal.any([init.signal, controller.signal]) : controller.signal;
  try {
    const res = await fetch(input, { ...init, signal, duplex: "half" });
    return res;
  } finally {
    clearTimeout(timeout);
  }
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function requestWithRetry(
  input: RequestInfo | URL,
  init: RequestInit,
  attempts: number,
  delayMs: number
) {
  let lastError: Error | null = null;
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetchWithTimeout(input, init);
      if (!res.ok && res.status >= 500 && i < attempts - 1) {
        await sleep(delayMs * Math.pow(2, i));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error("Network request failed");
      if (i < attempts - 1) {
        await sleep(delayMs * Math.pow(2, i));
        continue;
      }
    }
  }
  throw (lastError ?? new Error("Network request failed"));
}

export function ragHeaders(requestId?: RequestId) {
  return {
    "x-internal-token": env.RAG_INTERNAL_TOKEN,
    ...(requestId != null ? { "x-request-id": String(requestId) } : {})
  };
}

export async function ragPostJson(path: string, body: JsonValue, requestId?: RequestId, retry = false) {
  const url = `${env.RAG_SERVICE_BASE_URL}${path}`;
  const init: RequestInit = {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...ragHeaders(requestId)
    },
    body: JSON.stringify(body)
  };
  const res = retry
    ? await requestWithRetry(url, init, env.RAG_RETRY_ATTEMPTS, env.RAG_RETRY_DELAY_MS)
    : await fetchWithTimeout(url, init);
  return res;
}

export async function ragGet(path: string, requestId?: RequestId) {
  const url = `${env.RAG_SERVICE_BASE_URL}${path}`;
  return fetchWithTimeout(url, {
    headers: ragHeaders(requestId)
  });
}

export async function ragStream(path: string, body: JsonValue, requestId?: RequestId, signal?: AbortSignal) {
  const url = `${env.RAG_SERVICE_BASE_URL}${path}`;
  const init: RequestInit = {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...ragHeaders(requestId)
    },
    body: JSON.stringify(body),
    signal
  };
  const res = await fetchWithTimeout(url, init, env.RAG_TIMEOUT_MS);
  return res;
}

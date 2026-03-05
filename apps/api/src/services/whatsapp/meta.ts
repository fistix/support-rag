import crypto from "crypto";
import { env } from "../../config/env.js";
import { HeaderBag, IncomingMessage, QueryBag, VerifyResult, WhatsAppProvider } from "./types.js";

type MetaBody = {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: Array<{
          from: string;
          id?: string;
          timestamp?: string;
          type?: string;
          text?: { body?: string };
          interactive?: {
            button_reply?: { title?: string };
            list_reply?: { title?: string };
          };
        }>;
      };
    }>;
  }>;
};

function parseMetaBody(rawBody: string): MetaBody {
  try {
    return rawBody ? (JSON.parse(rawBody) as MetaBody) : {};
  } catch {
    return {};
  }
}

function extractMessages(body: MetaBody): IncomingMessage[] {
  const messages: IncomingMessage[] = [];
  const entries = body.entry || [];
  for (const entry of entries) {
    const changes = entry.changes || [];
    for (const change of changes) {
      const value = change.value || {};
      const incoming = value.messages || [];
      for (const msg of incoming) {
        if (!msg) continue;
        let text = "";
        if (msg.type === "text") {
          text = msg?.text?.body || "";
        } else if (msg.type === "interactive") {
          text = msg?.interactive?.button_reply?.title || msg?.interactive?.list_reply?.title || "";
        }
        if (!text) continue;
        messages.push({
          from: msg.from,
          text,
          messageId: msg.id,
          timestamp: msg.timestamp,
          raw: msg
        });
      }
    }
  }
  return messages;
}

function verifyWebhook(query: QueryBag): VerifyResult {
  const mode = getQueryValue(query, "hub.mode");
  const token = getQueryValue(query, "hub.verify_token");
  const challenge = getQueryValue(query, "hub.challenge");
  if (mode === "subscribe" && token && token === env.WHATSAPP_VERIFY_TOKEN) {
    return { ok: true, status: 200, body: String(challenge || "") };
  }
  return { ok: false, status: 403, body: "Forbidden" };
}

function validateSignature(rawBody: string, headers: HeaderBag): boolean {
  if (!env.WHATSAPP_APP_SECRET) return true;
  const signature = getHeaderValue(headers, "x-hub-signature-256");
  if (!signature || typeof signature !== "string") return false;
  const expected = `sha256=${crypto.createHmac("sha256", env.WHATSAPP_APP_SECRET).update(rawBody).digest("hex")}`;
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

function getHeaderValue(headers: HeaderBag, key: string): string | undefined {
  const direct = headers[key];
  if (typeof direct === "string") return direct;
  if (Array.isArray(direct)) return direct[0];
  const alt = headers[key.toLowerCase()];
  if (typeof alt === "string") return alt;
  if (Array.isArray(alt)) return alt[0];
  return undefined;
}

function getQueryValue(query: QueryBag, key: string): string | undefined {
  const direct = query[key];
  if (typeof direct === "string") return direct;
  if (Array.isArray(direct)) return direct[0];
  return undefined;
}

async function sendText(to: string, text: string): Promise<void> {
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) {
    throw new Error("Meta WhatsApp credentials missing");
  }
  const url = `https://graph.facebook.com/v19.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const payload = {
    messaging_product: "whatsapp",
    to,
    type: "text",
    text: { body: text }
  };
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${env.WHATSAPP_TOKEN}`
    },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Meta send failed: ${res.status} ${body}`);
  }
}

export const metaProvider: WhatsAppProvider = {
  name: "meta",
  verifyWebhook,
  validateSignature,
  parseIncoming: (rawBody) => extractMessages(parseMetaBody(rawBody)),
  sendText
};

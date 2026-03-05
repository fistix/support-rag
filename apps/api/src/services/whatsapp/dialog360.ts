import { env } from "../../config/env.js";
import { IncomingMessage, WhatsAppProvider } from "./types.js";

type DialogBody = {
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

function parseBody(rawBody: string): DialogBody {
  try {
    return rawBody ? (JSON.parse(rawBody) as DialogBody) : {};
  } catch {
    return {};
  }
}

function extractMessages(body: DialogBody): IncomingMessage[] {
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

async function sendText(to: string, text: string): Promise<void> {
  if (!env.WHATSAPP_360_API_KEY) {
    throw new Error("360dialog API key missing");
  }
  const url = `${env.WHATSAPP_360_API_BASE}/messages`;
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
      Authorization: `Bearer ${env.WHATSAPP_360_API_KEY}`
    },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`360dialog send failed: ${res.status} ${body}`);
  }
}

export const dialog360Provider: WhatsAppProvider = {
  name: "360dialog",
  parseIncoming: (rawBody) => extractMessages(parseBody(rawBody)),
  sendText
};

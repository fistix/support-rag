import { env } from "../../config/env.js";
import { IncomingMessage, WhatsAppProvider } from "./types.js";

function parseFormBody(rawBody: string): Record<string, string> {
  const params = new URLSearchParams(rawBody || "");
  const out: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    out[key] = value;
  }
  return out;
}

function extractMessages(rawBody: string): IncomingMessage[] {
  const data = parseFormBody(rawBody);
  const from = data.From || "";
  const text = data.Body || "";
  if (!from || !text) return [];
  return [
    {
      from: from.replace(/^whatsapp:/, ""),
      text,
      messageId: data.MessageSid,
      timestamp: data.Timestamp,
      raw: data
    }
  ];
}

async function sendText(to: string, text: string): Promise<void> {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM) {
    throw new Error("Twilio credentials missing");
  }
  const url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
  const params = new URLSearchParams();
  params.set("From", env.TWILIO_FROM);
  params.set("To", `whatsapp:${to}`);
  params.set("Body", text);
  const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64");
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "content-type": "application/x-www-form-urlencoded"
    },
    body: params.toString()
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Twilio send failed: ${res.status} ${body}`);
  }
}

export const twilioProvider: WhatsAppProvider = {
  name: "twilio",
  parseIncoming: (rawBody) => extractMessages(rawBody),
  sendText
};

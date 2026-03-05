export type HeaderBag = Record<string, string | string[] | undefined>;
export type QueryBag = Record<string, string | string[] | undefined>;
export type RawPrimitive = string | number | boolean | null;
export type RawPayload = RawPrimitive | RawPayload[] | { [key: string]: RawPayload };

export type IncomingMessage = {
  from: string;
  text: string;
  messageId?: string;
  timestamp?: string;
  raw?: RawPayload;
};

export type VerifyResult = { ok: boolean; status: number; body: string };

export interface WhatsAppProvider {
  name: string;
  verifyWebhook?: (query: QueryBag) => VerifyResult;
  validateSignature?: (rawBody: string, headers: HeaderBag) => boolean;
  parseIncoming: (rawBody: string, headers: HeaderBag) => IncomingMessage[];
  sendText: (to: string, text: string) => Promise<void>;
}

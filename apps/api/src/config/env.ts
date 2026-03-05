import { z } from "zod";

const bool = z.preprocess((val) => {
  if (typeof val === "string") {
    return val === "true" || val === "1";
  }
  return val;
}, z.boolean());

const numberFromString = z.preprocess((val) => {
  if (typeof val === "string" && val.trim() !== "") return Number(val);
  return val;
}, z.number());

const envSchema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: numberFromString.default(4000),
  RAG_SERVICE_BASE_URL: z.string().url(),
  RAG_INTERNAL_TOKEN: z.string().min(1),
  RAG_TIMEOUT_MS: numberFromString.default(30000),
  RAG_RETRY_ATTEMPTS: numberFromString.default(3),
  RAG_RETRY_DELAY_MS: numberFromString.default(1000),
  ADMIN_API_KEY: z.string().min(1),
  RATE_LIMIT_RPM: numberFromString.default(60),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  MAX_MESSAGE_LENGTH: numberFromString.default(5000),
  MAX_FILE_SIZE_MB: numberFromString.default(10),
  ENABLE_CHAT_RETRIES: bool.default(false),
  IDEMPOTENCY_HEADER: z.string().default("x-idempotency-key"),
  IDEMPOTENCY_TTL_SECONDS: numberFromString.default(300),
  IDEMPOTENCY_MAX_ENTRIES: numberFromString.default(1000),
  REDIS_URL: z.string().optional(),
  FAQ_NAMESPACE: z.string().default("default"),
  PRODUCT_NAMESPACE: z.string().default("products"),
  WHATSAPP_PROVIDER: z.enum(["meta", "twilio", "360dialog"]).default("meta"),
  WHATSAPP_VERIFY_TOKEN: z.string().optional(),
  WHATSAPP_FALLBACK_MESSAGE: z.string().default("I don't have enough information to answer that right now."),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_TOKEN: z.string().optional(),
  WHATSAPP_APP_SECRET: z.string().optional(),
  WHATSAPP_360_API_BASE: z.string().default("https://waba.360dialog.io/v1"),
  WHATSAPP_360_API_KEY: z.string().optional(),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM: z.string().optional()
});

export type Env = z.infer<typeof envSchema>;

export const env = envSchema.parse(process.env);

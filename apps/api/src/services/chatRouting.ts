import { env } from "../config/env.js";
import { classifyMessage, ClassificationResult } from "./classifier.js";
import { logger } from "../middleware/logger.js";
import type { ReqId } from "pino-http";

export type ChatSource = "web" | "whatsapp";

export type ClassificationDecision = {
  classification: ClassificationResult;
  namespace: string;
};

export async function classifyAndResolveNamespace(
  message: string,
  requestId?: ReqId,
  source: ChatSource = "web",
  explicitNamespace?: string
): Promise<ClassificationDecision> {
  let classification: ClassificationResult;
  try {
    classification = await classifyMessage(message, requestId);
  } catch (err) {
    logger.warn({ err, requestId, source }, "Classification failed, defaulting to other");
    classification = { label: "other", confidence: 0, reason: "classify_failed" };
  }
  const label = classification.label || "other";
  const namespace =
    explicitNamespace ?? (label === "product" ? env.PRODUCT_NAMESPACE : env.FAQ_NAMESPACE);

  logger.info(
    {
      requestId,
      source,
      label,
      confidence: classification.confidence,
      namespace
    },
    "CHAT CLASSIFIED"
  );

  return { classification, namespace };
}

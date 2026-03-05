import { ragPostJson } from "./ragClient.js";
import type { ReqId } from "pino-http";

export type ClassificationResult = {
  label: "faq" | "product" | "other";
  confidence: number;
  reason?: string;
};

export async function classifyMessage(message: string, requestId?: ReqId): Promise<ClassificationResult> {
  const ragRes = await ragPostJson("/v1/rag/classify", { message }, requestId);
  const text = await ragRes.text();
  try {
    const parsed = text ? (JSON.parse(text) as ClassificationResult) : null;
    const label = parsed?.label || "other";
    return {
      label: label === "faq" || label === "product" || label === "other" ? label : "other",
      confidence: typeof parsed?.confidence === "number" ? parsed.confidence : 0,
      reason: parsed?.reason
    };
  } catch {
    return { label: "other", confidence: 0, reason: "parse_failed" };
  }
}

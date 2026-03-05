import sanitizeHtml from "sanitize-html";
import { env } from "../config/env.js";

export function sanitizeMessage(input: string) {
  const stripped = sanitizeHtml(input, { allowedTags: [], allowedAttributes: {} }).trim();
  if (stripped.length > env.MAX_MESSAGE_LENGTH) {
    return stripped.slice(0, env.MAX_MESSAGE_LENGTH);
  }
  return stripped;
}

export function sanitizeText(input: string, maxLength = env.MAX_MESSAGE_LENGTH) {
  const stripped = sanitizeHtml(input, { allowedTags: [], allowedAttributes: {} }).trim();
  return stripped.length > maxLength ? stripped.slice(0, maxLength) : stripped;
}

export function validateIdempotencyKey(key: string) {
  if (key.length > 128) return false;
  if (/\s|[\x00-\x1F\x7F]/.test(key)) return false;
  return true;
}

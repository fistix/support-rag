import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";

function constantTimeEquals(input: string, expected: string): boolean {
  const inputBuf = Buffer.from(input);
  const expectedBuf = Buffer.from(expected);
  if (inputBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(inputBuf, expectedBuf);
}

export function adminAuth(req: Request, res: Response, next: NextFunction) {
  const key = req.header("x-admin-key");
  if (!key || !constantTimeEquals(key, env.ADMIN_API_KEY)) {
    res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid admin key",
        requestId: req.id || "unknown"
      }
    });
    return;
  }
  next();
}

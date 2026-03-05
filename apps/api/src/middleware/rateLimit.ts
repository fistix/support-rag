import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

export const chatRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: env.RATE_LIMIT_RPM,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests",
        requestId: req.id || "unknown"
      }
    });
  }
});

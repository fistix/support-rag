import { randomUUID } from "crypto";
import type { Request, Response, NextFunction } from "express";

export function requestId(req: Request, res: Response, next: NextFunction) {
  const existing = req.header("x-request-id");
  const id = existing && existing.trim() !== "" ? existing : randomUUID();
  req.id = id;
  res.setHeader("x-request-id", id);
  next();
}

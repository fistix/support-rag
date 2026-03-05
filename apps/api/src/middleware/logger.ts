import { pino } from "pino";
import { pinoHttp } from "pino-http";
import type { Request, Response } from "express";

export const logger = pino({
  level: process.env.LOG_LEVEL || "info"
});

export const httpLogger = pinoHttp<Request, Response>({
  logger,
  customProps: (req: Request) => ({
    requestId: req.id
  })
});

import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { requestId } from "./middleware/requestId.js";
import { httpLogger } from "./middleware/logger.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { chatRateLimit } from "./middleware/rateLimit.js";
import { adminAuth } from "./middleware/adminAuth.js";
import healthRoutes from "./routes/health.js";
import chatRoutes from "./routes/chat.js";
import adminRoutes from "./routes/admin.js";
import whatsappRoutes, { whatsappRawParser } from "./routes/whatsapp.js";

export const app = express();

app.use(cors({ origin: env.WEB_ORIGIN }));
app.use(requestId);
app.use(httpLogger);

// WhatsApp webhooks require raw body for signature validation.
app.use("/v1/whatsapp/webhook", whatsappRawParser, whatsappRoutes);

app.use(express.json({ limit: "1mb" }));

app.use(healthRoutes);
app.use(["/v1/chat", "/v1/chat/stream"], chatRateLimit);
app.use(chatRoutes);

app.use("/v1/admin", adminAuth, adminRoutes);

app.use(errorHandler);

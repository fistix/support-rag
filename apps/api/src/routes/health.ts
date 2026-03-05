import { Router } from "express";
import { ragGet } from "../services/ragClient.js";

const router = Router();

router.get("/v1/health", (_req, res) => {
  res.json({ ok: true, service: "supportrag-api", time: new Date().toISOString() });
});

router.get("/v1/health/ready", async (req, res) => {
  try {
    const ragRes = await ragGet("/v1/rag/health/ready", req.id);
    if (!ragRes.ok) {
      const text = await ragRes.text();
      return res.status(503).json({ ok: false, error: text || "RAG not ready" });
    }
    return res.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "RAG not reachable";
    return res.status(503).json({ ok: false, error: message });
  }
});

export default router;

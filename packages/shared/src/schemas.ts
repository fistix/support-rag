import { z } from "zod";

export const ChatRequestSchema = z.object({
  sessionId: z.string().optional(),
  message: z.string(),
  namespace: z.string().optional()
});

export const CitationSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  title: z.string(),
  chunkIndex: z.number(),
  score: z.number()
});

export const ChatResponseSchema = z.object({
  sessionId: z.string(),
  answer: z.string(),
  citations: z.array(CitationSchema),
  tokensUsed: z
    .object({
      input: z.number().nullable().optional(),
      output: z.number().nullable().optional()
    })
    .optional()
});

export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type Citation = z.infer<typeof CitationSchema>;
export type ChatResponse = z.infer<typeof ChatResponseSchema>;

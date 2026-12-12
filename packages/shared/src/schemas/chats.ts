import { z } from "zod";

export const citationSchema = z.object({
  n: z.number().int().positive(),
  documentId: z.uuid(),
  title: z.string(),
  page: z.number().int(),
  snippet: z.string(),
});

export const askSchema = z.object({
  content: z.string().trim().min(1).max(2000),
});

export const messageSchema = z.object({
  id: z.uuid(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  citations: citationSchema.array(),
  createdAt: z.coerce.date(),
});

export const chatSchema = z.object({
  id: z.uuid(),
  title: z.string().nullable(),
  createdAt: z.coerce.date(),
});

export const chatDetailSchema = chatSchema.extend({
  messages: messageSchema.array(),
});

export type Citation = z.infer<typeof citationSchema>;
export type AskInput = z.infer<typeof askSchema>;
export type ChatMessage = z.infer<typeof messageSchema>;
export type ChatSummary = z.infer<typeof chatSchema>;
export type ChatDetail = z.infer<typeof chatDetailSchema>;

import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  db: z.literal("up"),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const signInSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
});

export const signUpSchema = signInSchema.extend({
  name: z.string().trim().min(1),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;

export const documentStatusSchema = z.enum(["processing", "ready", "failed"]);

export const documentSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  status: documentStatusSchema.nullable(),
  flags: z.array(z.string()),
  createdAt: z.coerce.date(),
});

// MIME type → stored file extension; anything else is rejected
export const UPLOAD_TYPES = {
  "application/pdf": ".pdf",
  "text/plain": ".txt",
  "text/markdown": ".md",
} as const;

export type DocumentStatus = z.infer<typeof documentStatusSchema>;
export type DocumentSummary = z.infer<typeof documentSchema>;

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

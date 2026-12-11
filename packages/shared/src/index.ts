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

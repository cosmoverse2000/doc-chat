import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  API_PORT: z.coerce.number().int().positive(),
  BETTER_AUTH_SECRET: z.string().min(32),
  WEB_ORIGIN: z.url(),
  LLAMA_CLOUD_API_KEY: z.string().min(1),
  VOYAGE_API_KEY: z.string().min(1),
  VOYAGE_EMBED_MODEL: z.string().min(1),
  VOYAGE_RERANK_MODEL: z.string().min(1),
  GEMINI_API_KEY: z.string().min(1),
  GEMINI_MODEL: z.string().min(1),
  // Comma-separated models tried in order when GEMINI_MODEL is overloaded
  GEMINI_FALLBACK_MODELS: z
    .string()
    .default("")
    .transform((s) => s.split(",").map((m) => m.trim()).filter(Boolean)),
  // z.coerce turns "" into 0, which would never refuse
  RERANK_THRESHOLD: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.coerce.number().min(0).max(1).default(0.4),
  ),
  UPLOAD_DIR: z.string().min(1).default("uploads"),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(20),
});

export const env = envSchema.parse(process.env);

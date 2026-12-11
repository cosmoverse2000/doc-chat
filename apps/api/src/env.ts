import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  API_PORT: z.coerce.number().int().positive(),
  BETTER_AUTH_SECRET: z.string().min(32),
  WEB_ORIGIN: z.url(),
  LLAMA_CLOUD_API_KEY: z.string().min(1),
  VOYAGE_API_KEY: z.string().min(1),
  VOYAGE_EMBED_MODEL: z.string().min(1),
  UPLOAD_DIR: z.string().min(1).default("uploads"),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(20),
});

export const env = envSchema.parse(process.env);

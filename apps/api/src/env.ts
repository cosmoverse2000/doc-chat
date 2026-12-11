import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  API_PORT: z.coerce.number().int().positive(),
  BETTER_AUTH_SECRET: z.string().min(32),
  WEB_ORIGIN: z.url(),
});

export const env = envSchema.parse(process.env);

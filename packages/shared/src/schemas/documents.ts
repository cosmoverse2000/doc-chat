import { z } from "zod";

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

// Value for an <input type="file" accept>: browsers match on MIME type or extension
export const UPLOAD_ACCEPT = [...Object.keys(UPLOAD_TYPES), ...Object.values(UPLOAD_TYPES)].join(",");

export type DocumentStatus = z.infer<typeof documentStatusSchema>;
export type DocumentSummary = z.infer<typeof documentSchema>;

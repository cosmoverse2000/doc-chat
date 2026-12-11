import { STATUS_CODES } from "node:http";

import type { ErrorRequestHandler } from "express";
import { MulterError } from "multer";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

// An AI provider rate-limited us (429) or is temporarily unavailable (503): the client should
// retry, not treat it as a refusal or a bug. Gemini errors carry `status`, Voyage `statusCode`.
export function rethrowIfRateLimited(err: unknown) {
  const { status, statusCode } = (err ?? {}) as { status?: unknown; statusCode?: unknown };
  const code = status ?? statusCode;
  if (code === 429 || code === 503) {
    throw new AppError(503, "The answer service is busy, try again shortly");
  }
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof MulterError) {
    const tooLarge = err.code === "LIMIT_FILE_SIZE";
    res
      .status(tooLarge ? 413 : 400)
      .json({ error: tooLarge ? "File too large" : "Invalid upload" });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  // body-parser errors (bad JSON, payload too large) carry their own 4xx status
  if (
    typeof err?.status === "number" &&
    err.status >= 400 &&
    err.status < 500
  ) {
    res.status(err.status).json({ error: STATUS_CODES[err.status] });
    return;
  }
  console.error(err instanceof Error ? err.message : "Unknown error");
  res.status(500).json({ error: "Internal server error" });
};

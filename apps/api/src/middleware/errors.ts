import { STATUS_CODES } from "node:http";

import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: err.message });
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

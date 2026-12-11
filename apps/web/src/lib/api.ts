import {
  documentSchema,
  healthResponseSchema,
  type DocumentSummary,
  type HealthResponse,
} from "@doc-chat/shared";

const API_BASE = process.env.API_URL ?? "";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function getJson<T>(
  path: string,
  parse: (data: unknown) => T,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { cache: "no-store", ...init });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : `Request failed: ${res.status}`;
    throw new ApiError(res.status, message);
  }
  return parse(body);
}

export function getHealth(): Promise<HealthResponse> {
  return getJson("/api/health", (d) => healthResponseSchema.parse(d));
}

export function listDocuments(): Promise<DocumentSummary[]> {
  return getJson("/api/documents", (d) => documentSchema.array().parse(d));
}

export function uploadDocument(file: File): Promise<DocumentSummary> {
  const body = new FormData();
  body.append("file", file);
  return getJson("/api/documents", (d) => documentSchema.parse(d), {
    method: "POST",
    body,
  });
}

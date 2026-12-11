import { healthResponseSchema, type HealthResponse } from "@doc-chat/shared";

const API_BASE = process.env.API_URL ?? "";

async function getJson<T>(
  path: string,
  parse: (data: unknown) => T,
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return parse(await res.json());
}

export function getHealth(): Promise<HealthResponse> {
  return getJson("/api/health", (d) => healthResponseSchema.parse(d));
}

import { healthResponseSchema, type HealthResponse } from "@doc-chat/shared";

import { getJson } from "@/lib/http";

export function getHealth(): Promise<HealthResponse> {
  return getJson("/api/health", (d) => healthResponseSchema.parse(d));
}

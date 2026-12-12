const API_BASE = process.env.API_URL ?? "";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function getJson<T>(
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
        : res.status >= 500
          ? "The service is busy. Try again in a moment."
          : `Request failed: ${res.status}`;
    throw new ApiError(res.status, message);
  }
  return parse(body);
}

export const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

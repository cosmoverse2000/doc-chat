import {
  chatDetailSchema,
  chatSchema,
  documentSchema,
  healthResponseSchema,
  messageSchema,
  type ChatDetail,
  type ChatMessage,
  type ChatSummary,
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

export function uploadVersion(documentId: string, file: File): Promise<DocumentSummary> {
  const body = new FormData();
  body.append("file", file);
  return getJson(`/api/documents/${documentId}/versions`, (d) => documentSchema.parse(d), {
    method: "POST",
    body,
  });
}

export function deleteDocument(documentId: string): Promise<void> {
  return getJson(`/api/documents/${documentId}`, () => undefined, { method: "DELETE" });
}

export function listChats(): Promise<ChatSummary[]> {
  return getJson("/api/chats", (d) => chatSchema.array().parse(d));
}

export function createChat(): Promise<ChatSummary> {
  return getJson("/api/chats", (d) => chatSchema.parse(d), { method: "POST" });
}

export function getChat(id: string): Promise<ChatDetail> {
  return getJson(`/api/chats/${id}`, (d) => chatDetailSchema.parse(d));
}

export function sendMessage(chatId: string, content: string): Promise<ChatMessage> {
  return getJson(`/api/chats/${chatId}/messages`, (d) => messageSchema.parse(d), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });
}

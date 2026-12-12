import { documentSchema, type DocumentSummary } from "@doc-chat/shared";

import { getJson } from "@/lib/http";

const parseDocument = (d: unknown) => documentSchema.parse(d);

function fileBody(file: File) {
  const body = new FormData();
  body.append("file", file);
  return body;
}

export function listDocuments(): Promise<DocumentSummary[]> {
  return getJson("/api/documents", (d) => documentSchema.array().parse(d));
}

export function uploadDocument(file: File): Promise<DocumentSummary> {
  return getJson("/api/documents", parseDocument, { method: "POST", body: fileBody(file) });
}

export function uploadVersion(documentId: string, file: File): Promise<DocumentSummary> {
  return getJson(`/api/documents/${documentId}/versions`, parseDocument, {
    method: "POST",
    body: fileBody(file),
  });
}

export function deleteDocument(documentId: string): Promise<void> {
  return getJson(`/api/documents/${documentId}`, () => undefined, { method: "DELETE" });
}

import { UPLOAD_TYPES, type DocumentStatus, type DocumentSummary } from "@doc-chat/shared";
import { useState, type ChangeEvent } from "react";

import { deleteDocument, uploadVersion } from "@/lib/api";

const BADGE: Record<DocumentStatus, string> = {
  processing: "bg-amber-100 text-amber-800",
  ready: "bg-green-100 text-green-800",
  failed: "bg-red-100 text-red-800",
};

const ACCEPT = [...Object.keys(UPLOAD_TYPES), ...Object.values(UPLOAD_TYPES)].join(",");

export function DocumentList({
  documents,
  onChanged,
}: {
  documents: DocumentSummary[];
  onChanged: () => void;
}) {
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>, fallback: string) {
    setError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    }
  }

  function onNewVersion(doc: DocumentSummary, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void run(() => uploadVersion(doc.id, file), "Upload failed.");
  }

  function onDelete(doc: DocumentSummary) {
    if (window.confirm(`Delete "${doc.title}" and every chat answer that cites it?`)) {
      void run(() => deleteDocument(doc.id), "Delete failed.");
    }
  }

  if (documents.length === 0) {
    return <p className="mt-6 text-sm text-neutral-600">No documents yet.</p>;
  }
  return (
    <>
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      <ul className="mt-6 divide-y divide-neutral-200 rounded border border-neutral-200">
        {documents.map((doc) => (
          <li key={doc.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="truncate">{doc.title}</span>
            <span className="flex shrink-0 items-center gap-2">
              {doc.flags.length > 0 && (
                <span
                  title="This document contains text that looks like instructions to an AI. It is treated as plain text, never followed."
                  className="rounded bg-orange-100 px-2 py-0.5 text-xs text-orange-800"
                >
                  possible injection
                </span>
              )}
              {doc.status && (
                <span className={`rounded px-2 py-0.5 text-xs ${BADGE[doc.status]}`}>
                  {doc.status}
                </span>
              )}
              <label className="cursor-pointer text-xs underline">
                New version
                <input
                  type="file"
                  accept={ACCEPT}
                  className="hidden"
                  onChange={(e) => onNewVersion(doc, e)}
                />
              </label>
              <button onClick={() => onDelete(doc)} className="text-xs text-red-700 underline">
                Delete
              </button>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

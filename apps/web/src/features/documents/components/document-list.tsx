import { UPLOAD_ACCEPT, type DocumentStatus, type DocumentSummary } from "@doc-chat/shared";
import { FileText, FileUp, Trash2 } from "lucide-react";
import { useState, type ChangeEvent } from "react";

import { Button, buttonClass } from "@/components/ui/button";
import { deleteDocument, uploadVersion } from "@/features/documents/api";
import { errorMessage } from "@/lib/http";

const PILL = "inline-block rounded-full px-2 py-0.5 text-xs font-medium first-letter:uppercase";
const STATUS: Record<DocumentStatus, string> = {
  processing: "bg-surface text-muted motion-safe:animate-pulse",
  ready: "bg-ok/10 text-ok",
  failed: "bg-danger/10 text-danger",
};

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
      setError(errorMessage(err, fallback));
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

  return (
    <>
      {error && (
        <p role="alert" className="mb-4 text-sm text-danger">
          {error}
        </p>
      )}
      <ul className="divide-y divide-line rounded-panel border border-line">
        {documents.map((doc) => (
          <li key={doc.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
            <FileText className="size-4 shrink-0 text-muted" />
            <span className="min-w-0 flex-1 truncate">{doc.title}</span>
            {doc.flags.length > 0 && (
              <span
                title="This document contains text that looks like instructions to an AI. It is treated as plain text, never followed."
                className={`${PILL} bg-warn/10 text-warn`}
              >
                Possible injection
              </span>
            )}
            {doc.status && <span className={`${PILL} ${STATUS[doc.status]}`}>{doc.status}</span>}
            <span className="flex items-center">
              <label
                title="Upload new version"
                className={`${buttonClass("ghost", "sm")} cursor-pointer focus-within:outline-2 focus-within:outline-accent`}
              >
                <FileUp className="size-4" />
                <input
                  type="file"
                  accept={UPLOAD_ACCEPT}
                  aria-label={`Upload new version of ${doc.title}`}
                  className="sr-only"
                  onChange={(e) => onNewVersion(doc, e)}
                />
              </label>
              <Button
                variant="ghost"
                size="sm"
                title="Delete"
                aria-label={`Delete ${doc.title}`}
                onClick={() => onDelete(doc)}
                className="hover:text-danger"
              >
                <Trash2 className="size-4" />
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

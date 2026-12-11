import type { DocumentStatus, DocumentSummary } from "@doc-chat/shared";

const BADGE: Record<DocumentStatus, string> = {
  processing: "bg-amber-100 text-amber-800",
  ready: "bg-green-100 text-green-800",
  failed: "bg-red-100 text-red-800",
};

export function DocumentList({ documents }: { documents: DocumentSummary[] }) {
  if (documents.length === 0) {
    return <p className="mt-6 text-sm text-neutral-600">No documents yet.</p>;
  }
  return (
    <ul className="mt-6 divide-y divide-neutral-200 rounded border border-neutral-200">
      {documents.map((doc) => (
        <li key={doc.id} className="flex items-center justify-between px-3 py-2 text-sm">
          <span className="truncate">{doc.title}</span>
          {doc.status && (
            <span className={`rounded px-2 py-0.5 text-xs ${BADGE[doc.status]}`}>
              {doc.status}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

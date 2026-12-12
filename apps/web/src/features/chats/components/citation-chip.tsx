import type { Citation } from "@doc-chat/shared";

export function CitationChip({ citation }: { citation: Citation }) {
  return (
    <details className="rounded border border-neutral-200 text-xs">
      <summary className="cursor-pointer px-2 py-1">
        [{citation.n}] {citation.title} · p. {citation.page}
      </summary>
      <p className="whitespace-pre-wrap border-t border-neutral-200 bg-neutral-50 px-2 py-1">
        {citation.snippet}
      </p>
    </details>
  );
}

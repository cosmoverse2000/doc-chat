import type { Citation } from "@doc-chat/shared";

export function SourceCard({ citation, messageId }: { citation: Citation; messageId: string }) {
  return (
    <li
      id={`src-${messageId}-${citation.n}`}
      className="scroll-mt-6 rounded-panel border border-line p-3 transition-shadow"
    >
      <p className="flex items-baseline gap-2 text-sm">
        <span className="rounded-control bg-accent/10 px-1.5 text-xs font-medium text-accent">
          {citation.n}
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">{citation.title}</span>
        <span className="shrink-0 text-xs text-muted">p. {citation.page}</span>
      </p>
      <p className="mt-2 font-serif text-sm leading-6 whitespace-pre-wrap">
        <mark className="bg-highlight text-ink">{citation.snippet}</mark>
      </p>
    </li>
  );
}

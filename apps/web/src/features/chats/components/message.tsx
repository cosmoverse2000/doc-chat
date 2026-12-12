import type { ChatMessage } from "@doc-chat/shared";
import { SearchX } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { SourceCard } from "@/features/chats/components/source-card";

const FLASH = ["ring-2", "ring-accent"];

function showSource(id: string) {
  const card = document.getElementById(id);
  if (!card) return;
  card.scrollIntoView({ block: "nearest" }); // smooth only when motion is allowed (globals.css)
  card.classList.add(...FLASH);
  setTimeout(() => card.classList.remove(...FLASH), 1200);
}

// Splits "[n]" markers into citation pills; when animated, wraps each word for the reveal
function renderAnswer(message: ChatMessage, animate: boolean): ReactNode[] {
  const cited = new Set(message.citations.map((c) => c.n));
  let word = 0;
  return message.content.split(/(\[\d+\])/).map((part, k) => {
    const n = Number(/^\[(\d+)\]$/.exec(part)?.[1]);
    if (cited.has(n)) {
      return (
        <button
          key={k}
          type="button"
          aria-label={`Source ${n}`}
          onClick={() => showSource(`src-${message.id}-${n}`)}
          className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent/10 px-1.5 align-text-top font-sans text-xs font-medium text-accent hover:bg-accent hover:text-white"
        >
          {n}
        </button>
      );
    }
    if (!animate) return part;
    return part.split(/(\s+)/).map((w, j) =>
      w.trim() ? (
        <span key={`${k}-${j}`} className="reveal" style={{ "--i": word++ } as CSSProperties}>
          {w}
        </span>
      ) : (
        w
      ),
    );
  });
}

export function Message({ message, animate = false }: { message: ChatMessage; animate?: boolean }) {
  if (message.role === "user") {
    return (
      <p className="ml-auto max-w-[85%] rounded-panel bg-surface px-4 py-2.5 text-sm whitespace-pre-wrap">
        {message.content}
      </p>
    );
  }
  // An answer without citations is a refusal
  if (message.citations.length === 0) {
    return (
      <div className="flex gap-3 rounded-panel border border-line px-4 py-3 text-sm">
        <SearchX className="mt-0.5 size-4 shrink-0 text-muted" />
        <div>
          <p>{message.content}</p>
          <p className="mt-1 text-muted">Try different words, or upload the document that covers this.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="font-serif text-base leading-7 whitespace-pre-wrap">{renderAnswer(message, animate)}</p>
      <ol aria-label="Sources" className="grid gap-2">
        {message.citations.map((c) => (
          <SourceCard key={c.n} citation={c} messageId={message.id} />
        ))}
      </ol>
    </div>
  );
}

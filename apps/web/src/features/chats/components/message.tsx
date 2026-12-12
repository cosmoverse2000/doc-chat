import type { ChatMessage } from "@doc-chat/shared";

import { CitationChip } from "@/features/chats/components/citation-chip";

export function Message({ message }: { message: ChatMessage }) {
  if (message.role === "user") {
    return <p className="ml-auto max-w-[80%] rounded bg-neutral-900 px-3 py-2 text-sm text-white">{message.content}</p>;
  }
  // An answer without citations is a refusal
  if (message.citations.length === 0) {
    return (
      <p className="max-w-[80%] rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        {message.content}
      </p>
    );
  }
  return (
    <div className="max-w-[80%] rounded border border-neutral-200 px-3 py-2 text-sm">
      <p className="whitespace-pre-wrap">{message.content}</p>
      <div className="mt-2 flex flex-col gap-1">
        {message.citations.map((c) => (
          <CitationChip key={c.n} citation={c} />
        ))}
      </div>
    </div>
  );
}

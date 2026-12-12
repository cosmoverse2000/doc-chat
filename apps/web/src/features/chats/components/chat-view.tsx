import type { ChatMessage } from "@doc-chat/shared";
import { useEffect, useState, type SyntheticEvent } from "react";

import { getChat, sendMessage } from "@/features/chats/api";
import { Message } from "@/features/chats/components/message";
import { errorMessage } from "@/lib/http";

export function ChatView({ chatId, onAnswered }: { chatId: string; onAnswered: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    getChat(chatId)
      .then((chat) => setMessages(chat.messages))
      .catch(() => setError("Couldn't load this chat."));
  }, [chatId]);

  async function onSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const content = String(new FormData(form).get("content") ?? "").trim();
    if (!content) return;
    setError(null);
    setPending(true);
    try {
      await sendMessage(chatId, content);
      form.reset();
      setMessages((await getChat(chatId)).messages);
      onAnswered();
    } catch (err) {
      setError(errorMessage(err, "Couldn't get an answer."));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {messages.map((m) => (
        <Message key={m.id} message={m} />
      ))}
      {pending && <p className="text-sm text-neutral-500">Searching your documents…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <form onSubmit={onSubmit} className="mt-2 flex gap-2">
        <input
          name="content"
          maxLength={2000}
          placeholder="Ask about your documents"
          className="flex-1 rounded border border-neutral-300 px-3 py-2 text-sm"
        />
        <button
          disabled={pending}
          className="rounded bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50"
        >
          Ask
        </button>
      </form>
    </div>
  );
}

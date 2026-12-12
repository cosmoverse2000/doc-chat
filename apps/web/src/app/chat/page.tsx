"use client";

import Link from "next/link";
import { useState } from "react";

import { createChat, listChats } from "@/features/chats/api";
import { ChatView } from "@/features/chats/components/chat-view";
import { useLoad } from "@/lib/use-load";

export default function ChatPage() {
  const { data, error, setError, refresh } = useLoad(listChats, "Couldn't load chats.");
  const chats = data ?? [];
  const [selected, setSelected] = useState<string | null>(null);

  async function onNewChat() {
    try {
      const chat = await createChat();
      setSelected(chat.id);
      await refresh();
    } catch {
      setError("Couldn't start a chat.");
    }
  }

  return (
    <main className="mx-auto flex max-w-4xl gap-8 p-8">
      <aside className="w-56 shrink-0">
        <p className="flex gap-3 text-sm">
          <Link href="/" className="underline">
            Home
          </Link>
          <Link href="/documents" className="underline">
            Documents
          </Link>
        </p>
        <h1 className="mt-2 text-2xl font-semibold">Chats</h1>
        <button
          onClick={() => void onNewChat()}
          className="mt-4 rounded bg-neutral-900 px-3 py-2 text-sm text-white"
        >
          New chat
        </button>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        <ul className="mt-4 flex flex-col gap-1 text-sm">
          {chats.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => setSelected(c.id)}
                className={`w-full truncate rounded px-2 py-1 text-left ${c.id === selected ? "bg-neutral-100 font-medium" : ""}`}
              >
                {c.title ?? "New chat"}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section className="flex-1">
        {selected ? (
          <ChatView key={selected} chatId={selected} onAnswered={() => void refresh()} />
        ) : (
          <p className="mt-12 text-sm text-neutral-600">Start a new chat or pick one.</p>
        )}
      </section>
    </main>
  );
}

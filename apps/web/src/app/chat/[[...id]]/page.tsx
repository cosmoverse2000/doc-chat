"use client";

import { FileUp } from "lucide-react";
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { Skeleton, State } from "@/components/state";
import { Button, buttonClass } from "@/components/ui/button";
import { listChats } from "@/features/chats/api";
import { ChatView } from "@/features/chats/components/chat-view";
import { listDocuments } from "@/features/documents/api";
import { useLoad } from "@/lib/use-load";

export default function ChatPage({ params }: { params: Promise<{ id?: string[] }> }) {
  const { id: segments } = use(params);
  const chats = useLoad(listChats, "Couldn't load chats.");
  const { data: documents } = useLoad(listDocuments, "Couldn't load documents.");
  const [selected, setSelected] = useState<string | null>(segments?.length === 1 ? segments[0]! : null);
  // Changes only when the user picks a chat, so creating one mid-send keeps the view mounted
  const [viewKey, setViewKey] = useState(0);
  const autoOpened = useRef(false);

  // replaceState keeps the URL in step without history entries or a re-render of the page
  function select(id: string | null) {
    setSelected(id);
    window.history.replaceState(null, "", id ? `/chat/${id}` : "/chat");
  }

  function open(id: string | null) {
    select(id);
    setViewKey((k) => k + 1);
  }

  // Once per load, so "New chat" is not sent back to the first chat
  useEffect(() => {
    if (autoOpened.current || !chats.data || !documents) return;
    autoOpened.current = true;
    // Without documents nothing can be asked, so no chat is opened (or kept from the URL)
    if (documents.length === 0) {
      if (selected) select(null);
      return;
    }
    if (!selected && chats.data[0]) open(chats.data[0].id);
  }, [chats.data, documents]);

  const rail = chats.error ? (
    <div className="flex flex-col items-start gap-2 px-2 text-sm text-danger">
      {chats.error}
      <Button variant="secondary" size="sm" onClick={() => void chats.refresh()}>
        Retry
      </Button>
    </div>
  ) : !chats.data ? (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-7" />
      <Skeleton className="h-7" />
      <Skeleton className="h-7" />
    </div>
  ) : chats.data.length === 0 ? (
    <p className="px-2 text-sm text-muted">No chats yet.</p>
  ) : (
    <ul className="flex flex-col gap-0.5 text-sm">
      {chats.data.map((c) => (
        <li key={c.id}>
          <button
            onClick={() => open(c.id)}
            aria-current={c.id === selected ? "page" : undefined}
            className="w-full truncate rounded-control px-2 py-1.5 text-left hover:bg-canvas aria-[current=page]:bg-canvas aria-[current=page]:font-medium"
          >
            {c.title ?? "New chat"}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <AppShell chats={rail} documentCount={documents?.length} onNewChat={() => open(null)}>
      {documents?.length === 0 && !selected ? (
        <State
          icon={FileUp}
          title="Upload a document to start"
          body="Answers come only from your documents, so add one first."
          action={
            <Link href="/documents" className={buttonClass("primary", "sm")}>
              Go to documents
            </Link>
          }
        />
      ) : (
        <ChatView
          key={viewKey}
          initialChatId={selected}
          readOnly={documents?.length === 0}
          onCreated={(id) => {
            select(id);
            void chats.refresh();
          }}
          onAnswered={() => void chats.refresh()}
        />
      )}
    </AppShell>
  );
}

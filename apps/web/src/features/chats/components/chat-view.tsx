import type { ChatMessage } from "@doc-chat/shared";
import { AlertCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Skeleton, State } from "@/components/state";
import { Button } from "@/components/ui/button";
import { createChat, getChat, sendMessage } from "@/features/chats/api";
import { Composer } from "@/features/chats/components/composer";
import { Message } from "@/features/chats/components/message";
import { errorMessage } from "@/lib/http";

type ChatViewProps = {
  initialChatId: string | null;
  onCreated: (id: string) => void;
  onAnswered: () => void;
  readOnly?: boolean;
};

export function ChatView({ initialChatId, onCreated, onAnswered, readOnly }: ChatViewProps) {
  const [chatId, setChatId] = useState(initialChatId);
  const [messages, setMessages] = useState<ChatMessage[] | null>(initialChatId ? null : []);
  const [loadError, setLoadError] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ text: string; error: string } | null>(null);
  const [animateId, setAnimateId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    if (!initialChatId) return;
    setLoadError(false);
    getChat(initialChatId)
      .then((chat) => setMessages(chat.messages))
      .catch(() => setLoadError(true));
  }, [initialChatId]);

  useEffect(load, [load]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" }); // smooth only when motion is allowed (globals.css)
  }, [messages, pending, failed]);

  async function send(text: string) {
    setFailed(null);
    setPending(text);
    try {
      let id = chatId;
      if (!id) {
        id = (await createChat()).id;
        setChatId(id);
        onCreated(id);
      }
      const answer = await sendMessage(id, text);
      setMessages((await getChat(id)).messages);
      setAnimateId(answer.id);
      onAnswered();
    } catch (err) {
      setFailed({ text, error: errorMessage(err, "Couldn't get an answer.") });
    } finally {
      setPending(null);
    }
  }

  if (loadError) {
    return (
      <State
        tone="error"
        icon={AlertCircle}
        title="Couldn't load this chat."
        action={<Button variant="secondary" size="sm" onClick={load}>Retry</Button>}
      />
    );
  }
  if (!messages) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="ml-auto h-10 w-1/2" />
        <Skeleton className="h-24" />
      </div>
    );
  }

  const question = pending ?? failed?.text;
  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col gap-6">
      {messages.length === 0 && !question && (
        <p className="mt-12 text-center text-muted">Ask a question about your documents.</p>
      )}
      {messages.map((m) => (
        <Message key={m.id} message={m} animate={m.id === animateId} />
      ))}
      {question && (
        <Message message={{ id: "pending", role: "user", content: question, citations: [], createdAt: new Date() }} />
      )}
      {pending && <p className="shimmer text-sm" role="status">Searching your documents</p>}
      {failed && (
        <div role="alert" className="flex items-center gap-3 rounded-panel border border-danger/40 px-4 py-3 text-sm">
          <AlertCircle className="size-4 shrink-0 text-danger" />
          <span className="flex-1">{failed.error}</span>
          <Button variant="secondary" size="sm" onClick={() => void send(failed.text)}>Retry</Button>
        </div>
      )}
      <div ref={endRef} className="sticky bottom-0 mt-auto bg-canvas pb-4">
        {readOnly ? (
          <p className="text-center text-sm text-muted">Upload a document to ask more questions.</p>
        ) : (
          <Composer onSend={(text) => void send(text)} pending={pending !== null} />
        )}
      </div>
    </div>
  );
}

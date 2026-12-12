import {
  chatDetailSchema,
  chatSchema,
  messageSchema,
  type ChatDetail,
  type ChatMessage,
  type ChatSummary,
} from "@doc-chat/shared";

import { getJson } from "@/lib/http";

export function listChats(): Promise<ChatSummary[]> {
  return getJson("/api/chats", (d) => chatSchema.array().parse(d));
}

export function createChat(): Promise<ChatSummary> {
  return getJson("/api/chats", (d) => chatSchema.parse(d), { method: "POST" });
}

export function getChat(id: string): Promise<ChatDetail> {
  return getJson(`/api/chats/${id}`, (d) => chatDetailSchema.parse(d));
}

export function sendMessage(chatId: string, content: string): Promise<ChatMessage> {
  return getJson(`/api/chats/${chatId}/messages`, (d) => messageSchema.parse(d), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });
}

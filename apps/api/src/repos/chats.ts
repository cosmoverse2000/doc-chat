import type { Citation } from "@doc-chat/shared";
import { and, asc, desc, eq, isNull } from "drizzle-orm";

import { db } from "../db/client.js";
import { chats, messages } from "../db/schema.js";

const TITLE_LENGTH = 80;

const chatColumns = { id: chats.id, title: chats.title, createdAt: chats.createdAt };
const messageColumns = {
  id: messages.id,
  role: messages.role,
  content: messages.content,
  citations: messages.citations,
  createdAt: messages.createdAt,
};

export async function createChat(userId: string) {
  const [chat] = await db.insert(chats).values({ userId }).returning(chatColumns);
  if (!chat) throw new Error("chat insert failed");
  return chat;
}

export async function listChats(userId: string) {
  return db
    .select(chatColumns)
    .from(chats)
    .where(eq(chats.userId, userId))
    .orderBy(desc(chats.createdAt));
}

export async function getChat(userId: string, chatId: string) {
  const [chat] = await db
    .select(chatColumns)
    .from(chats)
    .where(and(eq(chats.id, chatId), eq(chats.userId, userId)));
  if (!chat) return undefined;
  const rows = await db
    .select(messageColumns)
    .from(messages)
    .where(and(eq(messages.chatId, chatId), eq(messages.userId, userId)))
    .orderBy(asc(messages.createdAt));
  return { ...chat, messages: rows };
}

// undefined when the chat doesn't exist or isn't the user's; the first question names the chat
export async function addMessage(
  userId: string,
  chatId: string,
  message: { role: "user" | "assistant"; content: string; citations: Citation[] },
) {
  return db.transaction(async (tx) => {
    const [chat] = await tx
      .select({ id: chats.id })
      .from(chats)
      .where(and(eq(chats.id, chatId), eq(chats.userId, userId)));
    if (!chat) return undefined;
    const [row] = await tx
      .insert(messages)
      .values({ chatId, userId, ...message })
      .returning(messageColumns);
    if (message.role === "user") {
      await tx
        .update(chats)
        .set({ title: message.content.slice(0, TITLE_LENGTH) })
        .where(and(eq(chats.id, chatId), isNull(chats.title)));
    }
    return row;
  });
}

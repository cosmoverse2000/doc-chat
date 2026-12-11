import type { Citation } from "@doc-chat/shared";
import { and, asc, desc, eq, isNull } from "drizzle-orm";

import { db } from "../db/client.js";
import { chats, messages } from "../db/schema.js";

export const TITLE_LENGTH = 80;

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

export async function ownsChat(userId: string, chatId: string) {
  const [chat] = await db
    .select({ id: chats.id })
    .from(chats)
    .where(and(eq(chats.id, chatId), eq(chats.userId, userId)));
  return chat !== undefined;
}

// Stores a question and its answer together; undefined when the chat doesn't exist or isn't the
// user's. The first question names the chat.
export async function addExchange(
  userId: string,
  chatId: string,
  question: { content: string; askedAt: Date },
  answer: { content: string; citations: Citation[] },
) {
  return db.transaction(async (tx) => {
    const [chat] = await tx
      .select({ id: chats.id })
      .from(chats)
      .where(and(eq(chats.id, chatId), eq(chats.userId, userId)));
    if (!chat) return undefined;
    await tx.insert(messages).values({
      chatId,
      userId,
      role: "user",
      content: question.content,
      citations: [],
      createdAt: question.askedAt,
    });
    const [reply] = await tx
      .insert(messages)
      .values({ chatId, userId, role: "assistant", ...answer, createdAt: new Date() })
      .returning(messageColumns);
    await tx
      .update(chats)
      .set({ title: question.content.slice(0, TITLE_LENGTH) })
      .where(and(eq(chats.id, chatId), isNull(chats.title)));
    return reply;
  });
}

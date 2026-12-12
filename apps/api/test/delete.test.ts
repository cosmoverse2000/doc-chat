import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";

import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { embedDocuments } from "../src/ai/embed.js";
import { db } from "../src/db/client.js";
import { chunks, documents, documentVersions, messages } from "../src/db/schema.js";
import { env } from "../src/env.js";
import { addExchange, createChat, getChat } from "../src/repos/chats.js";
import { ingestVersion } from "../src/services/ingest.js";
import { newAgent, signUpUser, vec } from "./helpers.js";

vi.mock("../src/jobs/queue.js", () => ({ enqueueIngest: vi.fn() }));
vi.mock("../src/ai/embed.js", () => ({ embedDocuments: vi.fn() }));

type User = Awaited<ReturnType<typeof signUpUser>>;

const storedKeys: string[] = [];

beforeEach(() => {
  vi.mocked(embedDocuments).mockImplementation(async (texts) => texts.map(() => vec(1)));
});

afterAll(async () => {
  await Promise.all(storedKeys.map((k) => rm(join(env.UPLOAD_DIR, k), { force: true })));
});

async function keysOf(documentId: string) {
  const rows = await db
    .select()
    .from(documentVersions)
    .where(eq(documentVersions.documentId, documentId))
    .orderBy(documentVersions.version);
  storedKeys.push(...rows.map((r) => r.fileKey));
  return rows;
}

// A document with a ready v1 (with chunks) and a v2 still processing
async function documentWithTwoVersions(user: User, text: string) {
  const first = await user.agent
    .post("/api/documents")
    .attach("file", Buffer.from(text), { filename: "d.txt", contentType: "text/plain" });
  const documentId = first.body.id as string;
  const [v1] = await keysOf(documentId);
  await ingestVersion(v1!.id);
  await user.agent
    .post(`/api/documents/${documentId}/versions`)
    .attach("file", Buffer.from(`${text} again`), { filename: "d.txt", contentType: "text/plain" });
  return { documentId, versions: await keysOf(documentId) };
}

// One question + answer in a chat, as the chat route stores them (asked just before answered)
// The answer cites the given documents
async function exchange(userId: string, chatId: string, question: string, cited: string[]) {
  const answer = {
    content: `Answer to ${question}`,
    citations: cited.map((documentId, i) => ({
      n: i + 1,
      documentId,
      title: "d.txt",
      page: 1,
      snippet: "secret snippet",
    })),
  };
  const askedAt = new Date();
  await new Promise((resolve) => setTimeout(resolve, 5));
  await addExchange(userId, chatId, { content: question, askedAt }, answer);
}

async function chatContents(userId: string, chatId: string) {
  const rows = await db.select().from(messages).where(eq(messages.chatId, chatId));
  expect(rows.every((r) => r.userId === userId)).toBe(true);
  return rows.map((r) => r.content).sort();
}

describe("DELETE /api/documents/:id", () => {
  it("returns 401 without a session", async () => {
    const res = await newAgent().delete("/api/documents/00000000-0000-4000-8000-000000000000");

    expect(res.status).toBe(401);
  });

  it("returns 404 for another user's document and removes nothing", async () => {
    const a = await signUpUser();
    const b = await signUpUser();
    const { documentId, versions } = await documentWithTwoVersions(a, "Refunds take 5 days.");

    const res = await b.agent.delete(`/api/documents/${documentId}`);

    expect(res.status).toBe(404);
    expect(await db.select().from(documents).where(eq(documents.id, documentId))).toHaveLength(1);
    expect(await db.select().from(chunks).where(eq(chunks.versionId, versions[0]!.id))).toHaveLength(1);
    for (const v of versions) expect(existsSync(join(env.UPLOAD_DIR, v.fileKey))).toBe(true);
  });

  it("removes the document, versions, chunks, files and chat exchanges citing it", async () => {
    const a = await signUpUser();
    const b = await signUpUser();
    const doomed = await documentWithTwoVersions(a, "Refunds take 5 days.");
    const kept = await documentWithTwoVersions(a, "Shipping takes 2 days.");
    const other = await documentWithTwoVersions(b, "Bob's private file.");
    const chat = await createChat(a.userId);
    const bobChat = await createChat(b.userId);
    await exchange(a.userId, chat.id, "refund question", [doomed.documentId]);
    await exchange(a.userId, chat.id, "both question", [kept.documentId, doomed.documentId]);
    await exchange(a.userId, chat.id, "shipping question", [kept.documentId]);
    await exchange(a.userId, chat.id, "refused question", []);
    await exchange(b.userId, bobChat.id, "bob question", [other.documentId]);

    const res = await a.agent.delete(`/api/documents/${doomed.documentId}`);

    expect(res.status).toBe(204);
    expect(await db.select().from(documents).where(eq(documents.id, doomed.documentId))).toEqual([]);
    for (const v of doomed.versions) {
      expect(await db.select().from(documentVersions).where(eq(documentVersions.id, v.id))).toEqual([]);
      expect(await db.select().from(chunks).where(eq(chunks.versionId, v.id))).toEqual([]);
      expect(existsSync(join(env.UPLOAD_DIR, v.fileKey))).toBe(false);
    }
    expect(await chatContents(a.userId, chat.id)).toEqual(
      ["Answer to refused question", "Answer to shipping question", "refused question", "shipping question"].sort(),
    );
    expect((await a.agent.get(`/api/documents/${doomed.documentId}`)).status).toBe(404);
    // The chat was named after the deleted first question; it is renamed from what remains
    expect((await getChat(a.userId, chat.id))?.title).toBe("shipping question");
  });

  it("deletes a chat that was left with no messages, so no deleted question survives as its title", async () => {
    const a = await signUpUser();
    const doomed = await documentWithTwoVersions(a, "Refunds take 5 days.");
    const onlyDoomed = await createChat(a.userId);
    const untouched = await createChat(a.userId);
    await exchange(a.userId, onlyDoomed.id, "refund question", [doomed.documentId]);

    await a.agent.delete(`/api/documents/${doomed.documentId}`);

    const titles = (await a.agent.get("/api/chats")).body.map((c: { id: string }) => c.id);
    expect(titles).not.toContain(onlyDoomed.id);
    expect(titles).toContain(untouched.id);
  });

  it("leaves other documents and other users' data untouched", async () => {
    const a = await signUpUser();
    const b = await signUpUser();
    const doomed = await documentWithTwoVersions(a, "Refunds take 5 days.");
    const kept = await documentWithTwoVersions(a, "Shipping takes 2 days.");
    const other = await documentWithTwoVersions(b, "Bob's private file.");
    const bobChat = await createChat(b.userId);
    await exchange(b.userId, bobChat.id, "bob question", [other.documentId]);

    await a.agent.delete(`/api/documents/${doomed.documentId}`);

    expect(await db.select().from(chunks).where(eq(chunks.versionId, kept.versions[0]!.id))).toHaveLength(1);
    expect(await db.select().from(chunks).where(eq(chunks.versionId, other.versions[0]!.id))).toHaveLength(1);
    for (const v of [...kept.versions, ...other.versions]) {
      expect(existsSync(join(env.UPLOAD_DIR, v.fileKey))).toBe(true);
    }
    expect(await chatContents(b.userId, bobChat.id)).toHaveLength(2);
  });
});

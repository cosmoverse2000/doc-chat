import { and, desc, eq, inArray, max, notExists, type SQL, sql } from "drizzle-orm";

import { db } from "../db/client.js";
import { chats, chunks, documents, documentVersions, messages } from "../db/schema.js";
import type { Chunk } from "../services/chunking.js";
import { TITLE_LENGTH } from "./chats.js";

// Status and flags of the newest version that hasn't failed (a failed re-upload leaves the
// older version serving, so the document isn't shown as failed); the newest one if all failed.
// Null only if a document has no version row. Drizzle leaves columns unqualified in
// single-table selects, so the outer documents.id is named explicitly or it would bind to
// document_versions.id.
const shownVersion = (column: typeof documentVersions.status | typeof documentVersions.flags) => sql`(
  select ${column} from ${documentVersions}
  where ${documentVersions.documentId} = ${documents}.${sql.identifier(documents.id.name)}
  order by (${documentVersions.status} = 'failed'), ${documentVersions.version} desc limit 1
)`;
const latestStatus = shownVersion(documentVersions.status) as SQL<
  "processing" | "ready" | "failed" | null
>;
const latestFlags = sql<string[]>`coalesce(${shownVersion(documentVersions.flags)}, '[]'::jsonb)`;

export async function listDocuments(userId: string) {
  return db
    .select({
      id: documents.id,
      title: documents.title,
      status: latestStatus,
      flags: latestFlags,
      createdAt: documents.createdAt,
    })
    .from(documents)
    .where(eq(documents.userId, userId))
    .orderBy(desc(documents.createdAt));
}

export async function getDocument(userId: string, id: string) {
  const rows = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.userId, userId)))
    .limit(1);
  return rows[0];
}

export async function createDocumentWithVersion(
  userId: string,
  title: string,
  fileKey: string,
) {
  return db.transaction(async (tx) => {
    const [doc] = await tx
      .insert(documents)
      .values({ userId, title })
      .returning();
    if (!doc) throw new Error("document insert failed");
    const [version] = await tx
      .insert(documentVersions)
      .values({ documentId: doc.id, version: 1, fileKey })
      .returning();
    if (!version) throw new Error("version insert failed");
    return { document: doc, version };
  });
}

// Undefined when the document doesn't exist or isn't the user's
export async function addVersion(userId: string, documentId: string, fileKey: string) {
  return db.transaction(async (tx) => {
    const [document] = await tx
      .select()
      .from(documents)
      .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
      .for("update");
    if (!document) return undefined;
    const [latest] = await tx
      .select({ version: max(documentVersions.version) })
      .from(documentVersions)
      .where(eq(documentVersions.documentId, documentId));
    const [version] = await tx
      .insert(documentVersions)
      .values({ documentId, version: (latest?.version ?? 0) + 1, fileKey })
      .returning();
    if (!version) throw new Error("version insert failed");
    return { document, version };
  });
}

// Hard delete in one transaction. Also removes the chat exchanges (answer + the question before
// it) that cite the document, since the answer text is derived from it. Returns the stored file
// keys to remove, or undefined when the document doesn't exist or isn't the user's.
export async function deleteDocument(userId: string, id: string) {
  return db.transaction(async (tx) => {
    const [doc] = await tx
      .select({ id: documents.id })
      .from(documents)
      .where(and(eq(documents.id, id), eq(documents.userId, userId)))
      .for("update");
    if (!doc) return undefined;
    const versions = await tx
      .select({ fileKey: documentVersions.fileKey })
      .from(documentVersions)
      .where(eq(documentVersions.documentId, id));
    const removed = await tx.execute<{ chat_id: string }>(sql`
      with cited as (
        select id, chat_id, created_at from messages
        where user_id = ${userId} and role = 'assistant'
          and citations @> ${JSON.stringify([{ documentId: id }])}::jsonb
      )
      delete from messages
      where id in (select id from cited)
         or id in (
           select (
             select q.id from messages q
             where q.chat_id = c.chat_id and q.role = 'user' and q.created_at < c.created_at
             order by q.created_at desc limit 1
           ) from cited c
         )
      returning chat_id
    `);
    // A chat is named after its first question, which may just have been deleted: drop chats left
    // empty and rename the rest from their first remaining question
    const chatIds = [...new Set(removed.rows.map((r) => r.chat_id))];
    if (chatIds.length > 0) {
      const affected = and(eq(chats.userId, userId), inArray(chats.id, chatIds));
      await tx
        .delete(chats)
        .where(
          and(affected, notExists(tx.select().from(messages).where(eq(messages.chatId, chats.id)))),
        );
      await tx
        .update(chats)
        .set({
          title: sql`(
            select left(${messages.content}, ${TITLE_LENGTH}) from ${messages}
            where ${messages.chatId} = ${chats}.${sql.identifier(chats.id.name)}
              and ${messages.role} = 'user'
            order by ${messages.createdAt} limit 1
          )`,
        })
        .where(affected);
    }
    await tx.delete(documents).where(eq(documents.id, id));
    return versions.map((v) => v.fileKey);
  });
}

// Worker-only: keyed by the job's versionId; the owner comes from the DB, never from input
export async function getVersionForIngest(versionId: string) {
  const rows = await db
    .select({
      id: documentVersions.id,
      documentId: documentVersions.documentId,
      version: documentVersions.version,
      fileKey: documentVersions.fileKey,
      userId: documents.userId,
    })
    .from(documentVersions)
    .innerJoin(documents, eq(documents.id, documentVersions.documentId))
    .where(eq(documentVersions.id, versionId))
    .limit(1);
  return rows[0];
}

// Returns the stored files that are no longer needed: the replaced version's, or this one's if a
// newer version already became current while it was processing.
export async function saveIngestedVersion(
  version: { id: string; userId: string; documentId: string; version: number; fileKey: string },
  pageCount: number,
  items: { chunk: Chunk; embedding: number[] }[],
  flags: string[],
): Promise<string[]> {
  return db.transaction(async (tx) => {
    // A retried job replaces earlier chunks instead of duplicating them
    await tx.delete(chunks).where(eq(chunks.versionId, version.id));
    // Locks the current row so two versions of one document can't flip at once
    const [current] = await tx
      .select({
        id: documentVersions.id,
        version: documentVersions.version,
        fileKey: documentVersions.fileKey,
      })
      .from(documentVersions)
      .where(
        and(eq(documentVersions.documentId, version.documentId), eq(documentVersions.isCurrent, true)),
      )
      .for("update");
    const stale = current !== undefined && current.version > version.version;
    const replaced = current && current.id !== version.id && !stale ? current : undefined;

    if (replaced) {
      await tx
        .update(documentVersions)
        .set({ isCurrent: false })
        .where(eq(documentVersions.id, replaced.id));
      await tx.delete(chunks).where(eq(chunks.versionId, replaced.id));
    }
    if (!stale && items.length) {
      await tx.insert(chunks).values(
        items.map(({ chunk, embedding }) => ({
          versionId: version.id,
          userId: version.userId,
          ...chunk,
          embedding,
        })),
      );
    }
    await tx
      .update(documentVersions)
      .set({ status: "ready", isCurrent: !stale, pageCount, flags })
      .where(eq(documentVersions.id, version.id));
    if (stale) return [version.fileKey];
    return replaced ? [replaced.fileKey] : [];
  });
}

export async function markVersionFailed(versionId: string) {
  await db
    .update(documentVersions)
    .set({ status: "failed" })
    .where(eq(documentVersions.id, versionId));
}

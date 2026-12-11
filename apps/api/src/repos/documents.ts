import { and, desc, eq, sql } from "drizzle-orm";

import { db } from "../db/client.js";
import { chunks, documents, documentVersions } from "../db/schema.js";
import type { Chunk } from "../services/chunking.js";

// Status of the newest version; null only if a document has no version row.
// Drizzle leaves columns unqualified in single-table selects, so the outer
// documents.id is named explicitly or it would bind to document_versions.id.
const latestStatus = sql<"processing" | "ready" | "failed" | null>`(
  select ${documentVersions.status} from ${documentVersions}
  where ${documentVersions.documentId} = ${documents}.${sql.identifier(documents.id.name)}
  order by ${documentVersions.version} desc limit 1
)`;

export async function listDocuments(userId: string) {
  return db
    .select({
      id: documents.id,
      title: documents.title,
      status: latestStatus,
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

// Worker-only: keyed by the job's versionId; the owner comes from the DB, never from input
export async function getVersionForIngest(versionId: string) {
  const rows = await db
    .select({
      id: documentVersions.id,
      fileKey: documentVersions.fileKey,
      userId: documents.userId,
    })
    .from(documentVersions)
    .innerJoin(documents, eq(documents.id, documentVersions.documentId))
    .where(eq(documentVersions.id, versionId))
    .limit(1);
  return rows[0];
}

export async function saveIngestedVersion(
  version: { id: string; userId: string },
  pageCount: number,
  items: { chunk: Chunk; embedding: number[] }[],
) {
  await db.transaction(async (tx) => {
    // A retried job replaces earlier chunks instead of duplicating them
    await tx.delete(chunks).where(eq(chunks.versionId, version.id));
    if (items.length) {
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
      .set({ status: "ready", isCurrent: true, pageCount })
      .where(eq(documentVersions.id, version.id));
  });
}

export async function markVersionFailed(versionId: string) {
  await db
    .update(documentVersions)
    .set({ status: "failed" })
    .where(eq(documentVersions.id, versionId));
}

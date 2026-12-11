import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { embedDocuments } from "../src/ai/embed.js";
import { parsePdf } from "../src/ai/parse.js";
import { db } from "../src/db/client.js";
import { chunks, documentVersions, EMBEDDING_DIMENSIONS } from "../src/db/schema.js";
import { env } from "../src/env.js";
import { createDocumentWithVersion } from "../src/repos/documents.js";
import { ingestVersion } from "../src/services/ingest.js";
import { signUpUser } from "./helpers.js";

vi.mock("../src/ai/parse.js", () => ({ parsePdf: vi.fn() }));
vi.mock("../src/ai/embed.js", () => ({ embedDocuments: vi.fn() }));

const TABLE = "| Plan | Price |\n| --- | --- |\n| Basic | 10 |\n| Pro | 20 |";
const storedKeys: string[] = [];

beforeEach(() => {
  vi.mocked(parsePdf).mockReset();
  vi.mocked(embedDocuments).mockReset();
  vi.mocked(embedDocuments).mockImplementation(async (texts) =>
    texts.map(() => Array.from({ length: EMBEDDING_DIMENSIONS }, () => 0.01)),
  );
});

afterAll(async () => {
  await Promise.all(storedKeys.map((k) => rm(join(env.UPLOAD_DIR, k), { force: true })));
});

async function uploaded(ext: ".pdf" | ".txt", body: string) {
  const { userId } = await signUpUser();
  const fileKey = `${randomUUID()}${ext}`;
  await mkdir(env.UPLOAD_DIR, { recursive: true });
  await writeFile(join(env.UPLOAD_DIR, fileKey), body);
  storedKeys.push(fileKey);
  const { version } = await createDocumentWithVersion(userId, `doc${ext}`, fileKey);
  return { userId, fileKey, versionId: version.id };
}

async function stateOf(versionId: string) {
  const [version] = await db
    .select()
    .from(documentVersions)
    .where(eq(documentVersions.id, versionId));
  const rows = await db.select().from(chunks).where(eq(chunks.versionId, versionId));
  return { version, rows };
}

describe("ingestVersion", () => {
  it("parses a PDF per page, stores embedded chunks and marks the version ready and current", async () => {
    const { userId, fileKey, versionId } = await uploaded(".pdf", "%PDF-1.7 stub");
    vi.mocked(parsePdf).mockResolvedValue([
      { page: 1, markdown: "# Pricing\n\nPlans are billed monthly." },
      { page: 2, markdown: TABLE },
    ]);

    await ingestVersion(versionId);

    const { version, rows } = await stateOf(versionId);
    expect(parsePdf).toHaveBeenCalledWith(join(env.UPLOAD_DIR, fileKey));
    expect(version).toMatchObject({ status: "ready", isCurrent: true, pageCount: 2 });
    expect(rows.map((r) => [r.page, r.heading, r.content]).sort()).toEqual([
      [1, "Pricing", "Plans are billed monthly."],
      [2, "Pricing", TABLE],
    ]);
    for (const r of rows) {
      expect(r.userId).toBe(userId);
      expect(r.embedding).toHaveLength(EMBEDDING_DIMENSIONS);
    }
  });

  it("reads a TXT file as page 1 without calling the parser", async () => {
    const { versionId } = await uploaded(".txt", "Refunds take 5 days.");

    await ingestVersion(versionId);

    const { version, rows } = await stateOf(versionId);
    expect(parsePdf).not.toHaveBeenCalled();
    expect(version).toMatchObject({ status: "ready", pageCount: 1 });
    expect(rows.map((r) => [r.page, r.content])).toEqual([[1, "Refunds take 5 days."]]);
  });

  it("marks the version failed with no chunks when parsing throws, and rethrows for retry", async () => {
    const { versionId } = await uploaded(".pdf", "%PDF-1.7 stub");
    vi.mocked(parsePdf).mockRejectedValue(new Error("LlamaParse down"));

    await expect(ingestVersion(versionId)).rejects.toThrow("LlamaParse down");

    const { version, rows } = await stateOf(versionId);
    expect(version).toMatchObject({ status: "failed", isCurrent: false });
    expect(rows).toEqual([]);
  });

  it("keeps the version processing when a failed attempt will be retried", async () => {
    const { versionId } = await uploaded(".pdf", "%PDF-1.7 stub");
    vi.mocked(parsePdf).mockRejectedValue(new Error("LlamaParse timeout"));

    await expect(ingestVersion(versionId, false)).rejects.toThrow("LlamaParse timeout");

    expect((await stateOf(versionId)).version).toMatchObject({ status: "processing" });
  });

  it("does not duplicate chunks when a job runs twice", async () => {
    const { versionId } = await uploaded(".txt", "Only one chunk.");

    await ingestVersion(versionId);
    await ingestVersion(versionId);

    expect((await stateOf(versionId)).rows).toHaveLength(1);
  });
});

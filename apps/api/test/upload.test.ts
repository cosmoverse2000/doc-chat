import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";

import { documentSchema } from "@doc-chat/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "../src/db/client.js";
import { documentVersions } from "../src/db/schema.js";
import { env } from "../src/env.js";
import { enqueueIngest } from "../src/jobs/queue.js";
import { newAgent, signUpUser } from "./helpers.js";

// The queue is infrastructure, not under test here; ingest.test.ts covers the job
vi.mock("../src/jobs/queue.js", () => ({ enqueueIngest: vi.fn() }));

const storedKeys: string[] = [];

afterAll(async () => {
  await Promise.all(storedKeys.map((k) => rm(join(env.UPLOAD_DIR, k), { force: true })));
});

beforeEach(() => vi.mocked(enqueueIngest).mockClear());

async function versionOf(documentId: string) {
  const rows = await db
    .select()
    .from(documentVersions)
    .where(eq(documentVersions.documentId, documentId));
  return rows[0];
}

describe("POST /api/documents", () => {
  it("returns 401 without a session", async () => {
    const res = await newAgent()
      .post("/api/documents")
      .attach("file", Buffer.from("hello"), { filename: "a.txt", contentType: "text/plain" });

    expect(res.status).toBe(401);
  });

  it("stores the file under a random key and returns 202 processing", async () => {
    const a = await signUpUser();
    const res = await a.agent
      .post("/api/documents")
      .attach("file", Buffer.from("Refunds take 5 days."), {
        filename: "../../etc/passwd notes.txt",
        contentType: "text/plain",
      });

    expect(res.status).toBe(202);
    // busboy keeps only the basename of the client filename
    expect(res.body).toMatchObject({ title: "passwd notes.txt", status: "processing" });

    const version = await versionOf(res.body.id);
    if (!version) throw new Error("no version row");
    storedKeys.push(version.fileKey);
    expect(version.fileKey).toMatch(/^[0-9a-f-]{36}\.txt$/);
    expect(existsSync(join(env.UPLOAD_DIR, version.fileKey))).toBe(true);
    expect(version).toMatchObject({ version: 1, status: "processing", isCurrent: false });
    expect(enqueueIngest).toHaveBeenCalledWith(version.id);

    const list = await a.agent.get("/api/documents");
    expect(list.body).toMatchObject([{ id: res.body.id, status: "processing" }]);
  });

  it("returns a body the web client's shared schema accepts", async () => {
    const a = await signUpUser();
    const res = await a.agent
      .post("/api/documents")
      .attach("file", Buffer.from("Hello"), { filename: "s.txt", contentType: "text/plain" });
    const version = await versionOf(res.body.id);
    if (version) storedKeys.push(version.fileKey);

    expect(documentSchema.safeParse(res.body).success).toBe(true);
  });

  it("hides the upload from another user", async () => {
    const a = await signUpUser();
    const b = await signUpUser();
    const res = await a.agent
      .post("/api/documents")
      .attach("file", Buffer.from("# Secret"), { filename: "s.md", contentType: "text/markdown" });
    const version = await versionOf(res.body.id);
    if (version) storedKeys.push(version.fileKey);

    expect((await b.agent.get(`/api/documents/${res.body.id}`)).status).toBe(404);
    expect((await b.agent.get("/api/documents")).body).toEqual([]);
  });

  it("rejects a type that isn't PDF, TXT or MD with 415", async () => {
    const a = await signUpUser();
    const res = await a.agent
      .post("/api/documents")
      .attach("file", Buffer.from("png"), { filename: "x.png", contentType: "image/png" });

    expect(res.status).toBe(415);
    expect(enqueueIngest).not.toHaveBeenCalled();
  });

  it("rejects a .pdf whose bytes aren't a PDF with 415 and creates no document", async () => {
    const a = await signUpUser();
    const res = await a.agent
      .post("/api/documents")
      .attach("file", Buffer.from("not really a pdf"), {
        filename: "fake.pdf",
        contentType: "application/pdf",
      });

    expect(res.status).toBe(415);
    expect((await a.agent.get("/api/documents")).body).toEqual([]);
    expect(enqueueIngest).not.toHaveBeenCalled();
  });

  it("rejects a file over the size limit with 413", async () => {
    const a = await signUpUser();
    const big = Buffer.alloc(env.MAX_UPLOAD_MB * 1024 * 1024 + 1, "a");
    const res = await a.agent
      .post("/api/documents")
      .attach("file", big, { filename: "big.txt", contentType: "text/plain" });

    expect(res.status).toBe(413);
    expect((await a.agent.get("/api/documents")).body).toEqual([]);
  });

  it("accepts a .md sent as application/octet-stream by its extension", async () => {
    const a = await signUpUser();
    const res = await a.agent
      .post("/api/documents")
      .attach("file", Buffer.from("# Notes"), {
        filename: "notes.md",
        contentType: "application/octet-stream",
      });

    expect(res.status).toBe(202);
    const version = await versionOf(res.body.id);
    if (version) storedKeys.push(version.fileKey);
    expect(version?.fileKey).toMatch(/\.md$/);
  });

  it("still rejects a generic type with an unsupported extension", async () => {
    const a = await signUpUser();
    const res = await a.agent
      .post("/api/documents")
      .attach("file", Buffer.from("MZ"), {
        filename: "setup.exe",
        contentType: "application/octet-stream",
      });

    expect(res.status).toBe(415);
  });

  it("keeps a UTF-8 filename as the title", async () => {
    const a = await signUpUser();
    const res = await a.agent
      .post("/api/documents")
      .attach("file", Buffer.from("text"), { filename: "契約書.txt", contentType: "text/plain" });

    expect(res.body.title).toBe("契約書.txt");
    const version = await versionOf(res.body.id);
    if (version) storedKeys.push(version.fileKey);
  });

  it("marks the document failed (not stuck processing) when queueing fails", async () => {
    const a = await signUpUser();
    vi.mocked(enqueueIngest).mockRejectedValueOnce(new Error("queue down"));
    const res = await a.agent
      .post("/api/documents")
      .attach("file", Buffer.from("text"), { filename: "q.txt", contentType: "text/plain" });

    expect(res.status).toBe(500);
    const list = await a.agent.get("/api/documents");
    expect(list.body).toMatchObject([{ status: "failed" }]);
    const version = await versionOf(list.body[0].id);
    if (version) storedKeys.push(version.fileKey);
  });

  it("returns 400 when no file is sent", async () => {
    const a = await signUpUser();
    const res = await a.agent.post("/api/documents");

    expect(res.status).toBe(400);
  });
});

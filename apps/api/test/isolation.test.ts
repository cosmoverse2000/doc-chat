import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import { db } from "../src/db/client.js";
import { documents } from "../src/db/schema.js";
import { signUpUser } from "./helpers.js";

async function insertDocument(userId: string, title: string) {
  const rows = await db
    .insert(documents)
    .values({ userId, title })
    .returning({ id: documents.id });
  if (!rows[0]) throw new Error("insert failed");
  return rows[0].id;
}

describe("cross-user isolation", () => {
  it("returns 404 (not 403) for another user's document", async () => {
    const a = await signUpUser();
    const b = await signUpUser();
    const docId = await insertDocument(a.userId, "A's secret");

    const own = await a.agent.get(`/api/documents/${docId}`);
    const foreign = await b.agent.get(`/api/documents/${docId}`);
    const missing = await b.agent.get(`/api/documents/${randomUUID()}`);

    expect(own.status).toBe(200);
    expect(own.body.title).toBe("A's secret");
    expect(foreign.status).toBe(404);
    expect(foreign.body).toEqual(missing.body);
    expect(missing.status).toBe(404);
  });

  it("lists only the caller's documents", async () => {
    const a = await signUpUser();
    const b = await signUpUser();
    await insertDocument(a.userId, "A's doc");

    const listA = await a.agent.get("/api/documents");
    const listB = await b.agent.get("/api/documents");

    expect(listA.body.map((d: { title: string }) => d.title)).toEqual([
      "A's doc",
    ]);
    expect(listB.body).toEqual([]);
  });
});

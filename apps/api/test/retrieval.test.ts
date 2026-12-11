import { beforeAll, describe, expect, it } from "vitest";

import { searchChunks } from "../src/repos/chunks.js";
import { seedDocument, signUpUser, vec } from "./helpers.js";

const QUERY = "What is the refund for INV-7731?";
const QUERY_VEC = vec(1);

let userA: string;

beforeAll(async () => {
  userA = (await signUpUser()).userId;
  const userB = (await signUpUser()).userId;
  await seedDocument(userA, "Billing", [
    { content: "Payments are processed within five days.", embedding: vec(1) },
    { content: "Invoice INV-7731 refund was approved.", embedding: vec(1, 2) },
    { content: "Ledger line INV-7731.", embedding: vec(-1) },
    ...[3, 4, 5, 6, 7].map((axis) => ({
      content: `Filler paragraph number ${axis}.`,
      embedding: vec(1, axis, axis + 10, axis + 20),
    })),
    { content: "Old version: INV-7731 refund denied.", embedding: vec(1), current: false },
  ]);
  await seedDocument(userB, "Other user", [
    { content: "Secret INV-7731 refund for user B.", embedding: vec(1) },
  ]);
});

async function search(limit = 3) {
  return searchChunks(userA, QUERY, QUERY_VEC, limit);
}

describe("searchChunks", () => {
  it("never returns another user's chunks", async () => {
    const rows = await search(20);
    expect(rows).toHaveLength(8);
    expect(rows.some((r) => r.content.includes("user B"))).toBe(false);
  });

  it("only searches the current version of a document", async () => {
    const rows = await search(20);
    expect(rows).toHaveLength(8);
    expect(rows.some((r) => r.content.startsWith("Old version"))).toBe(false);
  });

  it("finds a chunk that matches only by exact keyword despite a distant embedding", async () => {
    const rows = await search();
    expect(rows.map((r) => r.content)).toContain("Ledger line INV-7731.");
  });

  it("finds a chunk that matches only by vector similarity", async () => {
    const rows = await search();
    expect(rows.map((r) => r.content)).toContain("Payments are processed within five days.");
  });

  it("ranks a chunk found by both vector and keyword search first (RRF)", async () => {
    const [first] = await search();
    expect(first).toMatchObject({
      content: "Invoice INV-7731 refund was approved.",
      title: "Billing",
      page: 2,
    });
  });
});

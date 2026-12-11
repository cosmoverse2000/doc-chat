import { randomUUID } from "node:crypto";

import { inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll } from "vitest";

import { createApp } from "../src/app.js";
import { db } from "../src/db/client.js";
import {
  chunks,
  documents,
  documentVersions,
  EMBEDDING_DIMENSIONS,
  user,
} from "../src/db/schema.js";
import { env } from "../src/env.js";

export const PASSWORD = "password1234";

const createdUserIds: string[] = [];

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await db.delete(user).where(inArray(user.id, createdUserIds));
  }
});

export function newAgent() {
  return request.agent(createApp()).set("Origin", env.WEB_ORIGIN);
}

export async function signUpUser() {
  const email = `${randomUUID()}@test.local`;
  const agent = newAgent();
  const res = await agent
    .post("/api/auth/sign-up/email")
    .send({ name: "Test User", email, password: PASSWORD });
  const userId = res.body.user.id as string;
  createdUserIds.push(userId);
  return { agent, userId, email };
}

// Unit vector along the given axes (a negative axis points the other way)
export function vec(...axes: number[]) {
  const v = Array.from({ length: EMBEDDING_DIMENSIONS }, () => 0);
  for (const a of axes) v[Math.abs(a)] = Math.sign(a);
  const norm = Math.sqrt(axes.length);
  return v.map((x) => x / norm);
}

type Seed = { content: string; embedding?: number[]; current?: boolean };

// A ready document with an old (v1) and a current (v2) version; chunk i is on page i + 1
export async function seedDocument(userId: string, title: string, items: Seed[]) {
  const [doc] = await db.insert(documents).values({ userId, title }).returning();
  if (!doc) throw new Error("seed failed");
  const versionIds: Record<string, string> = {};
  for (const isCurrent of [false, true]) {
    const [v] = await db
      .insert(documentVersions)
      .values({
        documentId: doc.id,
        version: isCurrent ? 2 : 1,
        isCurrent,
        status: "ready",
        fileKey: `${randomUUID()}.txt`,
      })
      .returning();
    if (!v) throw new Error("seed failed");
    versionIds[String(isCurrent)] = v.id;
  }
  await db.insert(chunks).values(
    items.map((s, i) => ({
      versionId: versionIds[String(s.current ?? true)]!,
      userId,
      page: i + 1,
      content: s.content,
      embedding: s.embedding ?? vec(1),
    })),
  );
  return doc.id;
}

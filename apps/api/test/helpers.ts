import { randomUUID } from "node:crypto";

import { inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll } from "vitest";

import { createApp } from "../src/app.js";
import { db } from "../src/db/client.js";
import { user } from "../src/db/schema.js";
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

import { describe, expect, it } from "vitest";

import { newAgent, PASSWORD, signUpUser } from "./helpers.js";

describe("auth", () => {
  it("signs up, signs out and signs in again", async () => {
    const { agent, email } = await signUpUser();

    const signedUp = await agent.get("/api/documents");
    expect(signedUp.status).toBe(200);

    await agent.post("/api/auth/sign-out").send({});
    const signedOut = await agent.get("/api/documents");
    expect(signedOut.status).toBe(401);

    const signedIn = await agent
      .post("/api/auth/sign-in/email")
      .send({ email, password: PASSWORD });
    expect(signedIn.status).toBe(200);
    expect((await agent.get("/api/documents")).status).toBe(200);
  });

  it("rejects a wrong password", async () => {
    const { email } = await signUpUser();

    const res = await newAgent()
      .post("/api/auth/sign-in/email")
      .send({ email, password: "wrong-password" });

    expect(res.status).toBe(401);
  });

  it("returns 401 on protected routes without a session", async () => {
    const res = await newAgent().get("/api/documents");

    expect(res.status).toBe(401);
  });
});

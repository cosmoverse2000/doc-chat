import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { embedQuery } from "../src/ai/embed.js";
import { generateAnswer } from "../src/ai/llm.js";
import { rerank } from "../src/ai/rerank.js";
import { AppError } from "../src/middleware/errors.js";
import { REFUSAL } from "../src/services/answer.js";
import { newAgent, seedDocument, signUpUser, vec } from "./helpers.js";

vi.mock("../src/ai/embed.js", () => ({ embedQuery: vi.fn() }));
vi.mock("../src/ai/rerank.js", () => ({ rerank: vi.fn() }));
vi.mock("../src/ai/llm.js", () => ({ generateAnswer: vi.fn() }));

const BUSY = "The answer service is busy, try again shortly";

type Agent =Awaited<ReturnType<typeof signUpUser>>["agent"];

let owner: Agent;
let documentId: string;

beforeAll(async () => {
  const signedUp = await signUpUser();
  owner = signedUp.agent;
  documentId = await seedDocument(signedUp.userId, "Policy.pdf", [
    { content: "Refunds take 5 days." },
  ]);
});

beforeEach(() => {
  vi.mocked(embedQuery).mockReset().mockResolvedValue(vec(1));
  vi.mocked(rerank).mockReset().mockResolvedValue([{ index: 0, score: 0.99 }]);
  vi.mocked(generateAnswer)
    .mockReset()
    .mockResolvedValue({ found: true, answer: "Refunds take 5 days [1]." });
});

async function newChat(agent: Agent = owner) {
  const res = await agent.post("/api/chats").expect(201);
  return res.body.id as string;
}

describe("chats", () => {
  it("returns 401 without a session", async () => {
    await newAgent().get("/api/chats").expect(401);
    await newAgent().post("/api/chats").expect(401);
  });

  it("creates a chat and lists it", async () => {
    const id = await newChat();
    const res = await owner.get("/api/chats").expect(200);
    expect(res.body.map((c: { id: string }) => c.id)).toContain(id);
  });

  it("answers a question with citations and stores both messages", async () => {
    const id = await newChat();
    const citation = { n: 1, documentId, title: "Policy.pdf", page: 1, snippet: "Refunds take 5 days." };

    const res = await owner
      .post(`/api/chats/${id}/messages`)
      .send({ content: "How long do refunds take?" })
      .expect(201);

    expect(res.body).toMatchObject({
      role: "assistant",
      content: "Refunds take 5 days [1].",
      citations: [citation],
    });
    const chat = await owner.get(`/api/chats/${id}`).expect(200);
    expect(chat.body.title).toBe("How long do refunds take?");
    expect(chat.body.messages).toMatchObject([
      { role: "user", content: "How long do refunds take?", citations: [] },
      { role: "assistant", content: "Refunds take 5 days [1].", citations: [citation] },
    ]);
  });

  it("stores a refusal as an assistant message without citations", async () => {
    vi.mocked(rerank).mockResolvedValue([{ index: 0, score: 0 }]);
    const id = await newChat();

    const res = await owner
      .post(`/api/chats/${id}/messages`)
      .send({ content: "What is the CEO's salary?" })
      .expect(201);

    expect(res.body).toMatchObject({ role: "assistant", content: REFUSAL, citations: [] });
  });

  it("stores nothing when answering fails, so a retry doesn't duplicate the question", async () => {
    vi.mocked(generateAnswer).mockRejectedValue(new Error("Gemini request failed"));
    const id = await newChat();

    await owner.post(`/api/chats/${id}/messages`).send({ content: "Refunds?" }).expect(500);

    const chat = await owner.get(`/api/chats/${id}`).expect(200);
    expect(chat.body.messages).toEqual([]);
    expect(chat.body.title).toBeNull();
  });

  it("returns a JSON 500 and logs the error name and status, not the question", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(embedQuery).mockRejectedValue(
      Object.assign(new TypeError("fetch failed"), { status: 502 }),
    );
    const id = await newChat();

    const res = await owner
      .post(`/api/chats/${id}/messages`)
      .send({ content: "SECRET-QUESTION" })
      .expect(500);

    expect(res.body).toEqual({ error: "Internal server error" });
    expect(log).toHaveBeenCalledWith("TypeError (502): fetch failed");
    expect(JSON.stringify(log.mock.calls)).not.toContain("SECRET-QUESTION");
    log.mockRestore();
  });

  it("returns a retryable 503 and stores nothing when a provider is busy or timed out", async () => {
    const id = await newChat();
    for (const stub of [vi.mocked(embedQuery), vi.mocked(rerank), vi.mocked(generateAnswer)]) {
      stub.mockRejectedValueOnce(new AppError(503, BUSY));

      const res = await owner.post(`/api/chats/${id}/messages`).send({ content: "Refunds?" });

      expect(res.status).toBe(503);
      expect(res.body).toEqual({ error: BUSY });
    }
    const chat = await owner.get(`/api/chats/${id}`).expect(200);
    expect(chat.body.messages).toEqual([]);
  });

  it("rejects an empty question with 400", async () => {
    const id = await newChat();
    await owner.post(`/api/chats/${id}/messages`).send({ content: "  " }).expect(400);
  });

  it("returns 404 for another user's chat and never answers in it", async () => {
    const id = await newChat();
    const { agent: intruder } = await signUpUser();

    await intruder.get(`/api/chats/${id}`).expect(404);
    await intruder.post(`/api/chats/${id}/messages`).send({ content: "Refunds?" }).expect(404);
    expect(embedQuery).not.toHaveBeenCalled();
    expect((await intruder.get("/api/chats").expect(200)).body).toEqual([]);
    expect((await owner.get(`/api/chats/${id}`).expect(200)).body.messages).toEqual([]);
  });
});

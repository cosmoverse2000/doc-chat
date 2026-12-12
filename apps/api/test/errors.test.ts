import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { rethrowIfRateLimited } from "../src/middleware/errors.js";

describe("error middleware", () => {
  it("returns 400, not 500, for malformed JSON", async () => {
    const res = await request(createApp())
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send("{bad");

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Bad Request" });
  });

  it("turns a Gemini or Voyage 429 or 503 into a 503 the client can retry", () => {
    for (const err of [{ status: 429 }, { statusCode: 429 }, { status: 503 }, { statusCode: 503 }]) {
      expect(() => rethrowIfRateLimited(err)).toThrow(
        expect.objectContaining({ status: 503 }),
      );
    }
    class VoyageAITimeoutError extends Error {}
    class APIConnectionTimeoutError extends Error {}
    for (const err of [new VoyageAITimeoutError("t"), new APIConnectionTimeoutError("t")]) {
      expect(() => rethrowIfRateLimited(err)).toThrow(expect.objectContaining({ status: 503 }));
    }
    expect(() => rethrowIfRateLimited({ statusCode: 500 })).not.toThrow();
    expect(() => rethrowIfRateLimited(new Error("boom"))).not.toThrow();
  });
});

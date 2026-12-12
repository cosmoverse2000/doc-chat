import request from "supertest";
import { describe, expect, it, vi } from "vitest";

import { createApp } from "../src/app.js";
import { rethrowIfRateLimited } from "../src/middleware/errors.js";

const STAGE = "voyage-rerank";

class VoyageAITimeoutError extends Error {}
class APIConnectionTimeoutError extends Error {}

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
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const err of [{ status: 429 }, { statusCode: 429 }, { status: 503 }, { statusCode: 503 }]) {
      expect(() => rethrowIfRateLimited(err, STAGE)).toThrow(
        expect.objectContaining({ status: 503 }),
      );
    }
    for (const err of [new VoyageAITimeoutError("t"), new APIConnectionTimeoutError("t")]) {
      expect(() => rethrowIfRateLimited(err, STAGE)).toThrow(
        expect.objectContaining({ status: 503 }),
      );
    }
    expect(() => rethrowIfRateLimited({ statusCode: 500 }, STAGE)).not.toThrow();
    expect(() => rethrowIfRateLimited(new Error("boom"), STAGE)).not.toThrow();
  });

  it("logs the stage and kind of every provider failure, never the message", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("quoted document text SECRET");
    const cases: [unknown, string][] = [
      [new VoyageAITimeoutError("t"), "kind=timeout status=- error=VoyageAITimeoutError"],
      [Object.assign(new Error(secret.message), { status: 429 }), "kind=rate-limit status=429 error=Error"],
      [secret, "kind=error status=- error=Error"],
    ];
    for (const [err, expected] of cases) {
      log.mockClear();
      try {
        rethrowIfRateLimited(err, STAGE);
      } catch {
        // the 503 is covered above
      }
      expect(log).toHaveBeenCalledExactlyOnceWith(`provider failed stage=${STAGE} ${expected}`);
    }
    expect(JSON.stringify(log.mock.calls)).not.toContain("SECRET");
  });
});

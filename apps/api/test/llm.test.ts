import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { generateAnswer } from "../src/ai/llm.js";
import { env } from "../src/env.js";
import { AppError } from "../src/middleware/errors.js";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

const OK = { output_text: '{"found":true,"answer":"Yes [1]."}' };

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    interactions = { create };
  },
}));

describe("generateAnswer", () => {
  it("rejects a non-JSON reply without quoting the reply in the error", async () => {
    create.mockResolvedValue({ output_text: "The secret code is INDIGO-9042-K" });

    const err = await generateAnswer("system", "prompt").catch((e: unknown) => e);

    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe("Gemini returned an answer in the wrong shape");
  });

  it("bounds the call to a 60s budget with no SDK retries", async () => {
    create.mockResolvedValue(OK);

    await generateAnswer("system", "prompt");

    const options = create.mock.calls[0]![1] as { timeout: number; maxRetries: number };
    expect(options.maxRetries).toBe(0);
    expect(options.timeout).toBeGreaterThan(59_000);
    expect(options.timeout).toBeLessThanOrEqual(60_000);
  });

  it("turns a 429 or a client-side timeout into a retryable 503, logged under its stage", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    class APIConnectionTimeoutError extends Error {}
    for (const failure of [Object.assign(new Error("quota"), { status: 429 }), new APIConnectionTimeoutError()]) {
      create.mockRejectedValue(failure);

      const err = await generateAnswer("system", "prompt").catch((e: unknown) => e);

      expect(err).toBeInstanceOf(AppError);
      expect(err).toMatchObject({ status: 503 });
      expect(log).toHaveBeenLastCalledWith(expect.stringContaining("stage=gemini-answer:"));
    }
  });
});

describe("generateAnswer model fallback", () => {
  const overloaded = (status: number) => Object.assign(new Error("overloaded"), { status });
  const modelsTried = () => create.mock.calls.map(([params]) => (params as { model: string }).model);

  beforeEach(() => {
    create.mockReset();
    env.GEMINI_FALLBACK_MODELS = ["fallback-1", "fallback-2"];
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    env.GEMINI_FALLBACK_MODELS = [];
  });

  it("answers from the next model when one is overloaded, rate-limited or unknown", async () => {
    create
      .mockRejectedValueOnce(overloaded(503))
      .mockRejectedValueOnce(overloaded(429))
      .mockResolvedValueOnce(OK);

    await expect(generateAnswer("system", "prompt")).resolves.toEqual({ found: true, answer: "Yes [1]." });
    expect(modelsTried()).toEqual([env.GEMINI_MODEL, "fallback-1", "fallback-2"]);

    create.mockReset().mockRejectedValueOnce(overloaded(404)).mockResolvedValueOnce(OK);
    await generateAnswer("system", "prompt");
    expect(modelsTried()).toEqual([env.GEMINI_MODEL, "fallback-1"]);
  });

  it("gives the retryable 503 when every model is overloaded", async () => {
    create.mockRejectedValue(overloaded(503));

    const err = await generateAnswer("system", "prompt").catch((e: unknown) => e);

    expect(err).toMatchObject({ status: 503 });
    expect(modelsTried()).toHaveLength(3);
  });

  it("does not try another model after a timeout or a bad request", async () => {
    class APIConnectionTimeoutError extends Error {}
    create.mockRejectedValueOnce(new APIConnectionTimeoutError());
    await expect(generateAnswer("system", "prompt")).rejects.toMatchObject({ status: 503 });
    expect(create).toHaveBeenCalledTimes(1);

    create.mockReset().mockRejectedValueOnce(overloaded(400));
    await expect(generateAnswer("system", "prompt")).rejects.toThrow("Gemini request failed (400)");
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("shares one budget, so later attempts never get a longer timeout", async () => {
    create.mockRejectedValueOnce(overloaded(503)).mockResolvedValueOnce(OK);

    await generateAnswer("system", "prompt");

    const [first, second] = create.mock.calls.map(([, options]) => (options as { timeout: number }).timeout);
    expect(second!).toBeLessThanOrEqual(first!);
  });
});

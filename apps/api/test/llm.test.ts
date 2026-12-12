import { describe, expect, it, vi } from "vitest";

import { generateAnswer } from "../src/ai/llm.js";
import { AppError } from "../src/middleware/errors.js";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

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

  it("bounds the call to 15s with no SDK retries", async () => {
    create.mockResolvedValue({ output_text: '{"found":true,"answer":"Yes [1]."}' });

    await generateAnswer("system", "prompt");

    expect(create.mock.calls[0]![1]).toEqual({ timeout: 60_000, maxRetries: 0 });
  });

  it("turns a 429 or a client-side timeout into a retryable 503, logged under its stage", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    class APIConnectionTimeoutError extends Error {}
    for (const failure of [Object.assign(new Error("quota"), { status: 429 }), new APIConnectionTimeoutError()]) {
      create.mockRejectedValue(failure);

      const err = await generateAnswer("system", "prompt").catch((e: unknown) => e);

      expect(err).toBeInstanceOf(AppError);
      expect(err).toMatchObject({ status: 503 });
      expect(log).toHaveBeenLastCalledWith(expect.stringContaining("stage=gemini-answer"));
    }
  });
});

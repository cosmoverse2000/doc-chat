import { describe, expect, it, vi } from "vitest";

import { generateAnswer } from "../src/ai/llm.js";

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
});

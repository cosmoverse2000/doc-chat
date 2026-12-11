import { describe, expect, it, vi } from "vitest";

import { parsePdf } from "../src/ai/parse.js";

const { parse } = vi.hoisted(() => ({ parse: vi.fn() }));

// SDK stub: parse.ts is the one module that talks to LlamaParse
vi.mock("@llamaindex/llama-cloud", () => ({
  default: class {
    parsing = { parse };
  },
}));

vi.mock("node:fs", () => ({ createReadStream: vi.fn() }));

describe("parsePdf", () => {
  it("returns each parsed page with its page number", async () => {
    parse.mockResolvedValue({
      markdown: {
        pages: [
          { success: true, page_number: 1, markdown: "# A" },
          { success: true, page_number: 2, markdown: "B" },
        ],
      },
    });

    await expect(parsePdf("/x.pdf")).resolves.toEqual([
      { page: 1, markdown: "# A" },
      { page: 2, markdown: "B" },
    ]);
  });

  it("fails when any page could not be parsed, so missing pages never look ready", async () => {
    parse.mockResolvedValue({
      markdown: {
        pages: [
          { success: true, page_number: 1, markdown: "A" },
          { success: false, page_number: 2, error: "OCR failed" },
        ],
      },
    });

    await expect(parsePdf("/x.pdf")).rejects.toThrow("page 2");
  });
});

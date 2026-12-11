import { describe, expect, it } from "vitest";

import { chunkPages } from "../src/services/chunking.js";

const HEADER = "| Item | Price |";
const SEPARATOR = "| --- | --- |";

function table(rows: number) {
  const body = Array.from({ length: rows }, (_, i) => `| item-${i} | ${i}.00 |`);
  return [HEADER, SEPARATOR, ...body].join("\n");
}

describe("chunkPages", () => {
  it("never puts text from two pages in one chunk", () => {
    const chunks = chunkPages([
      { page: 1, markdown: "First page text." },
      { page: 2, markdown: "Second page text." },
    ]);

    expect(chunks.map((c) => [c.page, c.content])).toEqual([
      [1, "First page text."],
      [2, "Second page text."],
    ]);
  });

  it("carries the latest heading into each chunk, across pages", () => {
    const chunks = chunkPages([
      { page: 1, markdown: "Preamble.\n\n# Refunds\n\nRefunds take 5 days." },
      { page: 2, markdown: "Still about refunds.\n\n## Fees\n\nNo fees." },
    ]);

    expect(chunks.map((c) => [c.page, c.heading, c.content])).toEqual([
      [1, null, "Preamble."],
      [1, "Refunds", "Refunds take 5 days."],
      [2, "Refunds", "Still about refunds."],
      [2, "Fees", "No fees."],
    ]);
  });

  it("keeps chunks under the size cap by splitting between paragraphs", () => {
    const paragraphs = Array.from({ length: 10 }, (_, i) => `Paragraph ${i} `.repeat(5).trim());
    const chunks = chunkPages([{ page: 1, markdown: paragraphs.join("\n\n") }], 200);

    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.content.length).toBeLessThanOrEqual(200);
    expect(chunks.map((c) => c.content).join("\n\n")).toBe(paragraphs.join("\n\n"));
  });

  it("splits a long block without blank lines at line breaks so every chunk fits the cap", () => {
    const text = Array.from({ length: 30 }, (_, i) => `Line ${i} of the policy text.`).join("\n");
    const chunks = chunkPages([{ page: 1, markdown: text }], 200);

    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.content.length).toBeLessThanOrEqual(200);
    expect(chunks.map((c) => c.content).join("\n")).toBe(text);
  });

  it("splits a single over-long line at word boundaries", () => {
    const text = "word ".repeat(200).trim();
    const chunks = chunkPages([{ page: 1, markdown: text }], 100);

    for (const c of chunks) expect(c.content.length).toBeLessThanOrEqual(100);
    expect(chunks.map((c) => c.content).join(" ")).toBe(text);
  });

  it("never splits a table row and repeats the header in every table chunk", () => {
    const chunks = chunkPages([{ page: 3, markdown: `## Prices\n\n${table(40)}` }], 300);

    expect(chunks.length).toBeGreaterThan(1);
    const rows: string[] = [];
    for (const c of chunks) {
      const lines = c.content.split("\n");
      expect(lines.slice(0, 2)).toEqual([HEADER, SEPARATOR]);
      for (const line of lines) expect(line).toMatch(/^\|.*\|$/);
      rows.push(...lines.slice(2));
      expect(c.heading).toBe("Prices");
    }
    expect(rows).toEqual(table(40).split("\n").slice(2));
  });

  it("keeps a table separate from the text around it", () => {
    const chunks = chunkPages([
      { page: 1, markdown: `Before.\n\n${table(2)}\nAfter.` },
    ]);

    expect(chunks.map((c) => c.content)).toEqual(["Before.", table(2), "After."]);
  });

  it("skips empty pages", () => {
    expect(chunkPages([{ page: 1, markdown: "  \n\n " }])).toEqual([]);
  });
});

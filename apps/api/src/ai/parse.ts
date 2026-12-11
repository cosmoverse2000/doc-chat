import { createReadStream } from "node:fs";

import LlamaCloud from "@llamaindex/llama-cloud";

import { env } from "../env.js";
import type { ParsedPage } from "../services/chunking.js";

const client = new LlamaCloud({ apiKey: env.LLAMA_CLOUD_API_KEY });

export async function parsePdf(path: string): Promise<ParsedPage[]> {
  const result = await client.parsing.parse({
    tier: "cost_effective",
    version: "latest",
    upload_file: createReadStream(path),
    // Pipe tables (not HTML) so chunking can keep rows whole
    output_options: { markdown: { tables: { output_tables_as_markdown: true } } },
    expand: ["markdown"],
  });
  const pages = result.markdown?.pages ?? [];
  // A missing page would silently drop content, so fail and let the job retry
  const failed = pages.filter((p) => !p.success).map((p) => p.page_number);
  if (failed.length) throw new Error(`LlamaParse failed on page ${failed.join(", ")}`);
  if (pages.length === 0) throw new Error("LlamaParse returned no pages");
  return pages.flatMap((p) =>
    p.success ? [{ page: p.page_number, markdown: p.markdown }] : [],
  );
}

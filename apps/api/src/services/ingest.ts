import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

import { embedDocuments } from "../ai/embed.js";
import { parsePdf } from "../ai/parse.js";
import { env } from "../env.js";
import {
  getVersionForIngest,
  markVersionFailed,
  saveIngestedVersion,
} from "../repos/documents.js";
import { chunkPages, type ParsedPage } from "./chunking.js";
import { removeStoredFiles } from "./files.js";
import { detectInjection } from "./injection.js";

async function readPages(path: string): Promise<ParsedPage[]> {
  if (extname(path) === ".pdf") return parsePdf(path);
  return [{ page: 1, markdown: await readFile(path, "utf8") }];
}

// Only the final attempt marks the version failed; earlier ones stay processing for the retry
export async function ingestVersion(
  versionId: string,
  finalAttempt = true,
): Promise<void> {
  const version = await getVersionForIngest(versionId);
  if (!version) return; // deleted before the job ran
  try {
    const pages = await readPages(join(env.UPLOAD_DIR, version.fileKey));
    const chunks = chunkPages(pages);
    const embeddings = await embedDocuments(chunks.map((c) => c.content));
    const unused = await saveIngestedVersion(
      version,
      pages.length,
      chunks.map((chunk, i) => ({ chunk, embedding: embeddings[i] ?? [] })),
      detectInjection(pages),
    );
    await removeStoredFiles(unused);
  } catch (err) {
    if (finalAttempt) await markVersionFailed(versionId);
    throw err;
  }
}

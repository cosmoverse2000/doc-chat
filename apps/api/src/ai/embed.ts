import { VoyageAIClient } from "voyageai";

import { EMBEDDING_DIMENSIONS } from "../db/schema.js";
import { env } from "../env.js";
import { rethrowIfRateLimited } from "../middleware/errors.js";

const BATCH_SIZE = 128;

const client = new VoyageAIClient({ apiKey: env.VOYAGE_API_KEY });

export async function embedDocuments(texts: string[]): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const res = await client.embed({
      input: texts.slice(i, i + BATCH_SIZE),
      model: env.VOYAGE_EMBED_MODEL,
      inputType: "document",
      outputDimension: EMBEDDING_DIMENSIONS,
    });
    for (const item of res.data ?? []) {
      if (!item.embedding) throw new Error("Voyage returned no embedding");
      vectors.push(item.embedding);
    }
  }
  if (vectors.length !== texts.length) throw new Error("Embedding count mismatch");
  return vectors;
}

export async function embedQuery(text: string): Promise<number[]> {
  const res = await client
    .embed({
      input: [text],
      model: env.VOYAGE_EMBED_MODEL,
      inputType: "query",
      outputDimension: EMBEDDING_DIMENSIONS,
    })
    .catch((err: unknown) => {
      rethrowIfRateLimited(err);
      throw err;
    });
  const embedding = res.data?.[0]?.embedding;
  if (!embedding) throw new Error("Voyage returned no embedding");
  return embedding;
}

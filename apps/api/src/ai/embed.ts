import { VoyageAIClient } from "voyageai";

import { EMBEDDING_DIMENSIONS } from "../db/schema.js";
import { env } from "../env.js";
import { rethrowIfRateLimited } from "../middleware/errors.js";

const BATCH_SIZE = 128;

const client = new VoyageAIClient({ apiKey: env.VOYAGE_API_KEY });

// A chat request has a 30s proxy budget (DECISIONS 33); ingest has pg-boss retries instead
const QUERY_OPTIONS = { timeoutInSeconds: 5, maxRetries: 0 };
const INGEST_OPTIONS = { timeoutInSeconds: 30, maxRetries: 0 };

export async function embedDocuments(texts: string[]): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const res = await client
      .embed(
        {
          input: texts.slice(i, i + BATCH_SIZE),
          model: env.VOYAGE_EMBED_MODEL,
          inputType: "document",
          outputDimension: EMBEDDING_DIMENSIONS,
        },
        INGEST_OPTIONS,
      )
      .catch((err: unknown) => {
        rethrowIfRateLimited(err, "voyage-ingest-embed");
        throw err;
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
    .embed(
      {
        input: [text],
        model: env.VOYAGE_EMBED_MODEL,
        inputType: "query",
        outputDimension: EMBEDDING_DIMENSIONS,
      },
      QUERY_OPTIONS,
    )
    .catch((err: unknown) => {
      rethrowIfRateLimited(err, "voyage-embed");
      throw err;
    });
  const embedding = res.data?.[0]?.embedding;
  if (!embedding) throw new Error("Voyage returned no embedding");
  return embedding;
}

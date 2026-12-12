import { VoyageAIClient } from "voyageai";

import { env } from "../env.js";
import { rethrowIfRateLimited } from "../middleware/errors.js";

const client = new VoyageAIClient({ apiKey: env.VOYAGE_API_KEY });

// Best first; `index` points into `documents`
export async function rerank(
  query: string,
  documents: string[],
  topK: number,
): Promise<{ index: number; score: number }[]> {
  const res = await client
    .rerank(
      { query, documents, model: env.VOYAGE_RERANK_MODEL, topK },
      // Part of the 30s chat budget (DECISIONS 33)
      { timeoutInSeconds: 5, maxRetries: 0 },
    )
    .catch((err: unknown) => {
      rethrowIfRateLimited(err, "voyage-rerank");
      throw err;
    });
  return (res.data ?? []).map((item) => {
    if (item.index === undefined || item.relevanceScore === undefined) {
      throw new Error("Voyage returned an incomplete rerank result");
    }
    return { index: item.index, score: item.relevanceScore };
  });
}

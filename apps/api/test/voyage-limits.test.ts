import { describe, expect, it, vi } from "vitest";

import { embedDocuments, embedQuery } from "../src/ai/embed.js";
import { rerank } from "../src/ai/rerank.js";
import { AppError } from "../src/middleware/errors.js";

const { embed, rerankCall } = vi.hoisted(() => ({ embed: vi.fn(), rerankCall: vi.fn() }));

vi.mock("voyageai", () => ({
  VoyageAIClient: class {
    embed = embed;
    rerank = rerankCall;
  },
}));

class VoyageAITimeoutError extends Error {}

describe("Voyage calls on the chat path", () => {
  it("bound each call to 5s with no SDK retries", async () => {
    embed.mockResolvedValue({ data: [{ embedding: [1] }] });
    rerankCall.mockResolvedValue({ data: [] });

    await embedQuery("q");
    await rerank("q", ["a"], 1);

    const options = { timeoutInSeconds: 5, maxRetries: 0 };
    expect(embed.mock.calls[0]![1]).toEqual(options);
    expect(rerankCall.mock.calls[0]![1]).toEqual(options);
  });

  it("turn a timeout or a 429 into a retryable 503", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const failure of [new VoyageAITimeoutError("t"), { statusCode: 429 }]) {
      embed.mockRejectedValue(failure);
      rerankCall.mockRejectedValue(failure);

      await expect(embedQuery("q")).rejects.toBeInstanceOf(AppError);
      await expect(rerank("q", ["a"], 1)).rejects.toMatchObject({ status: 503 });
    }
  });

  it("log each failure under its own stage", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    embed.mockRejectedValue(new VoyageAITimeoutError("t"));
    rerankCall.mockRejectedValue(new VoyageAITimeoutError("t"));

    await embedQuery("q").catch(() => {});
    await rerank("q", ["a"], 1).catch(() => {});
    await embedDocuments(["a"]).catch(() => {});

    const stages = log.mock.calls.map(([line]) => /stage=(\S+)/.exec(line as string)?.[1]);
    expect(stages).toEqual(["voyage-embed", "voyage-rerank", "voyage-ingest-embed"]);
  });
});

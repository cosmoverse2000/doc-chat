import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

import { env } from "../env.js";
import { rethrowIfRateLimited } from "../middleware/errors.js";

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

const answerSchema = z.object({ found: z.boolean(), answer: z.string() });

const ANSWER_JSON_SCHEMA = {
  type: "object",
  properties: {
    found: { type: "boolean", description: "false if the sources do not answer the question" },
    answer: { type: "string", description: "the answer, citing sources inline as [n]" },
  },
  required: ["found", "answer"],
};

export type LlmAnswer = z.infer<typeof answerSchema>;

// Free tier can be slow; one 60s budget for all models fits the 90s proxy limit (DECISIONS 35)
const BUDGET_MS = 60_000;
// Overloaded, rate-limited or unknown model: the next model may still answer. A timeout or any
// other error stops here, so the budget holds.
const TRY_NEXT_MODEL = new Set<unknown>([404, 429, 503]);

async function create(system: string, prompt: string) {
  const deadline = Date.now() + BUDGET_MS;
  const models = [env.GEMINI_MODEL, ...env.GEMINI_FALLBACK_MODELS];
  for (let i = 0; ; i++) {
    const model = models[i]!;
    try {
      return await ai.interactions.create(
        {
          model,
          system_instruction: system,
          input: prompt,
          response_format: { type: "text", mime_type: "application/json", schema: ANSWER_JSON_SCHEMA },
          // Document text must not be kept on the provider's side
          store: false,
        },
        // The SDK default is 5 attempts; the fallback loop replaces them
        { timeout: deadline - Date.now(), maxRetries: 0 },
      );
    } catch (err) {
      const status = (err as { status?: unknown }).status;
      if (i < models.length - 1 && TRY_NEXT_MODEL.has(status) && Date.now() < deadline) {
        console.error(`provider failed stage=gemini-answer:${model} status=${String(status)} next=model`);
        continue;
      }
      // Gemini's own 4xx (bad key, quota) must not reach the client as if the client erred
      rethrowIfRateLimited(err, `gemini-answer:${model}`);
      throw new Error(`Gemini request failed${typeof status === "number" ? ` (${status})` : ""}`, {
        cause: err,
      });
    }
  }
}

export async function generateAnswer(system: string, prompt: string): Promise<LlmAnswer> {
  const interaction = await create(system, prompt);
  try {
    return answerSchema.parse(JSON.parse(interaction.output_text ?? ""));
  } catch {
    // The parse error quotes the reply, which can hold document text; it must not reach the logs
    throw new Error("Gemini returned an answer in the wrong shape");
  }
}

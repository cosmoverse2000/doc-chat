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

async function create(system: string, prompt: string) {
  try {
    return await ai.interactions.create(
      {
        model: env.GEMINI_MODEL,
        system_instruction: system,
        input: prompt,
        response_format: { type: "text", mime_type: "application/json", schema: ANSWER_JSON_SCHEMA },
        // Document text must not be kept on the provider's side
        store: false,
      },
      // Free tier can be slow; 60s fits the 90s proxy limit (DECISIONS 35); the SDK default is 5 attempts
      { timeout: 60_000, maxRetries: 0 },
    );
  } catch (err) {
    // Gemini's own 4xx (bad key, quota) must not reach the client as if the client erred
    rethrowIfRateLimited(err, "gemini-answer");
    const status = (err as { status?: unknown }).status;
    throw new Error(`Gemini request failed${typeof status === "number" ? ` (${status})` : ""}`, {
      cause: err,
    });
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

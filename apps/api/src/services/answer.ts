import type { Citation } from "@doc-chat/shared";

import { embedQuery } from "../ai/embed.js";
import { generateAnswer } from "../ai/llm.js";
import { rerank } from "../ai/rerank.js";
import { env } from "../env.js";
import { AppError } from "../middleware/errors.js";
import { addExchange, ownsChat } from "../repos/chats.js";
import { searchChunks } from "../repos/chunks.js";
import { validateCitations } from "./citations.js";
import { buildPrompt, SYSTEM } from "./prompt.js";

export const REFUSAL = "I couldn't find this in your documents.";

const FUSED_CANDIDATES = 20;
const MAX_SOURCES = 6;

type Answer = { content: string; citations: Citation[] };

const refusal = (): Answer => ({ content: REFUSAL, citations: [] });

export async function answerQuestion(userId: string, question: string): Promise<Answer> {
  const embedding = await embedQuery(question);
  const candidates = await searchChunks(userId, question, embedding, FUSED_CANDIDATES);
  if (candidates.length === 0) return refusal();

  const ranked = await rerank(
    question,
    candidates.map((c) => c.content),
    MAX_SOURCES,
  );
  // Weak context never reaches the model, so it can't be dressed up as an answer
  const sources = ranked
    .filter((r) => r.score >= env.RERANK_THRESHOLD)
    .map((r) => candidates[r.index]!);
  if (sources.length === 0) return refusal();

  const reply = await generateAnswer(SYSTEM, buildPrompt(question, sources));
  if (!reply.found) return refusal();
  const { text, used } = validateCitations(reply.answer, sources.length);
  if (used.length === 0) return refusal();

  return {
    content: text,
    citations: used.map((n) => {
      const s = sources[n - 1]!;
      return { n, documentId: s.documentId, title: s.title, page: s.page, snippet: s.content };
    }),
  };
}

// Owner check before any AI call; nothing is stored unless an answer (or refusal) comes back
export async function askInChat(userId: string, chatId: string, question: string) {
  if (!(await ownsChat(userId, chatId))) throw new AppError(404, "Not found");
  const askedAt = new Date();
  const answer = await answerQuestion(userId, question);
  const reply = await addExchange(userId, chatId, { content: question, askedAt }, answer);
  if (!reply) throw new AppError(404, "Not found");
  return reply;
}

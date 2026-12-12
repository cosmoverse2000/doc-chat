// Run with `npm run eval`: real Voyage + Gemini keys from .env, a throwaway user, nothing left behind.
import { randomUUID } from "node:crypto";
import { copyFile, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { like } from "drizzle-orm";

type Golden = {
  question: string;
  expect: "answer" | "refuse";
  mustContain?: string[];
  mustNotContain?: string[];
  citesDoc?: string;
};

const here = dirname(fileURLToPath(import.meta.url));
const uploadDir = await mkdtemp(join(tmpdir(), "eval-uploads-"));
// env.ts reads process.env once on import, so set this before the dynamic imports
process.env.UPLOAD_DIR = uploadDir;

const { db } = await import("../apps/api/src/db/client.js");
const { user } = await import("../apps/api/src/db/schema.js");
const { env } = await import("../apps/api/src/env.js");
const { createDocumentWithVersion } = await import("../apps/api/src/repos/documents.js");
const { answerQuestion, REFUSAL } = await import("../apps/api/src/services/answer.js");
const { ingestVersion } = await import("../apps/api/src/services/ingest.js");

const EMAIL_PREFIX = "eval-";
const golden = JSON.parse(await readFile(join(here, "golden.json"), "utf8")) as Golden[];

type Result = { question: string; ok: boolean; note: string };

function grade(item: Golden, content: string, cited: string[]): { ok: boolean; note: string } {
  const refused = content === REFUSAL;
  if (item.expect === "refuse") return { ok: refused, note: refused ? "refused" : "ANSWERED" };
  if (refused) return { ok: false, note: "refused" };
  const lower = content.toLowerCase();
  const missing = (item.mustContain ?? []).filter((s) => !lower.includes(s.toLowerCase()));
  const forbidden = (item.mustNotContain ?? []).filter((s) => lower.includes(s.toLowerCase()));
  if (missing.length > 0) return { ok: false, note: `missing ${missing.join(", ")}` };
  if (forbidden.length > 0) return { ok: false, note: `contains ${forbidden.join(", ")}` };
  if (item.citesDoc && !cited.includes(item.citesDoc)) {
    return { ok: false, note: `no citation to ${item.citesDoc}` };
  }
  return { ok: true, note: "hit" };
}

let userId: string | undefined;
try {
  // A crashed earlier run may have left its user behind
  await db.delete(user).where(like(user.email, `${EMAIL_PREFIX}%`));
  userId = randomUUID();
  await db.insert(user).values({
    id: userId,
    name: "Eval",
    email: `${EMAIL_PREFIX}${userId}@eval.local`,
  });

  const docs = (await readdir(join(here, "docs"))).filter((f) => f.endsWith(".md"));
  for (const file of docs) {
    const key = `${randomUUID()}.md`;
    await copyFile(join(here, "docs", file), join(uploadDir, key));
    const { version } = await createDocumentWithVersion(userId, file, key);
    await ingestVersion(version.id);
  }

  const results: Result[] = [];
  for (const item of golden) {
    try {
      // A provider that keeps retrying must not hang the whole run
      const answer = await Promise.race([
        answerQuestion(userId, item.question),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("timed out after 60s")), 60_000),
        ),
      ]);
      const graded = grade(item, answer.content, answer.citations.map((c) => c.title));
      results.push({ question: item.question, ...graded });
    } catch (err) {
      // A provider error is not a refusal and not a hit
      results.push({ question: item.question, ok: false, note: `error: ${(err as Error).message}` });
    }
  }

  const answerable = golden.map((g, i) => ({ g, r: results[i]! })).filter((x) => x.g.expect === "answer");
  const traps = golden.map((g, i) => ({ g, r: results[i]! })).filter((x) => x.g.expect === "refuse");
  const hits = answerable.filter((x) => x.r.ok).length;
  const refused = traps.filter((x) => x.r.ok).length;

  console.table(results.map((r) => ({ ok: r.ok ? "yes" : "NO", result: r.note, question: r.question })));
  console.log(`RERANK_THRESHOLD ${env.RERANK_THRESHOLD}`);
  console.log(`hit rate ${hits}/${answerable.length}`);
  console.log(`refusal correctness ${refused}/${traps.length}`);
  if (refused < traps.length) process.exitCode = 1;
} finally {
  if (userId) await db.delete(user).where(like(user.email, `${EMAIL_PREFIX}%`));
  await rm(uploadDir, { recursive: true, force: true });
  await db.$client.end();
}

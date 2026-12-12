# DocChat: ViralLens take-home (due 2026-12-12 14:11 IST)

Users sign up, upload documents and chat with them using RAG, with cited answers. Spec: docs/BRIEF.md.

## Start of every session
- Read docs/PROGRESS.md first (current slice, next step), then docs/PLAN.md.
- At the end of a session, update PROGRESS.md (done / next / blockers) and add any new choice to DECISIONS.md.
- When the AI is wrong and that gets caught, add an entry to docs/AI_WRONG.md immediately.

## Workflow for every slice
`/slice-plan S<n>` → approval → `/slice-build S<n>` → user commits → `/slice-review S<n>`. Details are in docs/AI_WORKFLOW.md.

## Stack
- npm workspaces: apps/web (Next.js 16, Tailwind v4), apps/api (Express 5), packages/shared (zod schemas and types).
- Postgres 17 + pgvector, Drizzle ORM, pg-boss jobs. Everything runs with docker compose.
- Better Auth (email/password) in Express. Next rewrites /api/* to Express (same origin).
- Parsing with LlamaParse (markdown, per page). Voyage voyage-4 embeddings + rerank. Gemini API for answers.
- Model names and keys come only from env (.env, never committed; .env.example is committed).

## Rules
- Every slice is vertical: DB, then API, then UI, then a test, then a commit. Keep slices small and the diff minimal.
- Look up current library APIs with Context7 before writing code against them.
- Security, RAG, testing and structure rules are in .claude/rules/. They're non-negotiable.
- Don't add a dependency that duplicates one already present. No hand-rolled auth or crypto.

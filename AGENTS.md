# DocChat

Users sign up, upload documents and chat with them using RAG, with cited answers. Docs: README.md, docs/HLD.md, docs/LLD.md, docs/DECISIONS.md.

## Workflow for every feature or bug fix
Plan, approval, build, user commits, review. Any agent follows the steps in `.claude/skills/`: `plan-change` (wait for "go"), `build-change`, `review-change`. Add any new design choice to docs/DECISIONS.md.

## Stack
- npm workspaces: apps/web (Next.js 16, Tailwind v4), apps/api (Express 5), packages/shared (zod schemas and types).
- Postgres 17 + pgvector, Drizzle ORM, pg-boss jobs. Everything runs with docker compose.
- Better Auth (email/password) in Express. Next rewrites /api/* to Express (same origin).
- Parsing with LlamaParse (markdown, per page). Voyage voyage-4 embeddings + rerank. Gemini API for answers.
- Model names and keys come only from env (.env, never committed; .env.example is committed).

## Rules
- Every change is vertical: DB, then API, then UI, then a test. Keep diffs small and minimal.
- Look up current library APIs (Context7 or official docs) before writing code against them.
- Security, RAG, testing and structure rules are in .claude/rules/. They're non-negotiable.
- Don't add a dependency that duplicates one already present. No hand-rolled auth or crypto.

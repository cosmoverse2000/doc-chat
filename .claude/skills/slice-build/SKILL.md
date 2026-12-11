---
name: slice-build
description: Implement an approved DocChat slice plan (docs/slices/S<n>.md), following the repo structure, code patterns and check rules. Use after /slice-plan gets "go".
argument-hint: "S<n>"
---

# Build slice $ARGUMENTS

Source of truth: docs/slices/$ARGUMENTS.md. Build only what it lists. If the plan has to change, add a line marked `added: why`.

## Repo structure (create only what the slice needs)
- `apps/api/src/`: `routes/` (thin: zod parse → service → response) · `services/` (logic) · `repos/` (the only DB access; every function takes `userId`) · `ai/` (parse.ts, embed.ts, rerank.ts, llm.ts, one vendor each) · `jobs/` (pg-boss workers) · `db/` (Drizzle schema, migrations) · `middleware/` (auth, errors) · `env.ts` (zod-validated env)
- `apps/api/test/`: Vitest + supertest against the docker Postgres
- `apps/web/src/`: `app/` (routes) · `components/` · `lib/api.ts` (single fetch client)
- `packages/shared/src/`: zod schemas and types shared by api and web

## Code patterns
- Strict TS with no `any`. Named exports. kebab-case files. Validate input at the edge using the shared zod schemas.
- One error middleware. Services throw typed errors and routes don't use try/catch.
- Use existing deps first. Check current APIs with Context7. Keep diffs small and leave no dead code.

## Loop per step
1. Steps marked TDD use the superpowers:test-driven-development skill: failing test → minimal code → green.
2. Write other steps directly, with a test at the end of the step.
3. Tick a slice D-line only with named evidence (test name, command output).

## Checks: allowed in this repo at the end of a slice (overrides the global "don't run checks" rule)
Run once at the end: `npm run typecheck && npm run lint && npm test`. Fix failures using the superpowers:systematic-debugging skill, not guesswork.
Before claiming done, follow the superpowers:verification-before-completion skill.

## Close
- Update docs/PROGRESS.md (done / next / blockers + a session-log line: model, skills used).
- When the AI was wrong and got caught, add it to docs/AI_WRONG.md right away.
- Suggest a commit message (`feat(S<n>): …`) and stop. The user commits, then runs /slice-review.

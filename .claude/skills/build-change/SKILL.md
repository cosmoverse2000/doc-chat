---
name: build-change
description: Implement an approved DocChat plan (feature or bug fix), following the repo structure, code patterns and check rules. Use after plan-change gets "go".
argument-hint: "<name of the approved plan>"
---

# Build: $ARGUMENTS

Source of truth: the approved plan. Build only what it lists. If the plan has to change, add a D-line marked `added: why`.

## Structure and patterns
- Follow .claude/rules/structure.md (layers, file size, where schemas, prompts and env live).
- Vertical order: DB, then API, then UI, then a test.
- Strict TS with no `any`. Named exports. kebab-case files. Validate input at the edge with the shared zod schemas.
- One error middleware: services throw `AppError`, routes don't use try/catch.
- Use existing deps first. Check current APIs with Context7. Keep diffs small and leave no dead code.

## Loop per step
1. Steps marked TDD use superpowers:test-driven-development: failing test, minimal code, green.
2. Other steps: write directly, with a test at the end of the step.
3. Tick a D-line only with named evidence (test name, command output).

## Checks (allowed here, run once at the end)
`npm run typecheck && npm run lint && npm test`. Fix failures with superpowers:systematic-debugging, not guesswork. Before claiming done, follow superpowers:verification-before-completion.

## Close
Suggest a commit message with the repo's scope prefix and stop. The user commits, then runs review-change.

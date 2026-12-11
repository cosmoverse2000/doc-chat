# How I built this with AI (goes into the README's "AI setup" section)

Tool: Claude Code (VS Code extension). Opus 5.5 handled research, planning and the hard RAG slices. Sonnet 5.5 handled scaffolding and routine slices.

## Setup
- **CLAUDE.md**: the goal, the stack and the session ritual. Each session starts by reading docs/PROGRESS.md, so context survives `/clear`.
- **.claude/rules/**: security, RAG and testing rules. These are the non-negotiables from the six user quotes, applied to every edit.
- **docs/**: BRIEF (verbatim spec), PLAN (quotes → design, D-list), DECISIONS (trade-offs), PROGRESS (state), AI_WRONG (mistakes caught).
- **Context7**: current library docs were checked before writing code (see "Verified API notes" in PLAN.md).

## The loop for every slice: plan → build → review
| Step | Skill | What it does |
|---|---|---|
| Plan | `/slice-plan S<n>` | Traces requirements to the brief quotes, maps existing code, checks APIs, writes docs/slices/S<n>.md with fixed Done-when lines, then waits for my approval |
| Build | `/slice-build S<n>` | Follows the folder and code patterns, uses TDD on risky logic (isolation, versioning, delete, citations), runs typecheck + lint + tests, and only claims done with evidence |
| Review | `/slice-review S<n>` | Runs `/code-review` for bugs, checks against the rules, runs `/simplify` for reuse and refactors, and gates every D-line |

These build on community "superpowers" skills: test-driven-development, systematic-debugging and verification-before-completion.

## Cost control
- One slice per session, with `/clear` between them. State lives in files, not in chat history.
- Model per slice: Sonnet for S1, S2, S5 and S6; Opus for S3 (ingestion) and S4 (retrieval and citations).

## Where I stayed in charge
- I approved every plan before code was written (Mode A).
- I made every commit myself, so the history matches the slices.
- I picked the trade-offs (see DECISIONS.md) and logged each AI mistake (AI_WRONG.md).

## Review catches
<!-- filled by /slice-review -->
- S1: my "healthy" check only curled the rewrite. Review found the home page's server-side fetch had no runtime `API_URL` and `.catch(() => null)` hid it, so the UI said "unreachable" while D3 passed. Lesson: verify the UI path, not just the endpoint.
- S2: the isolation test was written first but never seen failing (sandbox hid `.env`), so "TDD" was unproven. Review also found the S2 commit carried unrelated files (`.claude/settings.json` hooks pointing at a missing `docs/check.mjs`, a vendored skill, `.cursorignore`). Lesson: stage by path, and run the red step before the code even if it needs a sandbox exception.
- S3: TDD caught a real bug before review (an unqualified Drizzle subquery returned null status), and the compose run's logs caught a deprecated SDK the plan had picked. Review then found what the happy-path tests can't see: a failed attempt that pg-boss will retry still marks the doc `failed` and stops UI polling; long text without blank lines becomes one chunk; multer decodes filenames as latin1 (checked in its source); browsers send `application/octet-stream` for `.md`. Lesson: test the retry/failure paths and real-browser inputs, not just the stubbed happy path; read library defaults in node_modules when Context7 is thin.

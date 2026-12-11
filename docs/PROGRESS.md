# Progress (update at the end of every session)

**Current slice:** S3 reviewed; fixes 1–6 built, waiting for your `fix(S3)` commit
**Next step:** S4 hybrid retrieval + rerank + refusal + Gemini answer + citations + chat UI

## Done
- [x] S3 upload → pg-boss → parse → chunk → embed, documents page with status (2026-12-11; D6 browser click-through still open)
- [x] S0 docs skeleton, rules, CLAUDE.md (2026-12-11)
- [x] S2 auth: Better Auth cookie sessions, requireUser, owner-scoped documents repo, cross-user test, login/signup pages (2026-12-11)
- [x] S1 scaffold: workspaces, compose (pg17 + pgvector), Drizzle schema + migrations, Express 5 health, Next 16 + rewrite (2026-12-11)

## Blockers / needs from Anshul
- [ ] `.env` needs `WEB_ORIGIN=http://localhost:3000` and a `BETTER_AUTH_SECRET` of 32+ characters (the current one works).
- [ ] A dev user `curl-check-s2@example.com` is left in the local DB from the curl check (delete or ignore).
- [ ] Gemini API key (aistudio.google.com, free) in .env
- [ ] Before the demo, upload one long real-world table PDF at :3000/documents (S3-D7 was proven with a small hand-made PDF; I didn't use your personal PDFs).
- [ ] Better Auth logs that it can't find the client IP behind the Next rewrite, so all clients share one rate-limit bucket (from the S2 fix; set `advanced.ipAddress`).
- [ ] Dev user `curl-check-s3@example.com` and its docs `s3-check.md`, `s3-table.pdf` are left in the local DB.
- [ ] `.env.example` has names only, so fill `.env` (a dev `.env` exists locally and is git-ignored)
- [ ] `~/.npm` has root-owned files; I used a temp cache. Fix with `sudo chown -R 501:20 ~/.npm`
- [ ] Optional: email Annu asking for a 24h extension

## Session log
- 2026-12-11 S3 review: code-review (medium) found 6 important issues and 4 nits; fixed 1–6 with tests that failed first (33/33 green). The nits (overlapping polls, empty doc marked ready, binary .txt, duplicated status enum and error shape) are deferred. Test docs live in gitignored `storage/` (README has the Indigo-7 script for S4–S6).
- 2026-12-11 S3: Opus 5.5, slice-plan + slice-build + TDD skill + Context7 (pg-boss, Voyage, multer, LlamaParse); LlamaParse TS API read from installed types. Chunking, upload and ingest tests ran red first. Checks: typecheck, lint, vitest 24/24, compose build + real Voyage ingest of a markdown file. Docker and curl to :3000 needed the sandbox off; npm used a temp cache.
- 2026-12-11 S0: researched the stack and wrote the docs/rules skeleton.
- 2026-12-11 S2: Sonnet 5.5, slice-plan + slice-build + Context7 (Better Auth). Wrote API, schema, migration 0002, tests and web pages. Isolation test was not run red first (the sandbox hid `.env` at the time), so TDD evidence is missing. Decisions 12 to 15 logged. Checks: vitest 7/7, typecheck, lint, compose + health + curl sign-up all pass. Compose needed the sandbox off.
- 2026-12-11 S1: Sonnet 5.5, slice-plan + slice-build + Context7 (Next, Drizzle). Docker and the npm registry needed sandbox exceptions.

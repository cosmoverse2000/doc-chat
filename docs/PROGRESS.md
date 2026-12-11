# Progress (update at the end of every session)

**Current slice:** S2 built and checked, waiting for your commit and /slice-review S2
**Next step:** S3 upload → pg-boss → LlamaParse → chunk → embed. Needs the Voyage and LlamaParse keys in .env

## Done
- [x] S0 docs skeleton, rules, CLAUDE.md (2026-12-11)
- [x] S2 auth: Better Auth cookie sessions, requireUser, owner-scoped documents repo, cross-user test, login/signup pages (2026-12-11)
- [x] S1 scaffold: workspaces, compose (pg17 + pgvector), Drizzle schema + migrations, Express 5 health, Next 16 + rewrite (2026-12-11)

## Blockers / needs from Anshul
- [ ] `.env` needs `WEB_ORIGIN=http://localhost:3000` and a `BETTER_AUTH_SECRET` of 32+ characters (the current one works).
- [ ] A dev user `curl-check-s2@example.com` is left in the local DB from the curl check (delete or ignore).
- [ ] Gemini API key (aistudio.google.com, free) in .env
- [ ] Voyage + LlamaParse keys in .env
- [ ] `.env.example` has names only, so fill `.env` (a dev `.env` exists locally and is git-ignored)
- [ ] `~/.npm` has root-owned files; I used a temp cache. Fix with `sudo chown -R 501:20 ~/.npm`
- [ ] Optional: email Annu asking for a 24h extension

## Session log
- 2026-12-11 S0: researched the stack and wrote the docs/rules skeleton.
- 2026-12-11 S2: Sonnet 5.5, slice-plan + slice-build + Context7 (Better Auth). Wrote API, schema, migration 0002, tests and web pages. Isolation test was not run red first (the sandbox hid `.env` at the time), so TDD evidence is missing. Decisions 12 to 15 logged. Checks: vitest 7/7, typecheck, lint, compose + health + curl sign-up all pass. Compose needed the sandbox off.
- 2026-12-11 S1: Sonnet 5.5, slice-plan + slice-build + Context7 (Next, Drizzle). Docker and the npm registry needed sandbox exceptions.

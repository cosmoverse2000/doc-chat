# Where the AI was wrong (log as it happens)

Format: date · what it did · how I caught it · fix

- 2026-12-11 (S1) · Wrote the api and web Dockerfiles without copying tsconfig.base.json, which both app tsconfigs extend · `docker compose up --build` failed in `next build` with "extends ... doesn't resolve correctly" · copied tsconfig.base.json in both Dockerfiles.

- 2026-12-11 (S2 review) · The code-review pass claimed the server did not enforce the 8-character password minimum · checked with Context7: Better Auth defaults `minPasswordLength` to 8, so the claim was wrong · no code change; kept only the rate-limit point.

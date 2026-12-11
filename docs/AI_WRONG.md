# Where the AI was wrong (log as it happens)

Format: date · what it did · how I caught it · fix

- 2026-12-11 (S1) · Wrote the api and web Dockerfiles without copying tsconfig.base.json, which both app tsconfigs extend · `docker compose up --build` failed in `next build` with "extends ... doesn't resolve correctly" · copied tsconfig.base.json in both Dockerfiles.


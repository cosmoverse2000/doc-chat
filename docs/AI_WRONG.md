# Where the AI was wrong (log as it happens)

Format: date · what it did · how I caught it · fix

- 2026-12-11 (S1) · Wrote the api and web Dockerfiles without copying tsconfig.base.json, which both app tsconfigs extend · `docker compose up --build` failed in `next build` with "extends ... doesn't resolve correctly" · copied tsconfig.base.json in both Dockerfiles.

- 2026-12-11 (S2 review) · The code-review pass claimed the server did not enforce the 8-character password minimum · checked with Context7: Better Auth defaults `minPasswordLength` to 8, so the claim was wrong · no code change; kept only the rate-limit point.

- 2026-12-11 (S3) · Wrote the list-status subquery with `${documents.id}`, but Drizzle leaves columns unqualified in single-table selects, so it bound to `document_versions.id` and every status was null · upload.test.ts "stores the file under a random key" got `status: null` · qualify the outer column explicitly with `sql.identifier`.

- 2026-12-11 (S3) · The plan (and PLAN.md verified notes) picked `llama-cloud-services`, which is deprecated with maintenance ended 2026-05-01 · deprecation warning in the api container logs on the compose run · swapped to `@llamaindex/llama-cloud` with your approval (API read from its installed types).

- 2026-12-11 (S3) · upload test expected the title to keep the client path `../../etc/passwd notes.txt`; busboy already reduces it to the basename · test failure · corrected the test, not the code.

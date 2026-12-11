# Where the AI was wrong (log as it happens)

Format: date · what it did · how I caught it · fix

- 2026-12-11 (S1) · Wrote the api and web Dockerfiles without copying tsconfig.base.json, which both app tsconfigs extend · `docker compose up --build` failed in `next build` with "extends ... doesn't resolve correctly" · copied tsconfig.base.json in both Dockerfiles.

- 2026-12-11 (S2 review) · The code-review pass claimed the server did not enforce the 8-character password minimum · checked with Context7: Better Auth defaults `minPasswordLength` to 8, so the claim was wrong · no code change; kept only the rate-limit point.

- 2026-12-11 (S3) · Wrote the list-status subquery with `${documents.id}`, but Drizzle leaves columns unqualified in single-table selects, so it bound to `document_versions.id` and every status was null · upload.test.ts "stores the file under a random key" got `status: null` · qualify the outer column explicitly with `sql.identifier`.

- 2026-12-11 (S3) · The plan (and PLAN.md verified notes) picked `llama-cloud-services`, which is deprecated with maintenance ended 2026-05-01 · deprecation warning in the api container logs on the compose run · swapped to `@llamaindex/llama-cloud` with your approval (API read from its installed types).

- 2026-12-11 (S3) · upload test expected the title to keep the client path `../../etc/passwd notes.txt`; busboy already reduces it to the basename · test failure · corrected the test, not the code.

- 2026-12-11 (S4) · The plan and the PLAN.md verified notes said Gemini via `generateContent` + `responseJsonSchema`; the current SDK path is the Interactions API (`response_format`), which stores requests on Google's side by default, so user document text would have been kept there · read the Gemini skill and docs before writing llm.ts, then the installed SDK types · `ai.interactions.create` with `store: false`.

- 2026-12-11 (S4) · The plan's `RERANK_THRESHOLD` used `z.coerce.number()`, which turns the empty value in `.env` into 0, so nothing would ever be refused · caught while writing the plan · empty string now falls back to the 0.4 default.

- 2026-12-11 (S4) · The first retrieval test used `vec(-0)` for "opposite of axis 0", but `Math.sign(-0) || 1` is 1, so the keyword-only chunk had the nearest vector · re-read the test before the first run · the query moved to axis 1 and the far chunk uses `vec(-1)`.

- 2026-12-12 (S4) · `askInChat` stored the question before the AI calls, so a 503/500 left an unanswered question and a retry duplicated it · /slice-review S4 · owner check first, then question + answer stored together in one transaction (test: "stores nothing when answering fails").

- 2026-12-12 (S4) · `JSON.parse` ran outside the safe parse in llm.ts; on a non-JSON Gemini reply its SyntaxError quotes the reply, and the error handler logs the message, so document text could reach the logs · /slice-review S4 · parse failures now throw a fixed message (test: "rejects a non-JSON reply without quoting the reply in the error").

- 2026-12-12 (S5) · I made `flags` required in the shared `documentSchema`, but the upload routes (`acceptUpload`) return a body without `flags`, and the web client parses both uploads and re-uploads with that schema, so every upload would show an error and skip the refresh. The API tests only check the body with `toMatchObject`, so they passed · /slice-review S5, by reading every producer and consumer of the schema · `acceptUpload` now returns `flags` (test: "returns a body the web client's shared schema accepts", red first).

- 2026-12-12 (S5) · The documents list showed the newest version's status, so a failed re-upload marked a document `failed` while the old version still answered · /slice-review S5 · the list now shows the newest version that hasn't failed (test: "lists the document as ready, not failed, while a failed new version leaves the old one serving", red first).

- 2026-12-12 (S5) · Delete removed the exchange but left its chat in the list titled with the deleted question (the title is copied from the first question) · browser check of S5-D7 · empty chats are now deleted and the rest renamed from their first remaining question (tests: "deletes a chat that was left with no messages…", title assertion in the delete test, red first).

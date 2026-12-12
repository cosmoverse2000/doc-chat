# Decisions (feeds the README trade-offs)

| # | Decision | Why | Trade-off |
|---|---|---|---|
| 1 | Postgres + pgvector, not a vector DB | One store means one delete, and user scoping happens in SQL joins | Less scale than a dedicated vector DB |
| 2 | Hybrid search (vector + tsvector) with RRF | Exact terms in contracts and tables (IDs, numbers) are missed by vectors alone | More SQL |
| 3 | Rerank + refusal threshold before the LLM | "Wrong answer worse than none": no context means no generation | Some answerable questions get refused; the threshold is left at 0.4 (not tuned) |
| 4 | LlamaParse for PDFs | Free Node libraries lose table structure, and tables are a core requirement | A third party sees documents (README risk). It's isolated behind parse.ts so it can be swapped |
| 5 | Gemini API (free tier) for answers | No paid key, and the model choice stays open | Free-tier data terms and rate limits. Production needs a paid tier. Kept behind llm.ts |
| 6 | Voyage voyage-4 + rerank | Strong retrieval quality, and the free tier covers the demo | Another processor |
| 7 | Old version chunks are deleted on flip | Old content can never be retrieved | No "ask about v1" |
| 8 | Same-origin via a Next rewrite | Avoids cross-site cookie and CORS bugs with Better Auth | The API isn't exposed separately |
| 9 | pg-boss for ingestion jobs | Uploads don't block, retries come built in, and there's no Redis | Polling for status |
| 10 | Migrate on API boot (drizzle `migrate`), pgvector enabled via a custom first migration | `docker compose up` works from a clean clone with no manual step | Boot runs DDL; fine for a single instance |
| 11 | Embedding dimension fixed at 1024 in the schema | voyage-4 default, and HNSW needs a fixed size | Changing model dimension needs a migration and re-embed |
| 12 | Better Auth tables use text ids; domain tables get a FK to user.id with ON DELETE CASCADE | The DB enforces ownership and deleting a user removes their data | Auth schema is generated and must be regenerated if plugins are added |
| 13 | Auth guard is server-side only (requireUser on API routes); web redirects are client-side | Cookie-only proxy checks are not secure, and the API is the trust boundary | Brief flash before a redirect on protected pages |
| 14 | Better Auth (httpOnly session cookie, DB-backed) instead of hand-rolled JWT access/refresh | Same-origin app needs no token pair; revocable sessions; no custom hashing or CSRF code | One more dependency; sessions cost a DB lookup per request |
| 15 | No Postgres RLS; isolation by user_id in repository functions + cross-user test | RLS needs a non-superuser role, per-transaction SET LOCAL and worker handling: too heavy for the scope | No DB-level backstop if a repo function forgets the filter (README: defense-in-depth not built) |
| 16 | pg-boss worker runs inside the API process | No extra container or entrypoint; compose stays simple | One instance; long parses share CPU with requests |
| 17 | TXT/MD skip LlamaParse and are read as one page; PDF type checked by `%PDF-` magic bytes + MIME allowlist | Saves free-tier parse quota; client MIME alone is spoofable | TXT/MD citations show page 1 only |
| 18 | Chunk size capped by characters (~1500), not tokens | No tokenizer dependency; voyage truncates safely anyway | Chunk sizes vary in tokens |
| 19 | The three ingest-worker repo functions (`getVersionForIngest`, `saveIngestedVersion`, `markVersionFailed`) are keyed by versionId, not session user_id | A background job has no session; the owner is read from the DB and chunks get that user_id, and no route reaches these functions | An exception to "every repo function takes userId"; a future route must not call them |
| 20 | A PDF with any page LlamaParse could not parse fails the attempt (and retries), instead of going ready without those pages | Silently missing pages give refusals or partial answers with no sign of why | One bad page fails the whole document after retries |
| 21 | Upload type: declared MIME first; only for an empty or `application/octet-stream` MIME, fall back to the .pdf/.txt/.md extension | Browsers often send a generic type for .md; other declared types stay rejected | Extension is client-controlled; PDF bytes are still checked, TXT/MD content is not |
| 22 | Rerank the top 20 fused chunks, refuse below `RERANK_THRESHOLD` with no LLM call, and send only the reranked sources that clear it (max 6) | No weak context reaches the model, so it can't be quoted as an answer | Some answerable questions refuse until the threshold is tuned |
| 23 | Gemini returns JSON `{ found, answer }` with inline [n]; the server strips unknown ids and treats `!found` or zero valid ids as a refusal | A structured "not found" signal plus a server-side check, so trust doesn't rest on the prompt alone | One more parse step; a schema miss is a 5xx, not a guess |
| 24 | A refusal is an assistant message with `citations: []`; no new column | Every real answer must have at least one valid citation, so the two are equivalent | The rule lives in code, not in the schema |
| 25 | Each question is retrieved and answered standalone (no chat history in the prompt) | History could bring in uncited claims and makes refusal harder to reason about | Follow-ups that rely on context may refuse |
| 26 | `SET LOCAL hnsw.iterative_scan = relaxed_order` for the user-filtered vector leg | With many users, HNSW post-filtering can return too few of this user's chunks | Slightly out-of-order distances, which RRF + rerank absorb |
| 27 | Gemini via the Interactions API with `store: false`; a provider 429 becomes a 503 "try again" | Document text sent for answers must not be kept by the provider; a rate limit is neither a refusal nor a bug | No server-side conversation state (no history is sent anyway) |
| 28 | Re-upload adds a version via `POST /api/documents/:id/versions`; the old version stays current until the new one is ready, then one transaction flips and deletes the old chunks and file | No gap with no answers and a failed re-upload loses nothing; old content can never be retrieved | No "ask about v1"; a stale finishing version is discarded |
| 29 | Deleting a document also deletes every chat exchange (answer + its question) whose citations name it | The answer text is derived from the document, so keeping it would keep the content | Answers mixing several documents vanish whole |
| 30 | Injection detection is a small regex list that sets a `possible-prompt-injection` flag; flagged documents stay searchable | The flag warns the user; safety comes from data-only prompting and the citation check | Paraphrased attacks are not flagged |
| 31 | Eval is `eval/run.mts` (tsx, real Voyage + Gemini, committed authored docs, string-match hits, no LLM judge), not part of `npm test` | Deterministic and free of a second model's bias; tests stay offline and fast | Smoke test on ~10 pairs, not a benchmark; needs live keys |
| 32 | UI follows NotebookLM / AI Elements patterns with own Tailwind components; lucide-react icons; no shadcn runtime | Proven chat UX without Radix/cva deps | Components are maintained by us |

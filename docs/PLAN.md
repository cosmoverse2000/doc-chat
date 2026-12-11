# Plan

## User quote → design
1. **Wrong answer is worse than none, show sources.** A rerank threshold gives a refusal with no LLM call. Sources are numbered [n], and the server drops citation ids that weren't supplied. Every claim shows a doc + page chip, and the snippet can be viewed.
2. **Private.** user_id is enforced in the repository layer. Foreign ids get 404. A cross-user test proves this.
3. **Newer version.** A document has many versions. When the new version is ready, one transaction flips is_current and deletes the old version's chunks.
4. **Long PDFs with tables.** LlamaParse turns each page into markdown. Chunking is page- and heading-aware. Tables are never split mid-row and their header repeats in each chunk.
5. **Written by others.** Chunks are treated as data, there are no tools, the prompt says to ignore embedded instructions, ingestion flags injection-like text, and the UI shows a warning badge.
6. **Delete means gone.** Rows, chunks, vectors, the stored file and cited snippets in chat history are all hard-deleted.

## Data model (draft)
users/sessions (Better Auth) · documents(id, user_id, title) · document_versions(id, document_id, version, is_current, status, file_key, page_count, flags) · chunks(id, version_id, user_id, page, heading, content, tsv generated, embedding vector) · chats · messages(citations jsonb)

## Verified API notes (Context7, 2026-12-11)
- Better Auth + Express 5: `app.all("/api/auth/*splat", toNodeHandler(auth))` goes BEFORE `express.json()`. Session lookup: `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })`.
- Drizzle: native `vector('embedding', { dimensions })` with `index().using('hnsw', col.op('vector_cosine_ops'))`. tsvector is a `customType` with `.generatedAlwaysAs(sql\`to_tsvector('english', ...)\`)` and a GIN index. RRF uses raw `sql`.
- Better Auth (S2): `drizzleAdapter(db, { provider: "pg" })` from `better-auth/adapters/drizzle`; schema via `npx auth@latest generate`; client `createAuthClient` from `better-auth/react` (`signUp.email`, `signIn.email`, `signOut`, `useSession`). Next middleware cookie checks are optimistic only, so the API is the trust boundary.
- Gemini: package `@google/genai` (the old `@google/generative-ai` is deprecated). Superseded: see the S4 Gemini note below (Interactions API). Model id only from env (`GEMINI_MODEL`).
- LlamaParse: superseded; see the S3 LlamaParse note below (`@llamaindex/llama-cloud`).
- Voyage: voyage-4 embeddings. For rerank, check whether rerank-3 or rerank-2.5 is available on the free key.
- pg-boss (S3): `new PgBoss(url)`, `on('error')`, `await start()`, `await createQueue(name)` before send/work; `send(name, data, { retryLimit })`; `work(name, async ([job]) => …)` gets an array; `stop()` is graceful.
- Voyage TS (S3): package `voyageai`, `new VoyageAIClient({ apiKey })`, `embed({ input: string[], model, inputType: "document" | "query", outputDimension })` → `data[].embedding`; max 128 inputs per call.
- multer (S3): `diskStorage({ destination, filename })` (filename default is random hex, no extension); `limits.fileSize`; `fileFilter(req, file, cb)`; oversize raises `MulterError` code `LIMIT_FILE_SIZE`.
- LlamaParse TS (S3, from installed types of `@llamaindex/llama-cloud` 2.21; not in Context7): `new LlamaCloud({ apiKey })`, `client.parsing.parse({ tier, version: "latest", upload_file: createReadStream(path), output_options: { markdown: { tables: { output_tables_as_markdown: true } } }, expand: ["markdown"] })` → `markdown.pages[]` of `{ success: true, page_number, markdown }` or `{ success: false, error }`. Tiers: fast, cost_effective, agentic, agentic_plus. The old `llama-cloud-services` is deprecated; don't use it.
- multer/busboy (S3): `originalname` is already reduced to the basename. `MulterError` has no `status`, so the error middleware maps `LIMIT_FILE_SIZE` → 413.
- Drizzle (S3): columns in `sql` templates render unqualified in single-table selects; correlated subqueries must qualify the outer column explicitly.
- Voyage rerank TS (S4, Context7 + installed types): `client.rerank({ query, documents: string[], model, topK })` → `data[]` of `{ index, relevanceScore }`, sorted best first.
- Gemini (S4, gemini-api-dev skill + docs + `@google/genai` 3.9 types): use the Interactions API, not `generateContent`: `ai.interactions.create({ model, system_instruction, input, response_format: { type: "text", mime_type: "application/json", schema }, store: false })` → `interaction.output_text`. Requests are stored server-side unless `store: false`. Gemini 4 ignores `temperature`. Errors carry `status`; Voyage errors carry `statusCode`. `gemini-4-hydrogen` answered on the free key.
- Voyage free key without a payment method: 3 requests/min, 10K tokens/min. Each question is 2 calls (embed + rerank).
- pgvector (S4): a WHERE filter on an HNSW query can return fewer than LIMIT rows; iterative scans (`SET LOCAL hnsw.iterative_scan = relaxed_order`, ≥ 0.8; default `strict_order` from 1.0) keep scanning until enough rows match.

## Slices (commit after each)
- S0 Docs skeleton, rules, CLAUDE.md ✅ (this commit)
- S1 Scaffold: workspaces, docker compose (pg+pgvector), Drizzle schema, Express 5, Next 16 + Tailwind, rewrite, health check
- S2 Auth (Better Auth) + an ownership helper + cross-user test
- S3 Upload → pg-boss job → LlamaParse → chunk → Voyage embed → status shown in the UI
- S4 Hybrid retrieval + rerank + threshold refusal + Gemini answer + citation validation + chat UI with citation chips
- S5 Versioning (re-upload = new version), hard delete, injection flag + tests
- S6 Eval script, one-command run check, README, AI setup, demo

## Done when
- D1 A user can sign up and log in. A second user can't see or query the first user's docs (proved by a test).
- D2 A table-heavy PDF can be uploaded and shows status (processing / ready / failed).
- D3 Answers cite the doc and page, and the cited snippet can be viewed.
- D4 Weak retrieval gives "I couldn't find this in your documents" instead of a guess.
- D5 After re-uploading a new version, answers only come from it.
- D6 Delete removes rows, vectors, the file and cited snippets in chat history.
- D7 An injected instruction inside a doc doesn't change behaviour (test doc).
- D8 `docker compose up` starts everything from a clean clone with only .env filled in.
- D9 A small eval script (about 10 Q/A pairs) runs, and its results go in the README.
- D10 README (run, how it works, decisions, not built, risks), AI setup, AI_WRONG, demo video.
- D11 Commit history shows vertical slices. No secrets in the repo.

## Not building (README explains why)
OCR for scanned images, sharing or teams, SSO, password reset email, formats beyond PDF/TXT/MD, a deployed URL (docker compose instead), and streaming polish.

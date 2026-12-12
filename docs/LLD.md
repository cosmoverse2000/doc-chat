# Low-level design (LLD)

Modules, tables, endpoints and algorithms, as they are in the code. Context and reasons are in [HLD.md](HLD.md). Paths are under `apps/api/src/`.

## 1. Layers and modules

`routes` (HTTP) calls `services` (logic) calls `repos` (all SQL) and `ai` (one module per provider). `middleware` holds the auth guard and error mapping.

| Module | Key exports | Job |
| --- | --- | --- |
| `app.ts` | `createApp` | Mounts Better Auth first (own body parsing), then `express.json()`, routers, `errorHandler` |
| `routes/documents.ts` | `documentsRouter` | List, upload (multer), add version, get, delete |
| `routes/chats.ts` | `chatsRouter` | List, create, get, ask |
| `routes/health.ts` | `healthRouter` | `GET /api/health`: runs `select 1` |
| `services/uploads.ts` | `acceptUpload(userId, file, documentId?)` | PDF signature check, create doc/version, enqueue job |
| `services/ingest.ts` | `ingestVersion(versionId, finalAttempt)` | Read, chunk, embed, save |
| `services/chunking.ts` | `chunkPages(pages)` | Page- and heading-aware chunks, table-safe |
| `services/injection.ts` | `detectInjection(pages)` | Regex warning flag |
| `services/answer.ts` | `askInChat`, `answerQuestion` | The ask pipeline |
| `services/prompt.ts` | `SYSTEM`, `buildPrompt` | Prompt text; the only place prompts live |
| `services/citations.ts` | `validateCitations(text, n)` | Drop unknown `[n]`, return ids used |
| `services/files.ts` | `removeStoredFiles(keys)` | Delete stored files |
| `repos/documents.ts` | `listDocuments`, `getDocument`, `createDocumentWithVersion`, `addVersion`, `deleteDocument`, `getVersionForIngest`, `saveIngestedVersion`, `markVersionFailed` | Document SQL and the version/delete transactions |
| `repos/chunks.ts` | `searchChunks` | Hybrid search SQL |
| `repos/chats.ts` | `createChat`, `listChats`, `getChat`, `ownsChat`, `addExchange` | Chat SQL |
| `ai/parse.ts` | `parsePdf` | LlamaParse, markdown per page |
| `ai/embed.ts` | `embedDocuments`, `embedQuery` | Voyage embeddings |
| `ai/rerank.ts` | `rerank` | Voyage rerank |
| `ai/llm.ts` | `generateAnswer` | Gemini call, JSON answer |
| `jobs/queue.ts` | `startJobs`, `enqueueIngest` | pg-boss queue `ingest` |

## 2. Endpoints

All routes except `/api/health` and `/api/auth/*` require a session (`requireUser`). Ids are checked with `z.uuid()`.

| Method and path | Success | Errors |
| --- | --- | --- |
| `GET /api/documents` | 200 list: id, title, status, flags, createdAt | 401 |
| `POST /api/documents` (multipart `file`) | 202 same shape as list item | 400 no file, 413 too large, 415 type |
| `POST /api/documents/:id/versions` | 202 | as above, 404 not yours |
| `GET /api/documents/:id` | 200 | 404 |
| `DELETE /api/documents/:id` | 204 | 404 |
| `GET /api/chats` | 200 list | 401 |
| `POST /api/chats` | 201 chat | 401 |
| `GET /api/chats/:id` | 200 chat + messages | 404 |
| `POST /api/chats/:id/messages` `{content}` | 201 assistant message with citations | 400 invalid, 404, 503 provider busy |

Error mapping (`middleware/errors.ts`): `AppError` uses its status; `MulterError` gives 413 or 400; `ZodError` gives 400; body-parser 4xx passes through; anything else is 500 with a generic message and no document text. Provider 429/503 becomes `AppError(503)` via `rethrowIfRateLimited`.

## 3. Tables

| Table | Columns that matter | Indexes and constraints |
| --- | --- | --- |
| `documents` | id, user_id, title, created_at | index on user_id; cascade from user |
| `document_versions` | id, document_id, version, is_current, status (`processing`/`ready`/`failed`), file_key, page_count, flags (jsonb) | unique (document_id, version); **unique partial index on document_id where is_current**, so at most one current version |
| `chunks` | id, version_id, user_id, page, heading, content, `tsv` (generated `to_tsvector('english', content)`), `embedding vector(1024)` | btree user_id, version_id; GIN on tsv; **HNSW on embedding, cosine** |
| `chats` | id, user_id, title | index on user_id |
| `messages` | id, chat_id, user_id, role, content, citations (jsonb) | index on chat_id |
| `user`, `session`, `account`, `verification` | Better Auth tables | sessions and accounts cascade from user |

`citations` is stored as JSON (`documentId`, title, page, snippet), not as a foreign key, so delete can find answers by `citations @> [{documentId}]`. Dimension 1024 is `EMBEDDING_DIMENSIONS` and is also sent to Voyage as `outputDimension`.

## 4. Upload algorithm (`acceptUpload`)

1. Multer: size cap `MAX_UPLOAD_MB` (default 20), one file, extension from MIME type or, for generic types, from the filename extension (`.pdf`, `.txt`, `.md`); stored as `<uuid><ext>` in `UPLOAD_DIR`.
2. For `.pdf`, read the first 5 bytes and require `%PDF-`, else 415.
3. Title = first 200 code points of the client filename.
4. Transaction: `createDocumentWithVersion` (version 1) or `addVersion` (locks the document row `for update`, new number = max + 1; undefined means 404).
5. On any failure in steps 2 to 4 the stored file is removed.
6. `enqueueIngest(versionId)` with `retryLimit: 2`; if enqueue fails, mark the version `failed`.
7. Return 202 with status `processing`.

## 5. Ingest algorithm (`ingestVersion`)

1. `getVersionForIngest`: owner comes from the DB join, never from the job. Missing means deleted, return quietly.
2. Read pages: PDF via `parsePdf` (fails if any page failed or none returned), else the file as one page.
3. `chunkPages`, target 1500 characters:
   - A heading starts a new chunk and is remembered as the chunk's heading.
   - Text blocks are packed up to the limit; oversized text splits at line breaks, then words, then mid-word.
   - A table is its own chunks; each holds whole rows and repeats the header and separator rows.
4. `embedDocuments`: batches of 128, `inputType: "document"`.
5. `detectInjection`: three regex patterns over page markdown; match sets flag `possible-prompt-injection`.
6. `saveIngestedVersion`, one transaction:
   - Delete any earlier chunks of this version (retry safe).
   - Lock the current version row `for update`.
   - If a **newer** version is already current, this one is stale: no chunks saved, `is_current` stays false, own file is returned for removal.
   - Otherwise mark the old current non-current, delete its chunks, insert new chunks, set this version `ready` and current. Old file key is returned.
7. `removeStoredFiles` on the returned keys.
8. On error: only the final attempt calls `markVersionFailed`; the error is rethrown so pg-boss retries. A failed new version leaves the old one current.

## 6. Ask algorithm (`answerQuestion`)

| Step | Detail |
| --- | --- |
| Owner check | `ownsChat`, else 404, before any AI call |
| Embed | `embedQuery`, `inputType: "query"` |
| Retrieve | `searchChunks(userId, question, embedding, 20)` |
| Rerank | `rerank(question, texts, topK = 6)` |
| Gate | Keep results with score >= `RERANK_THRESHOLD` (default 0.4); none left means refusal, no LLM call |
| Generate | `generateAnswer(SYSTEM, buildPrompt(...))`; JSON `{found, answer}`; `store: false` |
| Verify | `found` false means refusal; `validateCitations` drops ids outside 1..n; no id left means refusal |
| Respond | Citations map each used `[n]` to documentId, title, page, snippet (the chunk text) |
| Persist | `addExchange`: question and answer in one transaction; first question names the chat (80 chars) |

**`searchChunks` SQL.** In one transaction with `hnsw.iterative_scan = relaxed_order` (HNSW filters after the scan, so it keeps scanning until enough of this user's rows match):
- `vector_hits`: current-version chunks of this user, ordered by `embedding <=> query`, limit 40.
- `keyword_hits`: same filter, `tsv @@` an OR-ed tsquery (`plainto_tsquery` terms joined with `|`), ordered by `ts_rank_cd`, limit 40.
- `fused`: sum of `1 / (60 + rank)` per chunk across both lists.
- Final select joins to `documents` with `d.user_id = userId` again, ordered by fused score, limit 20.

**Prompt shape (`buildPrompt`).** `Question: ...` then one `<source id="n" title="..." page="p">` block per chunk. Any `<source` or `</source` in chunk text is rewritten to `&lt;` so a source cannot close its own tag. `SYSTEM` says sources are data, cite `[n]`, no outside knowledge, set `found` false when not answerable.

**`validateCitations`.** Finds `[1]` or `[1, 3]` markers, filters ids to 1..sourceCount, removes markers with none valid, returns cleaned text and ids used in first-seen order.

## 7. Delete algorithm (`deleteDocument`)

One transaction: lock the owned document `for update` (undefined means 404); collect all version file keys; delete assistant messages whose citations contain the document id, plus the user question just before each; drop chats left empty and retitle the rest from their first remaining question; delete the document row (versions and chunks cascade, so vectors go too). The route then calls `removeStoredFiles` on the collected keys.

## 8. Config (`env.ts`)

Required: `DATABASE_URL`, `API_PORT`, `BETTER_AUTH_SECRET` (32+ chars), `WEB_ORIGIN`, `LLAMA_CLOUD_API_KEY`, `VOYAGE_API_KEY`, `VOYAGE_EMBED_MODEL`, `VOYAGE_RERANK_MODEL`, `GEMINI_API_KEY`, `GEMINI_MODEL`. Defaults: `RERANK_THRESHOLD` 0.4 (empty string also means 0.4), `UPLOAD_DIR` `uploads`, `MAX_UPLOAD_MB` 20. The app refuses to start on invalid env.

## 9. Constants at a glance

| Constant | Value | Where |
| --- | --- | --- |
| Chunk size | 1500 chars | `chunking.ts` |
| Embedding dimension | 1024 | `db/schema.ts` |
| Embed batch | 128 | `ai/embed.ts` |
| Candidates per leg | 40 | `repos/chunks.ts` |
| RRF k | 60 | `repos/chunks.ts` |
| Fused candidates | 20 | `services/answer.ts` |
| Sources to Gemini | 6 max | `services/answer.ts` |
| Job retries | 2 | `jobs/queue.ts` |
| Title length | 200 (document), 80 (chat) | `uploads.ts`, `repos/chats.ts` |

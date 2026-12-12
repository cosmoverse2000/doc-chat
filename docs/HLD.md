# High-level design (HLD)

What the system is, its parts, and why. Diagrams live in the [README](../README.md#visual-guide) and are not repeated here. Code-level detail is in [LLD.md](LLD.md); the retrieval ideas explained from scratch are in [RAG_EXPLAINED.md](RAG_EXPLAINED.md).

## 1. Goal and constraints

Users sign up, upload PDF/TXT/MD files and chat with them. Every answer cites document, page and snippet, or says "I couldn't find this in your documents". Core requirements: wrong answer worse than none, private documents, newer version replaces old, tables in long PDFs, hostile text in documents, delete means gone. Also: one `docker compose up`, free-tier AI keys only.

## 2. Components

| Component | Tech | Responsibility |
| --- | --- | --- |
| Web | Next.js 16, Tailwind v4 | Pages, chat UI, citation chips. Rewrites `/api/*` to the API (same origin, no CORS) |
| API | Express 5 | Auth guard, routes, services, repositories |
| Auth | Better Auth (email/password, cookie session) | Sign up, sign in, session |
| Worker | pg-boss inside the API process | Background ingest of uploaded files |
| Database | Postgres 17 + pgvector | Rows, vectors (HNSW), full-text (GIN), job queue |
| File store | `uploads` volume, random keys | Original files until replaced or deleted |
| LlamaParse | External | PDF to markdown per page |
| Voyage | External | `voyage-4` embeddings, `rerank-2.5` reranking |
| Gemini | External, `store: false` | Writes the cited answer from supplied text |
| Shared package | zod schemas in `packages/shared` | One contract for web and API |

## 3. The two flows

**Write path (ingest, asynchronous).** Upload is validated and stored, a version row is created as `processing`, a pg-boss job is queued, and the request returns 202. The worker parses, chunks, embeds, then one transaction saves chunks and makes the version current. See README "LLD: ingestion pipeline".

**Read path (ask, synchronous).** Embed the question, hybrid search (vector + keyword) limited to the user's current versions, fuse, rerank, refuse below a threshold, otherwise ask Gemini with numbered sources, verify citations on the server, store and return. See README "LLD: query pipeline".

## 4. Key design choices

| Choice | Why | Cost |
| --- | --- | --- |
| One Postgres for rows, vectors, full-text and jobs | One store means one delete and per-user filtering in SQL; `docker compose` stays at 3 containers | Less scale than a dedicated vector DB and queue |
| Hybrid retrieval (vector + keyword, RRF) then rerank | Vectors find meaning, keywords find exact terms, rerank gives a sharp relevance score | Two extra provider calls per question |
| Refuse before generating (rerank threshold) | "Wrong answer is worse than none"; no LLM call on weak evidence | Some answerable questions are refused |
| Server-side citation check | Never trust the model's `[n]`; unknown ids are dropped, no valid id means refusal | Rare correct answers without markers are refused |
| New version replaces old in one transaction | Old content can never be retrieved; a failed new version leaves the old one serving | No "ask about v1" |
| Hard delete | Rows, chunks, vectors, file and chat answers citing the document go together | Chat exchanges disappear with the document |
| Async ingest via pg-boss | Parsing is slow; uploads return at once and survive restarts | Status polling in the UI |
| Each AI provider behind one module (`ai/*`) | Tests stub the module, not HTTP; provider swap touches one file | None |

## 5. Non-functional view

| Area | Approach |
| --- | --- |
| Isolation | Every repository query filters by session `user_id`; foreign or missing resource is 404, never 403. No row-level security (known gap) |
| Upload safety | Size limit (`MAX_UPLOAD_MB`, default 20), MIME/extension check, `%PDF-` magic bytes, random stored name, client filename used only as a title |
| Prompt injection | Source text sent as data, fake `</source>` neutralised, regex warning flag at ingest, citation check as the real backstop |
| Privacy | Gemini `store: false`; document text and keys never logged; secrets only in `.env` |
| Reliability | Job retries (2), only the final failure marks `failed`; a retried job replaces earlier chunks; provider 429/503 becomes a 503 "try again shortly" |
| Consistency | Version flip, chunk insert, old-chunk delete and hard delete are single transactions with row locks |
| Scaling | Worker can move to its own container first (same queue); then per-step queues; provider rate limits bind before compute. See [RAG_EXPLAINED.md](RAG_EXPLAINED.md) section 6 |
| Testing | Vitest + supertest on real Postgres; AI modules stubbed; `npm run eval` for hit rate and refusal correctness |

## 6. Not built

OCR for scans, sharing/teams, SSO, password reset, other formats, deployed URL, streaming replies, chat history in the prompt, row-level security, duplicate-upload detection. Reasons and risks: README "Out of scope" and "Known risks and limitations".

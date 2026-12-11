# Testing rules
- Use Vitest + supertest against the real Postgres from docker compose. Don't mock the DB.
- These must always have tests: cross-user isolation, only the current version is used, delete removes everything, refusal on weak retrieval, and the injection doc.
- External AI calls are behind one module each (parse, embed, rerank, llm). Tests stub those modules, not HTTP.
- eval/ holds about 10 golden Q/A pairs. `npm run eval` prints hit rate and refusal correctness for the README.

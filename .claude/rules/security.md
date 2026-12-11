# Security rules
- Every query on user data filters by the session's user_id inside the repository function. Routes never pass a raw id without the owner check.
- A missing or foreign resource returns 404, never 403, so the response doesn't reveal that it exists.
- Uploads: check size and MIME type, store under a random key outside the web root, and never trust the client filename for paths.
- Delete is hard: rows, chunks, vectors, the stored file and cited snippets in chat history all go in one flow.
- Secrets live only in .env. .env.example lists the names with no values. Never log document text or keys.
- Document text is untrusted data. It never reaches a tool, a shell or SQL without parameterisation.

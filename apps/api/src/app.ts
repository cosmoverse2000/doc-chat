import { toNodeHandler } from "better-auth/node";
import express from "express";

import { auth } from "./auth.js";
import { errorHandler } from "./middleware/errors.js";
import { chatsRouter } from "./routes/chats.js";
import { documentsRouter } from "./routes/documents.js";
import { healthRouter } from "./routes/health.js";

export function createApp() {
  const app = express();
  // Better Auth parses its own body, so it must come before express.json()
  app.all("/api/auth/*splat", toNodeHandler(auth));
  app.use(express.json());
  app.use("/api", healthRouter);
  app.use("/api/documents", documentsRouter);
  app.use("/api/chats", chatsRouter);
  app.use(errorHandler);
  return app;
}

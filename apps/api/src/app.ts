import express from "express";

import { errorHandler } from "./middleware/errors.js";
import { healthRouter } from "./routes/health.js";

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api", healthRouter);
  app.use(errorHandler);
  return app;
}

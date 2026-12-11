import { sql } from "drizzle-orm";
import { Router } from "express";
import { healthResponseSchema } from "@doc-chat/shared";

import { db } from "../db/client.js";

export const healthRouter = Router();

healthRouter.get("/health", async (_req, res) => {
  await db.execute(sql`select 1`);
  res.json(healthResponseSchema.parse({ status: "ok", db: "up" }));
});

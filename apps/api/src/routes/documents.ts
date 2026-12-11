import { Router } from "express";
import { z } from "zod";

import { requireUser } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { getDocument, listDocuments } from "../repos/documents.js";

export const documentsRouter = Router();

documentsRouter.use(requireUser);

documentsRouter.get("/", async (req, res) => {
  res.json(await listDocuments(req.userId));
});

documentsRouter.get("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const doc = await getDocument(req.userId, id);
  if (!doc) throw new AppError(404, "Not found");
  res.json(doc);
});

import { randomUUID } from "node:crypto";
import { extname } from "node:path";

import { UPLOAD_TYPES } from "@doc-chat/shared";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";

import { env } from "../env.js";
import { requireUser } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { deleteDocument, getDocument, listDocuments } from "../repos/documents.js";
import { removeStoredFiles } from "../services/files.js";
import { acceptUpload } from "../services/uploads.js";

const GENERIC_TYPES = new Set(["", "application/octet-stream"]);
const UNSUPPORTED = "Only PDF, TXT and MD files are supported";

// Browsers often send a generic type for .md, so fall back to the extension then
function extensionFor(file: { mimetype: string; originalname: string }) {
  if (Object.hasOwn(UPLOAD_TYPES, file.mimetype)) {
    return UPLOAD_TYPES[file.mimetype as keyof typeof UPLOAD_TYPES];
  }
  const ext = extname(file.originalname).toLowerCase();
  const known: string[] = Object.values(UPLOAD_TYPES);
  return GENERIC_TYPES.has(file.mimetype) && known.includes(ext) ? ext : undefined;
}

// The stored name is random; the client filename is only used as the title
const upload = multer({
  storage: multer.diskStorage({
    destination: env.UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, `${randomUUID()}${extensionFor(file)}`),
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  defParamCharset: "utf8",
  fileFilter: (_req, file, cb) => {
    if (extensionFor(file)) cb(null, true);
    else cb(new AppError(415, UNSUPPORTED));
  },
});

export const documentsRouter = Router();

documentsRouter.use(requireUser);

documentsRouter.get("/", async (req, res) => {
  res.json(await listDocuments(req.userId));
});

documentsRouter.post("/", upload.single("file"), async (req, res) => {
  if (!req.file) throw new AppError(400, "No file uploaded");
  res.status(202).json(await acceptUpload(req.userId, req.file));
});

// Runs before multer, so a bad id is rejected before any file is written
documentsRouter.param("id", (_req, _res, next, id: string) => {
  z.uuid().parse(id);
  next();
});

documentsRouter.post("/:id/versions", upload.single("file"), async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  if (!req.file) throw new AppError(400, "No file uploaded");
  res.status(202).json(await acceptUpload(req.userId, req.file, id));
});

documentsRouter.get("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const doc = await getDocument(req.userId, id);
  if (!doc) throw new AppError(404, "Not found");
  res.json(doc);
});

documentsRouter.delete("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const fileKeys = await deleteDocument(req.userId, id);
  if (!fileKeys) throw new AppError(404, "Not found");
  await removeStoredFiles(fileKeys);
  res.status(204).end();
});

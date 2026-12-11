import { randomUUID } from "node:crypto";
import { open, rm } from "node:fs/promises";

import { UPLOAD_TYPES } from "@doc-chat/shared";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";

import { env } from "../env.js";
import { enqueueIngest } from "../jobs/queue.js";
import { requireUser } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import {
  createDocumentWithVersion,
  getDocument,
  listDocuments,
} from "../repos/documents.js";

type UploadType = keyof typeof UPLOAD_TYPES;

function isUploadType(mime: string): mime is UploadType {
  return Object.hasOwn(UPLOAD_TYPES, mime);
}

// The stored name is random; the client filename is only used as the title
const upload = multer({
  storage: multer.diskStorage({
    destination: env.UPLOAD_DIR,
    filename: (_req, file, cb) =>
      cb(null, `${randomUUID()}${UPLOAD_TYPES[file.mimetype as UploadType]}`),
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (isUploadType(file.mimetype)) cb(null, true);
    else cb(new AppError(415, "Only PDF, TXT and MD files are supported"));
  },
});

async function hasPdfSignature(path: string) {
  const handle = await open(path);
  try {
    const { buffer } = await handle.read(Buffer.alloc(5), 0, 5, 0);
    return buffer.toString("latin1") === "%PDF-";
  } finally {
    await handle.close();
  }
}

export const documentsRouter = Router();

documentsRouter.use(requireUser);

documentsRouter.get("/", async (req, res) => {
  res.json(await listDocuments(req.userId));
});

documentsRouter.post("/", upload.single("file"), async (req, res) => {
  const file = req.file;
  if (!file) throw new AppError(400, "No file uploaded");
  if (file.mimetype === "application/pdf" && !(await hasPdfSignature(file.path))) {
    await rm(file.path, { force: true });
    throw new AppError(415, "File is not a valid PDF");
  }
  const { document, version } = await createDocumentWithVersion(
    req.userId,
    file.originalname.slice(0, 200),
    file.filename,
  );
  await enqueueIngest(version.id);
  res.status(202).json({
    id: document.id,
    title: document.title,
    status: version.status,
    createdAt: document.createdAt,
  });
});

documentsRouter.get("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const doc = await getDocument(req.userId, id);
  if (!doc) throw new AppError(404, "Not found");
  res.json(doc);
});

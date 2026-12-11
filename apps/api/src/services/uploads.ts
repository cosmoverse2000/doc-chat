import { open, rm } from "node:fs/promises";
import { extname } from "node:path";

import { enqueueIngest } from "../jobs/queue.js";
import { AppError } from "../middleware/errors.js";
import {
  createDocumentWithVersion,
  markVersionFailed,
} from "../repos/documents.js";

type StoredFile = { path: string; filename: string; originalname: string };

async function hasPdfSignature(path: string) {
  const handle = await open(path);
  try {
    const { buffer } = await handle.read(Buffer.alloc(5), 0, 5, 0);
    return buffer.toString("latin1") === "%PDF-";
  } finally {
    await handle.close();
  }
}

export async function acceptUpload(userId: string, file: StoredFile) {
  let created: Awaited<ReturnType<typeof createDocumentWithVersion>>;
  try {
    if (extname(file.filename) === ".pdf" && !(await hasPdfSignature(file.path))) {
      throw new AppError(415, "File is not a valid PDF");
    }
    // Code points, so a cut never splits a character
    const title = Array.from(file.originalname).slice(0, 200).join("");
    created = await createDocumentWithVersion(userId, title, file.filename);
  } catch (err) {
    // No row points at the file, so nothing could ever delete it later
    await rm(file.path, { force: true });
    throw err;
  }
  try {
    await enqueueIngest(created.version.id);
  } catch (err) {
    // Without a job it would show "processing" forever
    await markVersionFailed(created.version.id);
    throw err;
  }
  const { document, version } = created;
  return {
    id: document.id,
    title: document.title,
    status: version.status,
    createdAt: document.createdAt,
  };
}

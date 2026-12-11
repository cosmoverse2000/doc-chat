import { rm } from "node:fs/promises";
import { join } from "node:path";

import { env } from "../env.js";

export async function removeStoredFiles(fileKeys: string[]) {
  await Promise.all(fileKeys.map((key) => rm(join(env.UPLOAD_DIR, key), { force: true })));
}

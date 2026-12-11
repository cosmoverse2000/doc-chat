import { PgBoss, type JobWithMetadata } from "pg-boss";

import { env } from "../env.js";
import { ingestVersion } from "../services/ingest.js";

const INGEST_QUEUE = "ingest";

type IngestJob = { versionId: string };

const boss = new PgBoss(env.DATABASE_URL);

export async function startJobs() {
  boss.on("error", (err) => console.error("pg-boss:", err.message));
  await boss.start();
  await boss.createQueue(INGEST_QUEUE);
  await boss.work(
    INGEST_QUEUE,
    { includeMetadata: true },
    async ([job]: JobWithMetadata<IngestJob>[]) => {
      if (job) {
        await ingestVersion(job.data.versionId, job.retryCount >= job.retryLimit);
      }
    },
  );
}

export async function enqueueIngest(versionId: string) {
  await boss.send(INGEST_QUEUE, { versionId } satisfies IngestJob, { retryLimit: 2 });
}

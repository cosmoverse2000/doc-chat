import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { loadEnv } from "vite";

// Tests hit the real compose Postgres, so make sure the schema is current
export default async function setup() {
  const { DATABASE_URL } = loadEnv("test", "../..", "");
  const db = drizzle(DATABASE_URL ?? "");
  await migrate(db, { migrationsFolder: "./src/db/migrations" });
  await db.$client.end();
}

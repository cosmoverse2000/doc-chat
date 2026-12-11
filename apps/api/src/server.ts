import { migrate } from "drizzle-orm/node-postgres/migrator";

import { createApp } from "./app.js";
import { db } from "./db/client.js";
import { env } from "./env.js";

await migrate(db, { migrationsFolder: "./src/db/migrations" });

createApp().listen(env.API_PORT, () => {
  console.log(`api listening on ${env.API_PORT}`);
});

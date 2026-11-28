import "dotenv/config";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL must be set to connect to Postgres");
}

const globalForDb = globalThis as unknown as { pool?: Pool };

const pool =
  globalForDb.pool ??
  new Pool({
    connectionString,
    max: 2,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pool = pool;
}

// Lets Vercel close idle connections before suspending the instance.
// No-op outside Vercel.
attachDatabasePool(pool);

const db = drizzle({ client: pool, relations: schema.relations });

export { pool };
export { touchVenue } from "./touch-venue";
export type Database = typeof db;
export type DbTransaction = Parameters<
  Parameters<Database["transaction"]>[0]
>[0];
export default db;

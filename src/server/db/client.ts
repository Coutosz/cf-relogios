import "server-only";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { env } from "@/server/env";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

type GlobalWithDb = typeof globalThis & { __cfDb?: Promise<Db> };
const g = globalThis as GlobalWithDb;

async function connect(): Promise<Db> {
  const { DATABASE_URL, PGLITE_DIR } = env();

  if (DATABASE_URL) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const pool = new Pool({
      connectionString: DATABASE_URL,
      max: 10,
      // Managed Postgres providers require TLS; local Postgres usually does not.
      ssl: DATABASE_URL.includes("sslmode=disable") ? false : { rejectUnauthorized: true },
    });
    return drizzle(pool, { schema });
  }

  // Local development: embedded Postgres (WASM) persisted on disk.
  const { mkdirSync } = await import("node:fs");
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  // "memory://" gives an ephemeral in-memory database (used by integration tests).
  if (!PGLITE_DIR.startsWith("memory://")) mkdirSync(PGLITE_DIR, { recursive: true });
  const client = new PGlite(PGLITE_DIR);
  await client.waitReady;
  // Both drivers expose the same query builder API.
  return drizzle(client, { schema }) as unknown as Db;
}

/** Lazily-created, process-wide database handle (survives dev hot reloads). */
export function getDb(): Promise<Db> {
  if (!g.__cfDb) {
    g.__cfDb = connect().catch((error) => {
      g.__cfDb = undefined;
      throw error;
    });
  }
  return g.__cfDb;
}

export { schema };

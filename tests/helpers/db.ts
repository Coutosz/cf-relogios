/**
 * Integration-test database: an in-memory PGlite with every migration from ./drizzle applied.
 *
 *   import { setupTestDb, resetTestDb } from "../helpers/db";
 *   beforeAll(setupTestDb);
 *   beforeEach(resetTestDb);
 *
 * `PGLITE_DIR=memory://` must be set before `@/server/env` is first evaluated, which is why
 * this module sets it at import time (import it before any server module in the test file).
 */
process.env.PGLITE_DIR = "memory://";
process.env.DATABASE_URL = "";

import { sql } from "drizzle-orm";
import type { Db } from "@/server/db/client";

type GlobalWithDb = typeof globalThis & { __cfDb?: Promise<Db> };

let ready: Promise<Db> | undefined;

/** Creates a fresh in-memory database for this test file and applies the migrations. */
export function setupTestDb(): Promise<Db> {
  ready ??= (async () => {
    // A previous test file in the same worker may have left a handle behind.
    (globalThis as GlobalWithDb).__cfDb = undefined;
    const { getDb } = await import("@/server/db/client");
    const db = await getDb();
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(db as any, { migrationsFolder: "./drizzle" });
    return db;
  })();
  return ready;
}

const TABLES = [
  "payment_events",
  "order_items",
  "orders",
  "product_images",
  "product_variants",
  "products",
  "categories",
  "coupons",
  "shipping_rates",
  "store_settings",
  "admin_audit_log",
  "admin_sessions",
  "admin_users",
  "newsletter_subscribers",
  "data_subject_requests",
];

/** Empties every table (and restarts sequences) so each test starts from a known state. */
export async function resetTestDb(): Promise<void> {
  const db = await setupTestDb();
  await db.execute(sql.raw(`TRUNCATE TABLE ${TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`));
}

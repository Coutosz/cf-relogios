/**
 * Applies pending SQL migrations from ./drizzle.
 *   npm run db:migrate
 * Uses DATABASE_URL when set (production Postgres), otherwise the local PGlite folder.
 */
import "./load-env";
import { getDb } from "@/server/db/client";

async function main() {
  const db = await getDb();
  if (process.env.DATABASE_URL) {
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    await migrate(db, { migrationsFolder: "./drizzle" });
  } else {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(db as any, { migrationsFolder: "./drizzle" });
  }
  console.log("✓ Migrações aplicadas.");
  process.exit(0);
}

main().catch((error) => {
  console.error("✗ Falha ao aplicar migrações:", error instanceof Error ? error.message : error);
  process.exit(1);
});

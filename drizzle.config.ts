import { defineConfig } from "drizzle-kit";

// `drizzle-kit generate` only reads the schema; migrations are applied by scripts/migrate.ts
// so the same command works with embedded PGlite (local) and managed Postgres (production).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  strict: true,
  verbose: false,
});

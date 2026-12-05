/**
 * E2E web server (started by playwright.config.ts → webServer).
 *
 *  1. wipes the E2E database and uploads folder (PGLITE_DIR / UPLOAD_DIR — never the dev ones);
 *  2. applies migrations and the demo seed;
 *  3. creates the QA admin (password from E2E_ADMIN_PASSWORD, generated per run);
 *  4. inserts the E2E fixtures (tests/e2e/support/fixtures.ts);
 *  5. runs `next dev` on PORT.
 *
 * PGlite is single-process, so everything above happens BEFORE the server opens the database.
 */
import { spawn, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";

const env = { ...process.env };
const { PGLITE_DIR, UPLOAD_DIR, PORT, E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD } = env;

for (const [name, dir] of Object.entries({ PGLITE_DIR, UPLOAD_DIR })) {
  // Refuse to wipe anything that is not an E2E folder (the dev database lives in .data/pglite).
  if (!dir || !path.basename(dir).endsWith("-e2e")) {
    console.error(`[e2e] ${name} precisa apontar para uma pasta *-e2e (recebido: ${dir ?? "vazio"}).`);
    process.exit(1);
  }
}
if (!PORT || !E2E_ADMIN_EMAIL || !E2E_ADMIN_PASSWORD) {
  console.error("[e2e] PORT, E2E_ADMIN_EMAIL e E2E_ADMIN_PASSWORD são obrigatórios.");
  process.exit(1);
}

rmSync(PGLITE_DIR, { recursive: true, force: true });
rmSync(UPLOAD_DIR, { recursive: true, force: true });

// Run the CLIs through this same Node binary: no shell, so arguments are passed as-is and
// stopping the server stops `next` itself (not a cmd.exe wrapper on Windows).
const bin = (pkg, file) => path.join(process.cwd(), "node_modules", pkg, file);
const TSX = bin("tsx", "dist/cli.mjs");
const NEXT = bin("next", "dist/bin/next");

function run(label, args, extraEnv = {}) {
  console.log(`[e2e] ${label}…`);
  const result = spawnSync(process.execPath, args, { stdio: "inherit", env: { ...env, ...extraEnv } });
  if (result.status !== 0) {
    console.error(`[e2e] falhou: ${label}`);
    process.exit(result.status ?? 1);
  }
}

// Same steps as `npm run db:setup`. The seed only creates an admin when ADMIN_EMAIL/ADMIN_PASSWORD
// are set: keep them out of it.
const noSeedAdmin = { ADMIN_EMAIL: "", ADMIN_PASSWORD: "" };
run("migrações", [TSX, "--conditions=react-server", "scripts/migrate.ts"], noSeedAdmin);
run("seed", [TSX, "--conditions=react-server", "scripts/seed.ts"], noSeedAdmin);
run("administrador de QA", [TSX, "--conditions=react-server", "scripts/create-admin.ts", "--email", E2E_ADMIN_EMAIL, "--name", "QA E2E"], {
  ADMIN_PASSWORD: E2E_ADMIN_PASSWORD,
});
run("fixtures de E2E", [TSX, "--conditions=react-server", "tests/e2e/support/fixtures.ts"]);

// The admin password is not needed by the app itself.
delete env.E2E_ADMIN_PASSWORD;
const server = spawn(process.execPath, [NEXT, "dev", "--port", PORT], { stdio: "inherit", env });
const stop = () => server.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
server.on("exit", (code) => process.exit(code ?? 0));

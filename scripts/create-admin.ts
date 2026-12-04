/**
 * Creates (or resets the password of) an admin user.
 *   npm run admin:create -- --email dono@loja.com.br --name "Nome" --role owner
 * The password is read from the ADMIN_PASSWORD environment variable or typed at the prompt
 * (never passed as a command-line argument, so it does not end up in shell history).
 */
import "./load-env";
import { createInterface } from "node:readline/promises";
import { eq } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { adminSessions, adminUsers } from "@/server/db/schema";
import { hashPassword, PASSWORD_MIN_LENGTH } from "@/server/auth/password";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name")?.trim() || "Administrador";
  const role = arg("role") === "staff" ? "staff" : "owner";
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Informe --email válido.");

  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question(`Senha (mín. ${PASSWORD_MIN_LENGTH} caracteres): `);
    rl.close();
  }
  if (password.length < PASSWORD_MIN_LENGTH) throw new Error("Senha muito curta.");

  const db = await getDb();
  const passwordHash = await hashPassword(password);
  const [existing] = await db.select().from(adminUsers).where(eq(adminUsers.email, email));
  if (existing) {
    await db.update(adminUsers).set({ passwordHash, name, role, active: true }).where(eq(adminUsers.id, existing.id));
    await db.delete(adminSessions).where(eq(adminSessions.userId, existing.id));
    console.log(`✓ Senha redefinida e sessões encerradas para ${email}.`);
  } else {
    await db.insert(adminUsers).values({ email, name, role, passwordHash });
    console.log(`✓ Administrador ${role} criado: ${email}`);
  }
  process.exit(0);
}

main().catch((error) => {
  console.error("✗", error instanceof Error ? error.message : error);
  process.exit(1);
});

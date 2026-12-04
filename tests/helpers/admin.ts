/** Admin session helpers for integration tests (requires the next/headers mock). */
import { hashPassword } from "@/server/auth/password";
import { ADMIN_COOKIE, createAdminSession } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { adminUsers } from "@/server/db/schema";
import { mockRequest } from "./next-headers";

export const TEST_PASSWORD = "senha-de-teste-bem-longa";

export async function createAdmin(role: "owner" | "staff" = "owner", email = `${role}@example.com`) {
  const db = await getDb();
  const [user] = await db
    .insert(adminUsers)
    .values({ email, name: role === "owner" ? "Dona Teste" : "Equipe Teste", role, passwordHash: await hashPassword(TEST_PASSWORD) })
    .returning();
  return user!;
}

/** Creates a real session row and puts its cookie in the mocked request. */
export async function signInAs(role: "owner" | "staff" = "owner") {
  const user = await createAdmin(role);
  await createAdminSession(user.id);
  if (!mockRequest.cookies.has(ADMIN_COOKIE)) throw new Error("cookie de sessão não definido");
  return user;
}

/** Runs a server action expected to redirect; returns the redirect target. */
export async function redirectTarget(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run();
    return null;
  } catch (error) {
    const digest = (error as { digest?: string }).digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) return digest.split(";")[2] ?? null;
    throw error;
  }
}

export function formData(values: Record<string, string | File>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

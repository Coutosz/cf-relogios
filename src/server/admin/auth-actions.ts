"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import type { AdminFormState } from "@/components/admin/form-state";
import { getDummyHash, verifyPassword } from "@/server/auth/password";
import { audit, createAdminSession, destroyAdminSession, getAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { adminUsers } from "@/server/db/schema";
import { sha256 } from "@/server/security/crypto";
import { clientIp, rateLimit, resetRateLimit } from "@/server/security/rate-limit";
import { fail, field } from "./forms";

const GENERIC = "E-mail ou senha inválidos.";

/**
 * Admin sign-in. Rate limited per IP and per e-mail; the same generic error for unknown
 * e-mail, inactive user or wrong password; a dummy argon2 verification keeps the timing equal.
 *
 * Every attempt is counted before the password is checked, so a burst of parallel guesses
 * cannot slip past the limit. A successful sign-in clears that e-mail's count, so signing in
 * and out repeatedly never locks the owner out (QA D11).
 */
export async function loginAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const email = field(formData, "email").trim().toLowerCase().slice(0, 160);
  const password = field(formData, "password").slice(0, 256);

  const ip = await clientIp();
  const emailKey = `admin-login-email:${sha256(email)}`;
  const byIp = rateLimit(`admin-login-ip:${ip}`, 20, 15 * 60_000);
  const byEmail = rateLimit(emailKey, 5, 15 * 60_000);
  if (!byIp.ok || !byEmail.ok) {
    return fail("Muitas tentativas. Aguarde alguns minutos e tente novamente.");
  }
  if (!email || !password) return fail(GENERIC);

  const db = await getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
  const valid = await verifyPassword(user?.active ? user.passwordHash : await getDummyHash(), password);
  if (!user || !user.active || !valid) return fail(GENERIC);

  resetRateLimit(emailKey);
  await createAdminSession(user.id);
  await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, user.id));
  await audit({ id: user.id, email: user.email, name: user.name, role: user.role }, "login", "admin_user", user.id);
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  const admin = await getAdmin();
  await destroyAdminSession();
  if (admin) await audit(admin, "logout", "admin_user", admin.id);
  redirect("/admin/login");
}

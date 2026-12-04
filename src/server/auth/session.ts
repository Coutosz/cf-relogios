import "server-only";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/server/db/client";
import { adminAuditLog, adminSessions, adminUsers } from "@/server/db/schema";
import { randomToken, sha256 } from "@/server/security/crypto";

/**
 * Admin sessions: a random 256-bit token lives only in an HttpOnly cookie; the
 * database stores its SHA-256, so a leaked database cannot be replayed as cookies.
 * Every admin page, route and server action must call `requireAdmin()` — hiding
 * UI is never treated as authorization.
 */

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

export const ADMIN_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-cf_admin" : "cf_admin";

export type AdminUser = { id: number; email: string; name: string; role: "owner" | "staff" };

export async function createAdminSession(userId: number): Promise<void> {
  const db = await getDb();
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(adminSessions).values({ id: sha256(token), userId, expiresAt });
  // Opportunistic cleanup of expired sessions.
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()));

  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroyAdminSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(adminSessions).where(eq(adminSessions.id, sha256(token)));
  }
  jar.delete(ADMIN_COOKIE);
}

/** Returns the signed-in admin or null. Memoized per request. */
export const getAdmin = cache(async (): Promise<AdminUser | null> => {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!token || token.length > 128) return null;

  const db = await getDb();
  const rows = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminSessions.userId, adminUsers.id))
    .where(
      and(
        eq(adminSessions.id, sha256(token)),
        gt(adminSessions.expiresAt, new Date()),
        eq(adminUsers.active, true),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
});

/** Use at the top of every admin page / action. Redirects to the login page otherwise. */
export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

/** For destructive or configuration actions reserved to the store owner. */
export async function requireOwner(): Promise<AdminUser> {
  const admin = await requireAdmin();
  if (admin.role !== "owner") redirect("/admin?erro=permissao");
  return admin;
}

export async function audit(admin: AdminUser, action: string, entity: string, entityId?: string | number) {
  const db = await getDb();
  await db.insert(adminAuditLog).values({
    userId: admin.id,
    action,
    entity,
    entityId: entityId === undefined ? null : String(entityId),
  });
}

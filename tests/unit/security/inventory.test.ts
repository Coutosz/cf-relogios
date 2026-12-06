/**
 * Attack-surface inventory. Server actions and route handlers are public HTTP endpoints,
 * whatever the UI shows. These tests ENUMERATE them from the source tree, so a new endpoint
 * fails here until it is reviewed (and, for the admin, until it calls requireAdmin()).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { formData, redirectTarget, signInAs } from "../../helpers/admin";
import { mockRequest } from "../../helpers/next-headers";
import { initialFormState } from "@/components/admin/form-state";
import { __resetRateLimits } from "@/server/security/rate-limit";

vi.mock("next/headers", () => import("../../helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

const ROOT = path.resolve(__dirname, "../../..");
const SRC = path.join(ROOT, "src");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const rel = (file: string) => path.relative(ROOT, file).split(path.sep).join("/");
const sources = walk(SRC).filter((f) => /\.(ts|tsx)$/.test(f));

/** Files whose top-level (or inline) "use server" directive turns functions into endpoints. */
const SERVER_ACTION_FILES = [
  // Public (rate limited + Zod/regex validated; reviewed in docs/seguranca/README.md)
  "src/server/cart/actions.ts",
  "src/server/checkout/actions.ts",
  "src/server/lgpd/actions.ts",
  "src/server/payments/fake-actions.ts",
  "src/server/admin/auth-actions.ts",
  // Off unless configured; rate limited per IP and per day; output only from Shopee's validated data
  "src/server/affiliate/actions.ts",
  // Admin (requireAdmin / requireOwner first)
  "src/server/admin/category-actions.ts",
  "src/server/admin/coupon-actions.ts",
  "src/server/admin/lgpd-actions.ts",
  "src/server/admin/order-actions.ts",
  "src/server/admin/product-actions.ts",
  "src/server/admin/settings-actions.ts",
  "src/server/admin/shipping-actions.ts",
].sort();

/** Route handlers and how each one is protected. */
const ROUTE_HANDLERS: Record<string, string> = {
  "src/app/api/admin/products/[id]/images/route.ts": "Origin = SITE_URL (CSRF) + requireAdmin() + own 5 MB body limit",
  "src/app/api/cron/expire-orders/route.ts": "Bearer CRON_SECRET (constant time)",
  "src/app/api/newsletter/unsubscribe/route.ts": "GET only redirects to the confirmation page; POST: random token + rate limit, same answer always",
  "src/app/api/webhooks/mercadopago/route.ts": "HMAC x-signature + re-fetch from the API",
  "src/app/media/[...path]/route.ts": "read-only, strict path allow-list",
};

describe("attack surface inventory", () => {
  it("lists every file with server actions", () => {
    const found = sources.filter((f) => /^\s*["']use server["'];?\s*$/m.test(readFileSync(f, "utf8"))).map(rel).sort();
    expect(found).toEqual(SERVER_ACTION_FILES);
  });

  it("lists every route handler", () => {
    const found = sources.filter((f) => /[/\\]route\.tsx?$/.test(f)).map(rel).sort();
    expect(found).toEqual(Object.keys(ROUTE_HANDLERS).sort());
  });

  it("keeps admin pages behind requireAdmin()/requireOwner()", () => {
    const pages = sources.filter((f) => rel(f).startsWith("src/app/admin/(panel)/") && /[/\\](page|layout)\.tsx$/.test(f));
    expect(pages.length).toBeGreaterThan(10);
    for (const page of pages) {
      expect(readFileSync(page, "utf8"), rel(page)).toMatch(/await require(Admin|Owner)\(\)/);
    }
  });

  it("keeps admin route handlers behind requireAdmin() and an Origin check", () => {
    const routes = Object.keys(ROUTE_HANDLERS).filter((f) => f.startsWith("src/app/api/admin/"));
    expect(routes.length).toBeGreaterThan(0);
    for (const route of routes) {
      const code = readFileSync(path.join(ROOT, route), "utf8");
      expect(code, route).toMatch(/await requireAdmin\(\)/);
      expect(code, route).toMatch(/headers\.get\("origin"\)/);
    }
  });

  it("leaves the server action body limit at Next's default (uploads have their own route)", () => {
    expect(readFileSync(path.join(ROOT, "next.config.ts"), "utf8")).not.toMatch(/bodySizeLimit/);
  });

  it("never exposes server environment variables to the browser bundle", () => {
    for (const file of sources) {
      expect(readFileSync(file, "utf8"), rel(file)).not.toMatch(/NEXT_PUBLIC_/);
    }
  });
});

describe("every exported admin action requires a session", () => {
  beforeAll(setupTestDb);
  beforeEach(async () => {
    await resetTestDb();
    __resetRateLimits();
    mockRequest.reset();
  });

  const adminFiles = SERVER_ACTION_FILES.filter((f) => f.startsWith("src/server/admin/") && !f.endsWith("auth-actions.ts"));

  /** Calls an action with whatever arguments its arity suggests: (state, fd) or (id, state, fd). */
  function call(fn: (...args: unknown[]) => Promise<unknown>) {
    const fd = formData({ confirm: "on", intent: "delete", to: "cancelled", status: "done" });
    return fn.length >= 3 ? fn(1, initialFormState, fd) : fn(initialFormState, fd);
  }

  it.each(adminFiles)("%s", async (file) => {
    const specifier = `@/${file.slice("src/".length).replace(/\.ts$/, "")}`;
    const mod = (await import(/* @vite-ignore */ specifier)) as Record<string, unknown>;
    const actions = Object.entries(mod).filter(([, v]) => typeof v === "function") as [string, (...a: unknown[]) => Promise<unknown>][];
    expect(actions.length).toBeGreaterThan(0);
    for (const [name, fn] of actions) {
      mockRequest.reset();
      expect(await redirectTarget(() => call(fn)), `${name} sem sessão`).toBe("/admin/login");
    }
  });

  it("staff cannot run owner-only operations", async () => {
    await signInAs("staff");
    const settings = await import("@/server/admin/settings-actions");
    expect(await redirectTarget(() => settings.saveSettings(initialFormState, formData({})))).toBe("/admin?erro=permissao");
  });
});

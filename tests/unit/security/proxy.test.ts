import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

const original = process.env.NODE_ENV;
afterEach(() => {
  (process.env as Record<string, string | undefined>).NODE_ENV = original;
});

const run = (path: string, init?: ConstructorParameters<typeof NextRequest>[1]) =>
  proxy(new NextRequest(new URL(path, "https://loja.example"), init));

function csp(path = "/") {
  return run(path).headers.get("content-security-policy") ?? "";
}

describe("proxy: Content-Security-Policy", () => {
  it("is nonce-based and strict in production (no unsafe-eval)", () => {
    (process.env as Record<string, string>).NODE_ENV = "production";
    const policy = csp();
    expect(policy).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]{16,}' 'strict-dynamic'(;|$)/);
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toMatch(/script-src[^;]*unsafe-inline/);
    for (const directive of ["object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", "default-src 'self'", "upgrade-insecure-requests"]) {
      expect(policy).toContain(directive);
    }
    expect(policy).not.toContain("ws:");
  });

  it("uses a fresh nonce on every request", () => {
    const nonce = (p: string) => /'nonce-([^']+)'/.exec(p)?.[1];
    expect(nonce(csp())).not.toBe(nonce(csp()));
  });

  it("only relaxes eval and websockets for the development server", () => {
    (process.env as Record<string, string>).NODE_ENV = "development";
    expect(csp()).toContain("'unsafe-eval'");
    (process.env as Record<string, string>).NODE_ENV = "test";
    expect(csp()).not.toContain("'unsafe-eval'");
  });
});

describe("proxy: private pages", () => {
  it.each(["/pedido/8f6c2a1e-1b2c-4d3e-9f00-123456789abc?t=abc", "/checkout", "/admin/login", "/pagamento-teste/x?t=abc", "/newsletter/cancelar?token=abc"])(
    "%s is never cached nor indexed",
    (path) => {
      const res = run(path);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    },
  );

  it("does not mark public pages private", () => {
    expect(run("/relogios").headers.get("cache-control")).toBeNull();
  });

  it("sends anonymous visitors of /admin to the login page (UX only; requireAdmin() authorizes)", () => {
    const res = run("/admin/pedidos?status=paid");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://loja.example/admin/login");
  });
});

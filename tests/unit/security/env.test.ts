import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { __resetEnvCache, env } from "@/server/env";

/** Production configuration must fail closed: refuse to start instead of running unsafely. */
const KEYS = [
  "NODE_ENV",
  "DATABASE_URL",
  "APP_SECRET",
  "CRON_SECRET",
  "PAYMENT_PROVIDER",
  "SITE_URL",
  "TRUSTED_PROXY_HOPS",
  "MERCADOPAGO_ACCESS_TOKEN",
  "MERCADOPAGO_WEBHOOK_SECRET",
] as const;
let saved: Record<string, string | undefined> = {};
/** process.env with NODE_ENV writable (it is read-only in the Node typings). */
const ENV = process.env as Record<string, string | undefined>;

function set(values: Partial<Record<(typeof KEYS)[number], string>>) {
  for (const key of KEYS) delete ENV[key];
  Object.assign(ENV, values);
  __resetEnvCache();
}

const PROD = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://user:pass@db.example:5432/loja?sslmode=verify-full",
};

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, ENV[k]]));
});
afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete ENV[key];
    else ENV[key] = saved[key];
  }
  __resetEnvCache();
});

describe("production environment", () => {
  it("requires a database", () => {
    set({ NODE_ENV: "production" });
    expect(() => env()).toThrow(/DATABASE_URL/);
    set(PROD);
    expect(env().DATABASE_URL).toBe(PROD.DATABASE_URL);
  });

  it("no longer knows APP_SECRET (SEC-17: it was never used); a leftover value is ignored", () => {
    set({ ...PROD, APP_SECRET: "curto" });
    expect("APP_SECRET" in env()).toBe(false);
  });

  it("never allows the fake payment provider", () => {
    set({ ...PROD, PAYMENT_PROVIDER: "fake" });
    expect(() => env()).toThrow(/fake/);
  });

  it("requires a public HTTPS SITE_URL when Mercado Pago is enabled", () => {
    for (const siteUrl of [undefined, "http://loja.example.com.br", "https://localhost:3000", "https://127.0.0.1", "https://loja.localhost"]) {
      set({ ...PROD, PAYMENT_PROVIDER: "mercadopago", ...(siteUrl ? { SITE_URL: siteUrl } : {}) });
      expect(() => env(), String(siteUrl)).toThrow(/SITE_URL/);
    }
    set({ ...PROD, PAYMENT_PROVIDER: "mercadopago", SITE_URL: "https://www.loja.example.com.br" });
    expect(env().SITE_URL).toBe("https://www.loja.example.com.br");
  });

  it("does not demand SITE_URL while online payment is off", () => {
    set({ ...PROD, PAYMENT_PROVIDER: "none" });
    expect(env().PAYMENT_PROVIDER).toBe("none");
  });

  it("validates TRUSTED_PROXY_HOPS without echoing values", () => {
    set({ TRUSTED_PROXY_HOPS: "0" });
    expect(() => env()).toThrow(/TRUSTED_PROXY_HOPS/);
    set({ TRUSTED_PROXY_HOPS: "2" });
    expect(env().TRUSTED_PROXY_HOPS).toBe(2);
    set({});
    expect(env().TRUSTED_PROXY_HOPS).toBe(1);
  });

  it("never puts secret values in the validation error", () => {
    set({ CRON_SECRET: "segredo-curto" });
    expect(() => env()).toThrow(/CRON_SECRET/);
    try {
      env();
    } catch (error) {
      expect(String(error)).not.toContain("segredo-curto");
    }
  });
});

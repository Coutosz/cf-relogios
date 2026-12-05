import { expect, test as base, type Browser } from "@playwright/test";
import { cpfFrom } from "./data";

export { expect };

/** Admin session saved by tests/e2e/setup/admin.setup.ts (git-ignored folder). */
export const ADMIN_STATE = ".data/e2e/admin-state.json";

let sequence = 0;

/**
 * Every test gets its own client address (X-Forwarded-For, read with TRUSTED_PROXY_HOPS=1), so
 * the per-IP rate limits of checkout, quotes, CEP lookup and forms never leak between tests.
 */
export const test = base.extend<{ clientIp: string }>({
  // (`provide` is Playwright's `use`, renamed so the React hooks lint rule does not trip.)
  clientIp: async ({}, provide, testInfo) => {
    sequence += 1;
    await provide(`10.${(testInfo.workerIndex % 250) + 1}.${Math.floor(sequence / 250) % 250}.${(sequence % 250) + 1}`);
  },
  extraHTTPHeaders: async ({ clientIp }, provide) => {
    await provide({ "x-forwarded-for": clientIp });
  },
});

/** Unique-per-run customer identity (the store allows 2 pending orders per e-mail/CPF). */
export function customer(tag: string) {
  const n = Date.now() % 1_000_000_000;
  const salt = Math.floor(Math.random() * 1000);
  return {
    name: "Cliente Teste QA",
    email: `qa.${tag}.${n}.${salt}@example.com`,
    phone: "(11) 98765-4321",
    cpf: cpfFrom(n * 7 + salt + tag.length * 13),
  };
}
export type Buyer = ReturnType<typeof customer>;

/** A second, signed-in admin page (storage state from the setup project) next to the shopper's. */
export async function openAdmin(browser: Browser, clientIp: string) {
  const context = await browser.newContext({
    baseURL: process.env.E2E_BASE_URL,
    storageState: ADMIN_STATE,
    extraHTTPHeaders: { "x-forwarded-for": clientIp },
  });
  const page = await context.newPage();
  return { page, close: () => context.close() };
}

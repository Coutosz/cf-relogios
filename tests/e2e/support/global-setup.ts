import type { FullConfig } from "@playwright/test";

/**
 * Runs once the web server answers. `next dev` compiles each route on its first request, so
 * the main routes are requested here, one at a time, before the parallel workers start.
 */
const ROUTES = [
  "/",
  "/relogios",
  "/relogios/linha",
  "/colecoes",
  "/colecoes/classicos",
  "/carrinho",
  "/checkout",
  "/sobre",
  "/seus-dados",
  "/nao-existe",
  "/pedido/00000000-0000-0000-0000-000000000000?t=aaaaaaaaaaaaaaaaaaaaaaaa",
  "/pagamento-teste/00000000-0000-0000-0000-000000000000?t=aaaaaaaaaaaaaaaaaaaaaaaa",
  "/admin/login",
];

export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL ?? process.env.E2E_BASE_URL!;
  for (const route of ROUTES) {
    try {
      await fetch(new URL(route, baseURL), { redirect: "manual", signal: AbortSignal.timeout(120_000) });
    } catch {
      // A slow first compile is not a failure here; the tests have their own timeouts.
    }
  }
}

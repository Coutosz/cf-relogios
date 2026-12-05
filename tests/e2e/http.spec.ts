import { expect, test } from "./support/test";

test.describe("HTTP: cabeçalhos, rotas de serviço e SEO", () => {
  test("páginas com CSP por nonce (novo a cada resposta) e cabeçalhos de segurança", async ({ request }) => {
    const nonces = new Set<string>();
    for (const path of ["/", "/relogios/linha", "/checkout"]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      const h = res.headers();
      const csp = h["content-security-policy"] ?? "";
      const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
      expect(nonce, path).toBeTruthy();
      nonces.add(nonce!);
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("object-src 'none'");
      // Every inline/external script of the page carries the nonce.
      const html = await res.text();
      const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]);
      expect(scripts.length).toBeGreaterThan(0);
      for (const tag of scripts) expect(tag, path).toContain(`nonce="${nonce}"`);
      expect(h["x-frame-options"]).toBe("DENY");
      expect(h["x-content-type-options"]).toBe("nosniff");
      expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(h["x-powered-by"]).toBeUndefined();
    }
    expect(nonces.size).toBe(3);
  });

  test("páginas privadas não são guardadas em cache nem indexadas", async ({ request }) => {
    for (const path of ["/checkout", "/pedido/00000000-0000-4000-8000-000000000000?t=aaaaaaaaaaaaaaaaaaaaaaaa", "/admin/login"]) {
      const res = await request.get(path);
      expect(res.headers()["cache-control"], path).toContain("no-store");
      expect(res.headers()["x-robots-tag"], path).toContain("noindex");
    }
  });

  test("cron de expiração exige o segredo", async ({ request }) => {
    expect((await request.post("/api/cron/expire-orders")).status()).toBe(401);
    expect((await request.post("/api/cron/expire-orders", { headers: { Authorization: "Bearer errado" } })).status()).toBe(401);
    const ok = await request.post("/api/cron/expire-orders", { headers: { Authorization: `Bearer ${process.env.E2E_CRON_SECRET}` } });
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toHaveProperty("expired");
  });

  test("webhook do Mercado Pago responde 503 quando a integração não está configurada", async ({ request }) => {
    const res = await request.post("/api/webhooks/mercadopago?data.id=123&type=payment", {
      headers: { "x-signature": "ts=1,v1=deadbeef", "x-request-id": "r1" },
      data: { type: "payment", data: { id: "123" } },
    });
    expect(res.status()).toBe(503);
  });

  test("descadastro da newsletter: GET não muda nada, só leva à confirmação", async ({ request }) => {
    const res = await request.get("/api/newsletter/unsubscribe?token=qualquer-token-de-teste-123", { maxRedirects: 0 });
    expect([302, 303, 307]).toContain(res.status());
    expect(res.headers()["location"]).toContain("/newsletter/cancelar");
  });

  test("robots.txt bloqueia áreas privadas e o sitemap lista os produtos", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    for (const path of ["/admin", "/checkout", "/pedido"]) expect(robots).toContain(`Disallow: ${path}`);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    for (const slug of ["linha", "ebano", "ambar"]) expect(sitemap).toContain(`/relogios/${slug}</loc>`);
    expect(sitemap).not.toContain("/admin");
  });
});

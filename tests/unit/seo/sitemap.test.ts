import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { setEnv } from "../../helpers/fixtures";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { getDb } from "@/server/db/client";
import { categories, products } from "@/server/db/schema";

beforeAll(setupTestDb);
beforeEach(async () => {
  await resetTestDb();
  setEnv({ SITE_URL: "https://www.exemplo.com.br/" });
});

describe("robots.txt", () => {
  it("blocks private areas and points to the sitemap on SITE_URL", () => {
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0]! : r.rules;
    expect(rule.disallow).toEqual(expect.arrayContaining(["/admin", "/checkout", "/pedido", "/api", "/pagamento-teste"]));
    expect(rule.disallow).not.toContain("/pagamento");
    expect(r.sitemap).toBe("https://www.exemplo.com.br/sitemap.xml");
  });
});

describe("sitemap.xml", () => {
  it("lists static pages, active categories and active products only", async () => {
    const db = await getDb();
    await db.insert(categories).values([
      { slug: "classicos", name: "Clássicos" },
      { slug: "oculta", name: "Oculta", active: false },
    ]);
    await db.insert(products).values([
      { slug: "relogio-ebano", name: "Ébano", priceCents: 1000 },
      { slug: "relogio-inativo", name: "Inativo", priceCents: 1000, active: false },
    ]);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        "https://www.exemplo.com.br/",
        "https://www.exemplo.com.br/relogios",
        "https://www.exemplo.com.br/colecoes",
        "https://www.exemplo.com.br/politica-de-privacidade",
        "https://www.exemplo.com.br/colecoes/classicos",
        "https://www.exemplo.com.br/relogios/relogio-ebano",
      ]),
    );
    expect(urls.join(" ")).not.toMatch(/oculta|relogio-inativo|checkout|admin|pedido/);
  });
});

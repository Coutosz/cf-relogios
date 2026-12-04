import { describe, expect, it } from "vitest";
import { store } from "@/config/store";
import { LEGAL_SLUGS, legalDocs, type LegalDoc } from "@/content/legal";

const allText = (doc: LegalDoc) =>
  [doc.title, doc.summary, ...doc.sections.flatMap((s) => [s.heading, ...s.blocks.flatMap((b) => (b.type === "ul" ? b.items : [b.text]))])];

describe("legal documents", () => {
  it.each(LEGAL_SLUGS)("%s is complete and well-formed", (slug) => {
    const doc = legalDocs[slug];
    expect(doc.slug).toBe(slug);
    expect(doc.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(doc.sections.length).toBeGreaterThan(2);
    const ids = doc.sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    for (const text of allText(doc)) expect(text.trim().length).toBeGreaterThan(0);
  });

  it("never promises a nota fiscal (the store sells as pessoa física)", () => {
    for (const slug of LEGAL_SLUGS) {
      for (const text of allText(legalDocs[slug])) {
        for (const sentence of text.split(/(?<=[.:;])\s+/)) {
          if (/nota fiscal|NF-?e\b/i.test(sentence)) expect(sentence).toMatch(/\bnão\b/i);
        }
      }
    }
  });

  it("identifies the supplier by CPF and keeps PREENCHER visible while data is missing", () => {
    const terms = allText(legalDocs["termos-de-uso"]).join("\n");
    expect(store.supplier.type).toBe("pf");
    expect(terms).toContain(`Responsável: ${store.supplier.name}`);
    expect(terms).toContain(`CPF: ${store.supplier.document}`);
    expect(terms).toContain("Decreto nº 7.962/2013");
    expect(allText(legalDocs["politica-de-privacidade"]).join("\n")).toContain("PREENCHER");
  });

  it("covers the consumer rights the brief requires", () => {
    const returns = allText(legalDocs["trocas-e-devolucoes"]).join("\n");
    expect(returns).toContain("art. 49");
    expect(returns).toContain("art. 26");
    const privacy = allText(legalDocs["politica-de-privacidade"]).join("\n");
    expect(privacy).toContain("art. 18");
    expect(privacy).toContain("/seus-dados");
  });
});

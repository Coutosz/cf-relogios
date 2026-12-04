/**
 * CONTRACT — legal / institutional documents.
 * Content owned by fullstack-engineer (reviewed by security-engineer);
 * rendering owned by creative-director (`src/app/(store)/[legal pages]`).
 *
 * Text must be truthful: anything that depends on the company (CNPJ, deadlines,
 * warranty, contacts, carriers) uses "PREENCHER" until real data is provided.
 */
export type LegalBlock =
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "note"; text: string }; // highlighted notice (e.g. "PREENCHER: ...")

export type LegalSection = { id: string; heading: string; blocks: LegalBlock[] };

export type LegalDoc = {
  slug: LegalSlug;
  title: string;
  /** One-paragraph summary shown under the title. */
  summary: string;
  /** ISO date of the last review of the text. */
  updatedAt: string;
  sections: LegalSection[];
};

export const LEGAL_SLUGS = [
  "politica-de-privacidade",
  "termos-de-uso",
  "trocas-e-devolucoes",
  "entrega",
  "pagamento",
] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

const draft = (slug: LegalSlug, title: string): LegalDoc => ({
  slug,
  title,
  summary: "Documento em elaboração.",
  updatedAt: "2026-12-04",
  sections: [{ id: "em-elaboracao", heading: "Em elaboração", blocks: [{ type: "note", text: "PREENCHER" }] }],
});

export const legalDocs: Record<LegalSlug, LegalDoc> = {
  "politica-de-privacidade": draft("politica-de-privacidade", "Política de Privacidade"),
  "termos-de-uso": draft("termos-de-uso", "Termos de Uso"),
  "trocas-e-devolucoes": draft("trocas-e-devolucoes", "Trocas, Devoluções e Arrependimento"),
  entrega: draft("entrega", "Entrega e Frete"),
  pagamento: draft("pagamento", "Formas de Pagamento"),
};

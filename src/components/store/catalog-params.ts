import type { CatalogQuery, CatalogSort } from "@/server/catalog/types";

/*
 * Catalog state lives entirely in the URL (pt-BR parameter names), so filters, sorting,
 * search and pagination are shareable and work without JavaScript (plain links and GET forms).
 */

export const SORT_OPTIONS: { value: string; sort: CatalogSort; label: string }[] = [
  { value: "relevancia", sort: "relevance", label: "Relevância" },
  { value: "novidades", sort: "newest", label: "Novidades" },
  { value: "menor-preco", sort: "price_asc", label: "Menor preço" },
  { value: "maior-preco", sort: "price_desc", label: "Maior preço" },
  { value: "nome", sort: "name", label: "Nome (A–Z)" },
];

export const PRICE_RANGES: { value: string; label: string; min?: number; max?: number }[] = [
  { value: "ate-1000", label: "Até R$ 1.000", max: 100_000 },
  { value: "1000-1500", label: "R$ 1.000 a R$ 1.500", min: 100_000, max: 150_000 },
  { value: "acima-1500", label: "Acima de R$ 1.500", min: 150_000 },
];

export type CatalogParams = {
  q: string;
  colecao: string;
  preco: string;
  estoque: boolean;
  ordem: string;
  pagina: number;
};

type Raw = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseCatalogParams(raw: Raw): CatalogParams {
  const q = first(raw.q).trim().slice(0, 80);
  const colecao = /^[a-z0-9-]{1,80}$/.test(first(raw.colecao)) ? first(raw.colecao) : "";
  const preco = PRICE_RANGES.some((r) => r.value === first(raw.preco)) ? first(raw.preco) : "";
  const ordem = SORT_OPTIONS.some((o) => o.value === first(raw.ordem)) ? first(raw.ordem) : "relevancia";
  const page = Number.parseInt(first(raw.pagina), 10);
  return {
    q,
    colecao,
    preco,
    estoque: first(raw.estoque) === "1",
    ordem,
    pagina: Number.isFinite(page) && page > 0 && page < 10_000 ? page : 1,
  };
}

export function toCatalogQuery(p: CatalogParams, fixedCategory?: string, pageSize = 12): CatalogQuery {
  const range = PRICE_RANGES.find((r) => r.value === p.preco);
  return {
    q: p.q || undefined,
    category: fixedCategory ?? (p.colecao || undefined),
    sort: SORT_OPTIONS.find((o) => o.value === p.ordem)?.sort ?? "relevance",
    minPriceCents: range?.min,
    maxPriceCents: range?.max !== undefined ? range.max - 1 : undefined,
    inStockOnly: p.estoque || undefined,
    page: p.pagina,
    pageSize,
  };
}

/** Builds a catalog URL from the current params plus a patch. Any filter change resets the page. */
export function catalogHref(basePath: string, current: CatalogParams, patch: Partial<CatalogParams>) {
  const next = { ...current, pagina: 1, ...patch };
  const sp = new URLSearchParams();
  if (next.q) sp.set("q", next.q);
  if (next.colecao) sp.set("colecao", next.colecao);
  if (next.preco) sp.set("preco", next.preco);
  if (next.estoque) sp.set("estoque", "1");
  if (next.ordem && next.ordem !== "relevancia") sp.set("ordem", next.ordem);
  if (next.pagina > 1) sp.set("pagina", String(next.pagina));
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function activeFilterCount(p: CatalogParams, includeCategory: boolean) {
  return (includeCategory && p.colecao ? 1 : 0) + (p.preco ? 1 : 0) + (p.estoque ? 1 : 0);
}

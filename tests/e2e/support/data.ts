/**
 * Test data shared by the E2E fixtures (inserted in the database) and the specs.
 * Pure module: no Playwright and no server imports.
 */

export type E2EProduct = { slug: string; name: string; sku: string; priceCents: number; stock: number };

/** Extra catalog products (no category, no photos). */
export const E2E_PRODUCTS: E2EProduct[] = [
  { slug: "ensaio-1", name: "Ensaio 1", sku: "QA-ENS-01", priceCents: 50_000, stock: 10 },
  { slug: "ensaio-2", name: "Ensaio 2", sku: "QA-ENS-02", priceCents: 65_000, stock: 10 },
  { slug: "ensaio-3", name: "Ensaio 3", sku: "QA-ENS-03", priceCents: 72_000, stock: 10 },
  { slug: "ensaio-4", name: "Ensaio 4", sku: "QA-ENS-04", priceCents: 78_000, stock: 10 },
  { slug: "ensaio-5", name: "Ensaio 5", sku: "QA-ENS-05", priceCents: 99_000, stock: 10 },
];

export type E2ECoupon = { code: string; type: "percent" | "fixed"; value: number; minSubtotalCents?: number };

export const E2E_COUPONS: E2ECoupon[] = [
  /** 5%: smaller than the PIX 10% → on PIX the PIX discount wins. */
  { code: "QA5", type: "percent", value: 500 },
  /** 20%: larger than PIX → the coupon wins even when paying with PIX. */
  { code: "QA20", type: "percent", value: 2000 },
  /** Requires R$ 10.000 of products. */
  { code: "QAMIN", type: "percent", value: 1000, minSubtotalCents: 1_000_000 },
];

/** Seed catalog (scripts/seed-data.ts) as the storefront shows it. */
export const SEED = {
  ebano: { name: "Ébano", priceCents: 129_000, stock: 6 },
  marfim: { name: "Marfim", priceCents: 119_000, stock: 8 },
  atlantico: { name: "Atlântico", priceCents: 159_000, stock: 5 },
  basalto: { name: "Basalto", priceCents: 139_000, stock: 4 },
  linha: {
    name: "Linha",
    priceCents: 89_000,
    variants: { aco: "Pulseira de malha em tom aço", couro: "Pulseira de couro preta" },
  },
  grafite: { name: "Grafite", priceCents: 95_000, stock: 0 },
  ambar: { name: "Âmbar", priceCents: 189_000, stock: 3 },
  meiaNoite: { name: "Meia-Noite", priceCents: 179_000, stock: 5 },
} as const;

/** Example shipping (scripts/seed-data.ts): Sudeste R$ 29,90; Sul R$ 34,90. */
export const SHIPPING = { SP: 2_990, RS: 3_490 } as const;

/** CEPs used by the tests (only the range matters for the store; ViaCEP is optional). */
export const CEP = {
  sp: { cep: "01310-100", street: "Avenida Paulista", district: "Bela Vista", city: "São Paulo", uf: "SP" },
  rs: { cep: "90010-150", street: "Rua dos Andradas", district: "Centro Histórico", city: "Porto Alegre", uf: "RS" },
} as const;

/** "R$ 1.161,00" — Intl output with a normal space (Playwright normalizes the NBSP). */
export function brl(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100).replace(/ /g, " ");
}

/** RegExp that finds an amount inside longer text (any whitespace after "R$"). */
export function moneyRe(cents: number): RegExp {
  return new RegExp(brl(cents).replace(/[.$]/g, "\\$&").replace(" ", "\\s"));
}

/** Valid CPF (check digits computed) derived from any integer seed. */
export function cpfFrom(seed: number): string {
  const base = String(100_000_000 + (Math.abs(Math.trunc(seed)) % 800_000_000)).slice(0, 9).split("").map(Number);
  if (base.every((d) => d === base[0])) base[8] = (base[8]! + 1) % 10;
  const digit = (nums: number[]) => {
    const sum = nums.reduce((acc, n, i) => acc + n * (nums.length + 1 - i), 0);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const d1 = digit(base);
  const d2 = digit([...base, d1]);
  const all = [...base, d1, d2].join("");
  return `${all.slice(0, 3)}.${all.slice(3, 6)}.${all.slice(6, 9)}-${all.slice(9)}`;
}

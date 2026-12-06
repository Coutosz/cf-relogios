import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { AffiliateOffer } from "./types";

/*
 * Shopee Affiliate Open API (Brazil): one GraphQL endpoint, signed with the App ID and secret
 * shown in the affiliate panel (affiliate.shopee.com.br → Open API) once the account is approved.
 * Only `productOfferV2` is used: it searches offers by keyword and returns `offerLink`, the link
 * already tracked for this affiliate account. Nothing is scraped.
 *
 * The response is validated item by item: an offer missing a field, or whose link does not point to
 * Shopee over HTTPS, is dropped. If Shopee renames a field, the assistant shows nothing (fails
 * closed) instead of showing something wrong. Confirm field names against the docs in the Open API
 * panel when the credentials arrive.
 */

export const SHOPEE_ENDPOINT = "https://open-api.affiliate.shopee.com.br/graphql";

/** Header documented by Shopee: SHA256(AppId + Timestamp + Payload + Secret), hex. */
export function shopeeAuthorization(appId: string, secret: string, payload: string, timestamp: number): string {
  const signature = createHash("sha256").update(`${appId}${timestamp}${payload}${secret}`).digest("hex");
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`;
}

/** Letters, digits, spaces and hyphens only, at most 60 characters: safe inside a GraphQL string. */
export function cleanKeyword(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} -]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
    .trim();
}

/** "129.9" / 129.9 → 12990. Anything that is not a positive amount with up to 2 decimals → null. */
export function decimalToCents(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const text = typeof value === "number" ? (Number.isFinite(value) ? value.toFixed(2) : "") : value.trim();
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

function httpsUrl(raw: string | null | undefined, allowed: (host: string) => boolean): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && !url.username && !url.password && allowed(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}

const isShopeeHost = (host: string) => host === "shopee.com.br" || host.endsWith(".shopee.com.br");
/** Shopee's image CDN. Keep in sync with `images.remotePatterns` in next.config.ts. */
export const isShopeeImageHost = (host: string) => host.endsWith(".susercontent.com") || host === "cf.shopee.com.br";

const amount = z.union([z.string(), z.number()]).nullish();
const nodeSchema = z.object({
  itemId: z.union([z.string(), z.number()]),
  productName: z.string().trim().min(1).max(300),
  priceMin: amount,
  priceMax: amount,
  imageUrl: z.string().nullish(),
  shopName: z.string().nullish(),
  offerLink: z.string(),
});
const responseSchema = z.object({
  data: z.object({ productOfferV2: z.object({ nodes: z.array(z.unknown()) }).nullish() }).nullish(),
  errors: z.array(z.unknown()).nullish(),
});

/** Turns one raw node into an offer, or null when anything needed is missing or unsafe. */
export function toOffer(raw: unknown): AffiliateOffer | null {
  const parsed = nodeSchema.safeParse(raw);
  if (!parsed.success) return null;
  const node = parsed.data;
  const link = httpsUrl(node.offerLink, isShopeeHost);
  const priceCents = decimalToCents(node.priceMin);
  if (!link || priceCents === null) return null;
  const maxPriceCents = decimalToCents(node.priceMax);
  return {
    source: "shopee",
    id: String(node.itemId),
    name: node.productName,
    priceCents,
    maxPriceCents: maxPriceCents !== null && maxPriceCents > priceCents ? maxPriceCents : null,
    imageUrl: httpsUrl(node.imageUrl, isShopeeImageHost),
    shopName: node.shopName?.trim() || null,
    link,
  };
}

export class ShopeeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShopeeError";
  }
}

type SearchOptions = {
  appId: string;
  secret: string;
  keyword: string;
  limit?: number;
  endpoint?: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
};

/** Searches Shopee offers by keyword (sorted by relevance). Throws ShopeeError on any API failure. */
export async function searchShopeeOffers(options: SearchOptions): Promise<AffiliateOffer[]> {
  const keyword = cleanKeyword(options.keyword);
  if (!keyword) return [];
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 50);
  // Inline arguments, as in Shopee's own examples; the keyword is reduced to safe characters above.
  const query = `{ productOfferV2(keyword: ${JSON.stringify(keyword)}, sortType: 1, page: 1, limit: ${limit}) { nodes { itemId productName priceMin priceMax imageUrl shopName offerLink } } }`;
  const payload = JSON.stringify({ query });
  const timestamp = Math.floor((options.now ?? Date.now)() / 1000);

  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(options.endpoint ?? SHOPEE_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: shopeeAuthorization(options.appId, options.secret, payload, timestamp),
      },
      body: payload,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new ShopeeError("Shopee: sem resposta");
  }
  if (!response.ok) throw new ShopeeError(`Shopee: HTTP ${response.status}`);

  const body = responseSchema.safeParse(await response.json().catch(() => null));
  if (!body.success) throw new ShopeeError("Shopee: resposta inesperada");
  if (body.data.errors?.length) throw new ShopeeError("Shopee: erro na consulta");
  const nodes = body.data.data?.productOfferV2?.nodes ?? [];

  const seen = new Set<string>();
  const offers: AffiliateOffer[] = [];
  for (const raw of nodes) {
    const offer = toOffer(raw);
    if (offer && !seen.has(offer.id)) {
      seen.add(offer.id);
      offers.push(offer);
    }
  }
  return offers;
}

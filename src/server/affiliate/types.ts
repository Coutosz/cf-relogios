/** Assistant DTOs shared with the client component (no secrets here). */

/** A product sold by a partner marketplace, reached through our tracked affiliate link. */
export type AffiliateOffer = {
  source: "shopee";
  id: string;
  name: string;
  /** Lowest price at search time, in cents. */
  priceCents: number;
  /** Set when the listing has options at higher prices. */
  maxPriceCents: number | null;
  imageUrl: string | null;
  shopName: string | null;
  /** Tracked affiliate link (HTTPS, Shopee host). */
  link: string;
};

export type AssistantState =
  | { status: "idle"; text: string }
  | { status: "error"; text: string; message: string }
  | { status: "done"; text: string; summary: string; offers: AffiliateOffer[] };

/** Catalog DTOs shared between server queries and UI components (no secrets here). */

export type ImageRef = { url: string; alt: string; width: number; height: number };

export type ProductCard = {
  id: number;
  slug: string;
  name: string;
  shortDescription: string;
  priceCents: number;
  /** Unit price with the PIX discount (equals priceCents when not eligible). */
  pixPriceCents: number;
  pixEligible: boolean;
  pixDiscountBps: number;
  category: { slug: string; name: string } | null;
  image: ImageRef | null;
  /** Second photo, revealed on hover in product cards. */
  hoverImage: ImageRef | null;
  inStock: boolean;
  /** True while photos are illustrative placeholders. */
  illustrativeImages: boolean;
  featured: boolean;
};

export type ProductVariantDTO = {
  id: number;
  name: string;
  sku: string;
  priceCents: number;
  pixPriceCents: number;
  stock: number;
};

export type ProductDetail = ProductCard & {
  description: string;
  seoTitle: string | null;
  seoDescription: string | null;
  categoryId: number | null;
  images: ImageRef[];
  variants: ProductVariantDTO[];
  /** Only confirmed technical data; empty fields are omitted. */
  specs: { label: string; value: string }[];
};

export const CATALOG_SORTS = ["relevance", "price_asc", "price_desc", "newest", "name"] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

export type CatalogQuery = {
  q?: string;
  category?: string;
  sort?: CatalogSort;
  minPriceCents?: number;
  maxPriceCents?: number;
  inStockOnly?: boolean;
  page?: number;
  pageSize?: number;
};

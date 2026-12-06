import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { PixBadge, PriceBlock } from "@/components/ui/price";
import type { ProductCard as ProductCardData } from "@/server/catalog/types";
import { watchTransitionName } from "./transition-names";


/**
 * Catalog card, set like an entry of a technical sheet: index and collection in mono, the photo
 * on its dark plate (crop marks and the second photo on hover/focus), the name in expanded
 * capitals and the prices in mono. The whole card is one link.
 */
export function ProductCard({
  product,
  index,
  eager = false,
  headingLevel = "h3",
  morph = true,
  sizes = "(min-width: 1440px) 20rem, (min-width: 1280px) 23vw, (min-width: 768px) 31vw, 46vw",
}: {
  product: ProductCardData;
  index?: number;
  /** Above the fold: load at once with high priority (the first cards of a listing). */
  eager?: boolean;
  headingLevel?: "h2" | "h3";
  /** Takes part in the card → product page photo morph (one card per slug on a page). */
  morph?: boolean;
  sizes?: string;
}) {
  const Heading = headingLevel;
  const hasPix = product.pixEligible && product.pixPriceCents < product.priceCents;

  const plate = (
    <div className="plate plate-vignette aspect-[4/5]">
      {product.image ? (
        <Image
          src={product.image.url}
          alt={product.image.alt || product.name}
          fill
          sizes={sizes}
          loading={eager ? "eager" : undefined}
          fetchPriority={eager ? "high" : undefined}
          className={cn(
            "object-cover transition-[transform,opacity] duration-[900ms] ease-luxe group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100",
            !product.inStock && "opacity-55 grayscale-[0.5]",
            product.hoverImage && "group-hover:opacity-0 group-focus-visible:opacity-0",
          )}
        />
      ) : (
        <div className="label absolute inset-0 flex items-center justify-center text-mist">Sem foto</div>
      )}
      {product.hoverImage ? (
        <Image
          src={product.hoverImage.url}
          alt=""
          aria-hidden="true"
          fill
          sizes={sizes}
          className="scale-[1.02] object-cover opacity-0 transition-[transform,opacity] duration-[900ms] ease-luxe group-hover:scale-100 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
        />
      ) : null}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-[2] flex items-start justify-between gap-2">
        {hasPix && product.inStock ? <PixBadge bps={product.pixDiscountBps} className="bg-night/60" /> : <span />}
        {!product.inStock ? (
          <Badge tone="muted" className="bg-night/60 text-paper/80">
            Esgotado
          </Badge>
        ) : null}
      </div>
    </div>
  );

  return (
    <article className="group relative">
      <Link href={`/relogios/${product.slug}`} className="block focus-visible:outline-offset-[10px]">
        <div className="eyebrow mb-3 flex items-baseline justify-between gap-3 text-mist">
          {index !== undefined ? (
            <span aria-hidden="true" className="num text-gold">
              {String(index + 1).padStart(2, "0")}
            </span>
          ) : null}
          {product.category ? <span className="truncate">{product.category.name}</span> : null}
        </div>
        <div className="cropmarks">
          {morph ? (
            <ViewTransition name={watchTransitionName(product.slug)} share="morph" default="none">
              {plate}
            </ViewTransition>
          ) : (
            plate
          )}
        </div>
        <div className="mt-4 flex flex-col gap-2.5">
          <Heading className="title-x break-words text-name-xs text-ivory transition-colors group-hover:text-gold sm:text-name xl:text-name-md">
            {product.name}
          </Heading>
          <PriceBlock
            priceCents={product.priceCents}
            pixPriceCents={product.pixPriceCents}
            pixEligible={product.pixEligible}
            pixDiscountBps={product.pixDiscountBps}
          />
        </div>
      </Link>
    </article>
  );
}

/**
 * Product grid drawn on hairlines: each cell has a rule on its left (except the first of a row)
 * and a rule on top, so the catalog reads like a printed index.
 */
export function ProductGrid({
  products,
  eagerCount = 0,
  headingLevel,
  morph = true,
  numbered = true,
  startIndex = 0,
  layout = "wide",
  className,
}: {
  products: ProductCardData[];
  /** How many of the first cards load eagerly (above the fold). */
  eagerCount?: number;
  headingLevel?: "h2" | "h3";
  morph?: boolean;
  numbered?: boolean;
  /** Number of the first card (catalog pages continue the count). */
  startIndex?: number;
  /** wide: 2 / 4 columns (sets of 4 or 8 never leave an orphan) · sidebar (next to the filters): 2 / 3 columns. */
  layout?: "wide" | "sidebar";
  className?: string;
}) {
  const wide = layout === "wide";
  return (
    <ul className={cn("-mx-2.5 grid grid-cols-2 sm:-mx-3 xl:-mx-4", wide ? "lg:grid-cols-4" : "md:grid-cols-3", className)}>
      {products.map((p, i) => (
        <li
          key={p.id}
          className={cn(
            "border-t border-l border-line px-2.5 pt-3 pb-9 sm:px-3 xl:px-4 xl:pb-12",
            wide
              ? "max-lg:[&:nth-child(2n+1)]:border-l-transparent lg:[&:nth-child(4n+1)]:border-l-transparent"
              : "max-md:[&:nth-child(2n+1)]:border-l-transparent md:[&:nth-child(3n+1)]:border-l-transparent",
          )}
        >
          <ProductCard
            product={p}
            index={numbered ? startIndex + i : undefined}
            eager={i < eagerCount}
            headingLevel={headingLevel}
            morph={morph}
            sizes={wide ? "(min-width: 1440px) 20rem, (min-width: 1024px) 23vw, 46vw" : undefined}
          />
        </li>
      ))}
    </ul>
  );
}

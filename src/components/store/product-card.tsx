import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { PixBadge, PriceBlock } from "@/components/ui/price";
import type { ProductCard as ProductCardData } from "@/server/catalog/types";

/**
 * Catalog card: the second photo fades in on hover/focus (CSS only), PIX price first.
 * The whole card is one link; the heading level is configurable for the page outline.
 */
export function ProductCard({
  product,
  priority = false,
  headingLevel = "h3",
  sizes = "(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw",
}: {
  product: ProductCardData;
  priority?: boolean;
  headingLevel?: "h2" | "h3";
  sizes?: string;
}) {
  const Heading = headingLevel;
  const hasPix = product.pixEligible && product.pixPriceCents < product.priceCents;
  return (
    <article className="group relative">
      <Link href={`/relogios/${product.slug}`} className="block focus-visible:outline-offset-4">
        <div className="relative aspect-[4/5] overflow-hidden bg-ink-2">
          {product.image ? (
            <Image
              src={product.image.url}
              alt={product.image.alt || product.name}
              fill
              sizes={sizes}
              priority={priority}
              className={cn(
                "object-cover transition-[transform,opacity] duration-[900ms] ease-luxe group-hover:scale-[1.035] motion-reduce:transition-none motion-reduce:group-hover:scale-100",
                !product.inStock && "opacity-60 grayscale-[0.4]",
                product.hoverImage && "group-hover:opacity-0 group-focus-visible:opacity-0",
              )}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-mist">Sem foto</div>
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
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
            {hasPix && product.inStock ? <PixBadge bps={product.pixDiscountBps} className="bg-ink/70 backdrop-blur-sm" /> : <span />}
            {!product.inStock ? (
              <Badge tone="muted" className="bg-ink/70 backdrop-blur-sm">
                Esgotado
              </Badge>
            ) : null}
          </div>
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-gold transition-transform duration-[600ms] ease-luxe group-hover:scale-x-100 motion-reduce:transition-none"
          />
        </div>
        <div className="mt-4 flex flex-col gap-1.5">
          {product.category ? <p className="eyebrow text-mist">{product.category.name}</p> : null}
          <Heading className="font-serif text-[1.375rem] leading-tight text-ivory transition-colors group-hover:text-gold-soft">
            {product.name}
          </Heading>
          <PriceBlock
            priceCents={product.priceCents}
            pixPriceCents={product.pixPriceCents}
            pixEligible={product.pixEligible}
            pixDiscountBps={product.pixDiscountBps}
            className="mt-1"
          />
        </div>
      </Link>
    </article>
  );
}

export function ProductGrid({
  products,
  priorityCount = 0,
  headingLevel,
  className,
}: {
  products: ProductCardData[];
  priorityCount?: number;
  headingLevel?: "h2" | "h3";
  className?: string;
}) {
  return (
    <ul className={cn("grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4 xl:gap-x-8", className)}>
      {products.map((p, i) => (
        <li key={p.id} className="enter-card" style={{ ["--i" as string]: Math.min(i, 8) }}>
          <ProductCard product={p} priority={i < priorityCount} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}

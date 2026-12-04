import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MinuteTrack } from "@/components/brand/motifs";
import { Gallery } from "@/components/store/gallery";
import { PageTransition } from "@/components/store/page-transition";
import { ProductGrid } from "@/components/store/product-card";
import { ProductPurchase } from "@/components/store/product-purchase";
import { SectionHeading } from "@/components/store/section-heading";
import { TrustList } from "@/components/store/trust";
import { ChevronRightIcon, InfoIcon, TruckIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/reveal";
import { formatBRL } from "@/lib/money";
import { getProductBySlug, getRelatedProducts } from "@/server/catalog/queries";
import type { ProductDetail } from "@/server/catalog/types";
import { getStorefrontConfig } from "@/server/storefront";

export async function generateMetadata({ params }: PageProps<"/relogios/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Produto não encontrado" };
  const description = product.seoDescription || product.shortDescription;
  const image = product.images[0];
  return {
    title: product.seoTitle || product.name,
    description,
    alternates: { canonical: `/relogios/${product.slug}` },
    openGraph: {
      title: product.seoTitle || product.name,
      description,
      images: image ? [{ url: image.url, width: image.width, height: image.height, alt: image.alt }] : undefined,
    },
  };
}

function productJsonLd(product: ProductDetail, siteUrl: string) {
  const abs = (path: string) => new URL(path, siteUrl).toString();
  const inStock = product.variants.some((v) => v.stock > 0);
  const prices = product.variants.map((v) => v.priceCents);
  const low = prices.length ? Math.min(...prices) : product.priceCents;
  const high = prices.length ? Math.max(...prices) : product.priceCents;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription || undefined,
    image: product.images.map((i) => abs(i.url)),
    sku: product.variants.length === 1 ? product.variants[0]!.sku : undefined,
    category: product.category?.name,
    url: abs(`/relogios/${product.slug}`),
    offers:
      low === high
        ? {
            "@type": "Offer",
            price: (low / 100).toFixed(2),
            priceCurrency: "BRL",
            availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            url: abs(`/relogios/${product.slug}`),
          }
        : {
            "@type": "AggregateOffer",
            lowPrice: (low / 100).toFixed(2),
            highPrice: (high / 100).toFixed(2),
            priceCurrency: "BRL",
            offerCount: product.variants.length,
            availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          },
  };
}

export default async function ProductPage({ params }: PageProps<"/relogios/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const [config, related, nonce] = await Promise.all([
    getStorefrontConfig(),
    getRelatedProducts(product, 4),
    headers().then((h) => h.get("x-nonce") ?? undefined),
  ]);
  const siteUrl = process.env.SITE_URL || "http://localhost:3000";
  const paragraphs = product.description
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <PageTransition>
      <script
        type="application/ld+json"
        nonce={nonce}
        // JSON.stringify output is escaped for "<" so it cannot close the script element.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product, siteUrl)).replace(/</g, "\\u003c") }}
      />
      <div className="mx-auto max-w-[var(--container-page)] px-5 pt-6 lg:px-8 lg:pt-10">
        <nav aria-label="Trilha de navegação" className="mb-6 lg:mb-8">
          <ol className="flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-mist">
            <li>
              <Link href="/relogios" className="hover:text-ivory">
                Relógios
              </Link>
            </li>
            {product.category ? (
              <li className="flex items-center gap-1.5">
                <ChevronRightIcon size={12} />
                <Link href={`/colecoes/${product.category.slug}`} className="hover:text-ivory">
                  {product.category.name}
                </Link>
              </li>
            ) : null}
            <li className="flex items-center gap-1.5">
              <ChevronRightIcon size={12} />
              <span aria-current="page" className="text-ivory/85">
                {product.name}
              </span>
            </li>
          </ol>
        </nav>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16 xl:gap-20">
          <div className="enter-fade" style={{ ["--i" as string]: -4 }}>
            <Gallery images={product.images} name={product.name} illustrative={product.illustrativeImages} />
          </div>

          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="enter-rise" style={{ ["--i" as string]: -1 }}>
              {product.category ? <p className="eyebrow text-gold">{product.category.name}</p> : null}
              <h1 className="mt-3 text-display-lg">{product.name}</h1>
              {product.shortDescription ? (
                <p className="mt-4 max-w-md text-[1.0625rem] leading-relaxed text-ivory/80">{product.shortDescription}</p>
              ) : null}
            </div>
            <MinuteTrack className="enter-line my-8" />
            <div className="enter-rise" style={{ ["--i" as string]: 1 }}>
              <ProductPurchase
                name={product.name}
                variants={product.variants}
                pixEligible={product.pixEligible}
                pixDiscountBps={product.pixDiscountBps}
                maxInstallments={config.maxInstallments}
              />
              <div className="mt-8 flex gap-3 border border-line p-4 text-[0.875rem] text-ivory/85">
                <TruckIcon size={20} className="mt-0.5 shrink-0 text-gold" />
                <p>
                  O frete e o prazo são calculados pelo CEP na sacola e no checkout.
                  {config.freeShippingThresholdCents ? (
                    <> Frete grátis em compras a partir de {formatBRL(config.freeShippingThresholdCents)}.</>
                  ) : null}{" "}
                  <Link href="/entrega" className="link-underline text-ivory hover:text-gold">
                    Regras de entrega
                  </Link>
                </p>
              </div>
              <TrustList
                pixEnabled={false}
                pixDiscountBps={config.pixDiscountBps}
                layout="stack"
                className="mt-6"
              />
            </div>
          </div>
        </div>

        <div className="mt-20 grid gap-14 border-t border-line pt-14 lg:mt-28 lg:grid-cols-2 lg:gap-20">
          <Reveal as="section" className="min-w-0">
            <h2 className="text-display-sm">Sobre o modelo</h2>
            <div className="prose-cf mt-6 max-w-[var(--container-prose)]">
              {paragraphs.length ? paragraphs.map((p, i) => <p key={i}>{p}</p>) : <p>{product.shortDescription}</p>}
            </div>
            {product.illustrativeImages ? (
              <p className="mt-6 flex items-start gap-2 text-[0.8125rem] text-mist">
                <InfoIcon size={15} className="mt-0.5 shrink-0" />
                As imagens desta página são ilustrativas e podem não representar o produto em todos os detalhes.
              </p>
            ) : null}
          </Reveal>
          <Reveal as="section" delay={120} className="min-w-0">
            <h2 className="text-display-sm">Especificações</h2>
            {product.specs.length ? (
              <dl className="mt-6 border-t border-line">
                {product.specs.map((s) => (
                  <div key={s.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 border-b border-line py-3.5">
                    <dt className="text-[0.875rem] text-mist">{s.label}</dt>
                    <dd className="text-[0.9375rem] text-ivory">{s.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-6 max-w-md text-[0.9375rem] leading-relaxed text-mist">
                As especificações técnicas deste modelo ainda não foram publicadas. Se precisar de alguma informação antes
                da compra, fale com o{" "}
                <Link href="/atendimento" className="link-underline text-ivory hover:text-gold">
                  atendimento
                </Link>
                .
              </p>
            )}
          </Reveal>
        </div>

        {related.length ? (
          <section aria-labelledby="relacionados" className="mt-24 lg:mt-32">
            <SectionHeading
              id="relacionados"
              eyebrow="Continue explorando"
              title="Você também pode gostar"
              action={
                <Link href="/relogios" className="label link-draw text-ivory/85 hover:text-ivory">
                  Ver todos
                </Link>
              }
            />
            <ProductGrid products={related} className="mt-10 xl:grid-cols-4" />
          </section>
        ) : null}
      </div>
    </PageTransition>
  );
}

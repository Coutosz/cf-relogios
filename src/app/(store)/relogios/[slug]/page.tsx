import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/store/gallery";
import { PageTransition } from "@/components/store/page-transition";
import { ProductGrid } from "@/components/store/product-card";
import { ProductPurchase } from "@/components/store/product-purchase";
import { pixRuleText } from "@/components/store/pix-rule";
import { SectionHeading } from "@/components/store/section-heading";
import { TURNTABLES } from "@/components/store/turntables.generated";
import { ArrowRightIcon, InfoIcon } from "@/components/ui/icons";
import { formatBRL } from "@/lib/money";
import { getProductBySlug, getRelatedProducts } from "@/server/catalog/queries";
import type { ProductDetail } from "@/server/catalog/types";
import { getStoreSettings } from "@/server/settings";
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
  const [config, settings, related, nonce] = await Promise.all([
    getStorefrontConfig(),
    getStoreSettings(),
    getRelatedProducts(product, 4),
    headers().then((h) => h.get("x-nonce") ?? undefined),
  ]);
  const siteUrl = process.env.SITE_URL || "http://localhost:3000";
  const paragraphs = product.description
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const refs = product.variants.map((v) => v.sku).filter(Boolean);
  const spin = product.illustrativeImages ? (TURNTABLES[product.slug] ?? null) : null;
  const pixRule = pixRuleText(settings);

  // Spec sheet: catalogue facts first, then only the technical data confirmed in the admin.
  const sheet: { label: string; value: string }[] = [
    ...(refs.length ? [{ label: refs.length > 1 ? "Referências" : "Referência", value: refs.join(" · ") }] : []),
    ...(product.category ? [{ label: "Coleção", value: product.category.name }] : []),
    ...(product.variants.length > 1 ? [{ label: "Opções", value: product.variants.map((v) => v.name).join(" · ") }] : []),
    ...product.specs,
    ...(product.illustrativeImages ? [{ label: "Imagens", value: "Renders 3D ilustrativos" }] : []),
  ];

  return (
    <PageTransition>
      <script
        type="application/ld+json"
        nonce={nonce}
        // JSON.stringify output is escaped for "<" so it cannot close the script element.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product, siteUrl)).replace(/</g, "\\u003c") }}
      />
      <div className="sheet-frame">
        <nav aria-label="Trilha de navegação" className="border-b border-line py-3">
          <ol className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1 text-mist">
            <li>
              <Link href="/relogios" className="link-draw hover:text-ivory">
                Relógios
              </Link>
            </li>
            {product.category ? (
              <li className="flex items-center gap-2">
                <span aria-hidden="true">/</span>
                <Link href={`/colecoes/${product.category.slug}`} className="link-draw hover:text-ivory">
                  {product.category.name}
                </Link>
              </li>
            ) : null}
            <li className="flex items-center gap-2">
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="text-ivory">
                {product.name}
              </span>
            </li>
          </ol>
        </nav>

        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-10 lg:mt-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <Gallery
              images={product.images}
              name={product.name}
              slug={product.slug}
              illustrative={product.illustrativeImages}
              spin={spin}
            />
          </div>

          <div className="lg:sticky lg:top-24 lg:col-span-5 lg:self-start xl:col-span-4 xl:col-start-9">
            <div className="enter-rise" style={{ ["--i" as string]: -2 }}>
              <p className="eyebrow flex flex-wrap justify-between gap-x-4 gap-y-1 text-mist">
                {refs[0] ? <span>Ref. {refs[0]}</span> : null}
                {product.category ? <span className="text-gold">{product.category.name}</span> : null}
              </p>
              <h1 className="title-x mt-4 break-words text-name-lg text-ivory">{product.name}</h1>
              {product.shortDescription ? (
                <p className="mt-4 max-w-md text-lede leading-relaxed text-ivory/80">{product.shortDescription}</p>
              ) : null}
            </div>
            <div className="enter-rise mt-8" style={{ ["--i" as string]: 0 }}>
              <ProductPurchase
                name={product.name}
                variants={product.variants}
                pixEligible={product.pixEligible}
                pixDiscountBps={product.pixDiscountBps}
                maxInstallments={config.maxInstallments}
                pixRule={pixRule}
              />
              <dl className="mt-8 text-meta">
                <div className="grid grid-cols-[minmax(var(--label-col),max-content)_minmax(0,1fr)] items-baseline gap-x-4 border-y border-line py-3">
                  <dt className="label text-mist">Frete</dt>
                  <dd className="text-ivory/85">
                    Calculado pelo CEP na sacola, separado do preço.
                    {config.freeShippingThresholdCents ? (
                      <> Grátis a partir de {formatBRL(config.freeShippingThresholdCents)}.</>
                    ) : null}{" "}
                    <Link href="/entrega" className="link-underline text-ivory hover:text-gold">
                      Entrega
                    </Link>
                  </dd>
                </div>
                <div className="grid grid-cols-[minmax(var(--label-col),max-content)_minmax(0,1fr)] items-baseline gap-x-4 border-b border-line py-3">
                  <dt className="label text-mist">Pagamento</dt>
                  <dd className="text-ivory/85">No ambiente do provedor. Não recebemos os dados do cartão.</dd>
                </div>
                <div className="grid grid-cols-[minmax(var(--label-col),max-content)_minmax(0,1fr)] items-baseline gap-x-4 border-b border-line py-3">
                  <dt className="label text-mist">Desistência</dt>
                  <dd className="text-ivory/85">
                    7 dias após o recebimento (CDC, art. 49).{" "}
                    <Link href="/trocas-e-devolucoes" className="link-underline text-ivory hover:text-gold">
                      Trocas
                    </Link>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        <div className="mt-20 grid gap-14 lg:mt-28 lg:grid-cols-12 lg:gap-8">
          <section aria-labelledby="sobre-modelo" className="min-w-0 lg:col-span-6">
            <SectionHeading id="sobre-modelo" index="01" eyebrow="Descrição" title="Sobre o modelo" />
            <div className="prose-cf mt-6 max-w-[var(--container-prose)]">
              {paragraphs.length ? paragraphs.map((p, i) => <p key={i}>{p}</p>) : <p>{product.shortDescription}</p>}
            </div>
            {product.illustrativeImages ? (
              <p className="mt-6 flex items-start gap-2 text-meta text-mist">
                <InfoIcon size={15} className="mt-0.5 shrink-0" />
                As imagens são ilustrativas e podem não mostrar o produto em todos os detalhes.
              </p>
            ) : null}
          </section>
          <section aria-labelledby="ficha" className="min-w-0 lg:col-span-5 lg:col-start-8">
            <SectionHeading id="ficha" index="02" eyebrow="Ficha técnica" title="Especificações" />
            <dl className="reveal mt-6 border-t border-line-strong">
              {sheet.map((s) => (
                <div key={s.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 border-b border-line py-3">
                  <dt className="eyebrow pt-0.5 text-mist">{s.label}</dt>
                  <dd className="text-body text-ivory">{s.value}</dd>
                </div>
              ))}
            </dl>
            {product.specs.length === 0 ? (
              <p className="mt-5 max-w-md text-small leading-relaxed text-mist">
                Medidas e materiais ainda não publicados. Precisa de algum dado antes da compra? Fale com o{" "}
                <Link href="/atendimento" className="link-underline text-ivory hover:text-gold">
                  atendimento
                </Link>
                .
              </p>
            ) : null}
          </section>
        </div>

        {related.length ? (
          <section aria-labelledby="relacionados" className="mt-20 lg:mt-28">
            <SectionHeading
              id="relacionados"
              index="03"
              eyebrow="Mesma coleção e próximos"
              title="Veja também"
              action={
                <Link href="/relogios" className="label link-draw inline-flex items-center gap-2 text-ivory hover:text-gold">
                  Ver todos <ArrowRightIcon size={14} />
                </Link>
              }
            />
            <ProductGrid products={related} className="reveal mt-10" />
          </section>
        ) : null}
      </div>
    </PageTransition>
  );
}

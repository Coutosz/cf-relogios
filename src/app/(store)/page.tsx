import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { CollectionFeature, getCollectionsWithCovers } from "@/components/store/collections";
import { PageTransition } from "@/components/store/page-transition";
import { pixRuleText } from "@/components/store/pix-rule";
import { ProductCard, ProductGrid } from "@/components/store/product-card";
import { ProductRail } from "@/components/store/product-rail";
import { TrustList } from "@/components/store/trust";
import { ButtonLink } from "@/components/ui/button";
import { ArrowRightIcon } from "@/components/ui/icons";
import { Magnetic } from "@/components/ui/magnetic";
import { formatBps, formatBRL } from "@/lib/money";
import { getBestsellers, getFeaturedProducts, getProductBySlug } from "@/server/catalog/queries";
import { getStoreSettings } from "@/server/settings";
import { getStorefrontConfig } from "@/server/storefront";

/** The watch photographed in the hero render (tools/render/studio.py --hero). */
const HERO_SLUG = "ebano";

function HeroImage() {
  // Art-directed LCP image: a single preload link would pick the wrong source, so the <img>
  // itself is eager and high priority (Next 16: `priority` is deprecated).
  const common = { alt: "", sizes: "100vw", quality: 82, loading: "eager", fetchPriority: "high" } as const;
  const {
    props: { srcSet: desktop },
  } = getImageProps({ ...common, src: "/brand/hero-desktop.webp", width: 2400, height: 1200 });
  const {
    props: { srcSet: mobile, ...rest },
  } = getImageProps({ ...common, src: "/brand/hero-mobile.webp", width: 1080, height: 1440 });
  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={desktop} />
      <source srcSet={mobile} />
      <img {...rest} alt="" className="absolute inset-0 h-full w-full object-cover" />
    </picture>
  );
}

function SectionTitle({ id, title, href, cta }: { id: string; title: string; href?: string; cta?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <h2 id={id} className="caps-x text-display-md text-ivory">
        {title}
      </h2>
      {href && cta ? (
        <Link href={href} className="label link-draw inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-ivory hover:text-gold">
          {cta} <ArrowRightIcon size={14} />
        </Link>
      ) : null}
    </div>
  );
}

export default async function HomePage() {
  const [config, settings, featured, collections, hero] = await Promise.all([
    getStorefrontConfig(),
    getStoreSettings(),
    getFeaturedProducts(8),
    getCollectionsWithCovers(),
    getProductBySlug(HERO_SLUG),
  ]);
  const bestsellers = await getBestsellers(settings.bestsellerMinUnits, 4);

  // Campaign band: the dial close-up of a featured watch that is not already a collection tile.
  const leads = new Set(collections.map((c) => c.leadSlug));
  const bandPick = featured.find((p) => p.slug !== HERO_SLUG && !leads.has(p.slug)) ?? featured.find((p) => p.slug !== HERO_SLUG);
  const band = bandPick ? await getProductBySlug(bandPick.slug) : null;
  const bandImage = band?.images[2] ?? band?.images[0];
  const pixLine = pixRuleText(settings);

  const heroRef = hero?.variants[0]?.sku;
  const heroInStock = hero ? hero.variants.some((v) => v.stock > 0) : false;
  const heroHasPix = hero ? hero.pixEligible && hero.pixPriceCents < hero.priceCents : false;

  return (
    <PageTransition>
      <h1 className="sr-only">CF Relógios — loja de relógios</h1>

      {/* ── Hero: the photograph edge to edge, the watch's name, price and two actions ── */}
      <section aria-labelledby="hero-title" className="plate relative isolate overflow-hidden md:h-[min(86svh,54vw)] md:min-h-[34rem]">
        <div className="relative aspect-[3/4] overflow-hidden md:absolute md:inset-0 md:aspect-auto">
          <div className="hero-zoom absolute inset-0">
            <HeroImage />
          </div>
          <div aria-hidden="true" className="scrim-l absolute inset-0 hidden md:block" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#0b0b0b] to-transparent md:hidden" />
        </div>

        <div className="sheet-frame relative z-[2] pt-2 pb-12 md:absolute md:inset-x-0 md:bottom-0 md:pb-16 lg:pb-20">
          {hero ? (
            <>
              <p className="eyebrow enter-fade flex flex-wrap gap-x-3 text-paper/70">
                {heroRef ? <span>Ref. {heroRef}</span> : null}
                {hero.illustrativeImages ? <span>Imagem ilustrativa</span> : null}
              </p>
              <h2 id="hero-title" className="caps-x mt-7 text-display-xl text-paper md:mt-9">
                <span className="enter-mask">
                  <span className="enter-type">{hero.name}</span>
                </span>
              </h2>
              <p className="num enter-fade mt-5 text-copy text-paper/90" style={{ ["--i" as string]: 3 }}>
                {heroInStock ? (
                  heroHasPix ? (
                    <>
                      {formatBRL(hero.pixPriceCents)} <span className="text-brass">no PIX</span>
                      <span className="text-paper/55"> · {formatBRL(hero.priceCents)} no cartão</span>
                    </>
                  ) : (
                    formatBRL(hero.priceCents)
                  )
                ) : (
                  "Esgotado"
                )}
              </p>
              <div className="enter-rise mt-8 flex flex-wrap gap-3" style={{ ["--i" as string]: 4 }}>
                <Magnetic>
                  <ButtonLink href={`/relogios/${hero.slug}`} size="lg" icon={<ArrowRightIcon size={16} />}>
                    {heroInStock ? "Comprar" : "Ver detalhes"}
                  </ButtonLink>
                </Magnetic>
                <ButtonLink href="/relogios" size="lg" variant="secondary">
                  Ver todos
                </ButtonLink>
              </div>
            </>
          ) : (
            <>
              <h2 id="hero-title" className="caps-x text-display-xl text-paper">
                Relógios
              </h2>
              <ButtonLink href="/relogios" size="lg" className="mt-8" icon={<ArrowRightIcon size={16} />}>
                Ver relógios
              </ButtonLink>
            </>
          )}
        </div>
      </section>

      {/* ── Shelf of featured watches ── */}
      {featured.length ? (
        <ProductRail
          id="destaques-title"
          title="Em destaque"
          label="Relógios em destaque"
          className="mt-20 lg:mt-28"
          action={
            <Link href="/relogios" className="label link-draw inline-flex items-center gap-2 text-ivory hover:text-gold">
              Ver todos <ArrowRightIcon size={14} />
            </Link>
          }
        >
          {featured.map((p, i) => (
            <li key={p.id}>
              <ProductCard
                product={p}
                eager={i < 2}
                sizes="(min-width: 1280px) 22vw, (min-width: 1024px) 30vw, (min-width: 640px) 44vw, 74vw"
              />
            </li>
          ))}
        </ProductRail>
      ) : null}

      {/* ── Campaign band: the PIX rule over a dial close-up (only while the discount is on) ── */}
      {pixLine && bandImage ? (
        <section aria-labelledby="pix-title" className="plate relative isolate mt-20 overflow-hidden lg:mt-28">
          <div className="relative sm:aspect-[16/9] lg:aspect-[21/9]">
            <div className="relative aspect-[4/3] sm:absolute sm:inset-0 sm:aspect-auto">
              <Image src={bandImage.url} alt="" fill sizes="100vw" className="object-cover" />
              <div aria-hidden="true" className="scrim-l absolute inset-0 max-sm:hidden" />
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#0b0b0b] to-transparent sm:hidden" />
            </div>
            <div className="sheet-frame relative flex flex-col pt-2 pb-12 sm:absolute sm:inset-0 sm:justify-center sm:py-0">
              <p className="eyebrow text-paper/70">Pagamento</p>
              <h2 id="pix-title" className="caps-x mt-3 text-display-lg text-paper">
                −{formatBps(settings.pixDiscountBps)} no PIX
              </h2>
              <p className="mt-4 max-w-sm text-copy leading-relaxed text-paper/80">{pixLine}</p>
              <ButtonLink href="/relogios" size="lg" className="mt-7 self-start" icon={<ArrowRightIcon size={16} />}>
                Ver relógios
              </ButtonLink>
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Collections as big photo tiles ── */}
      {collections.length ? (
        <section aria-labelledby="colecoes-title" className="sheet-frame mt-20 lg:mt-28">
          <SectionTitle id="colecoes-title" title="Coleções" href="/colecoes" cta="Todas" />
          <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            {collections.map((c) => (
              <li key={c.slug} className="reveal">
                <CollectionFeature collection={c} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* ── Bestsellers: only from real paid orders (hidden until the configured minimum). ── */}
      {bestsellers.length ? (
        <section aria-labelledby="mais-vendidos-title" className="sheet-frame mt-20 lg:mt-28">
          <SectionTitle id="mais-vendidos-title" title="Mais vendidos" />
          <ProductGrid products={bestsellers} morph={false} numbered={false} className="reveal mt-8" />
        </section>
      ) : null}

      {/* ── How buying works (facts only) ── */}
      <section aria-labelledby="como-comprar-title" className="sheet-frame mt-20 mb-4 lg:mt-28">
        <SectionTitle id="como-comprar-title" title="Como comprar" href="/sobre" cta="Sobre a loja" />
        <TrustList pixEnabled={config.pixEnabled} pixDiscountBps={config.pixDiscountBps} className="reveal mt-8" />
      </section>
    </PageTransition>
  );
}

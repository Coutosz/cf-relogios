import { getImageProps } from "next/image";
import Link from "next/link";
import { LiveRing } from "@/components/brand/clock";
import { CollectionRow, getCollectionsWithCovers } from "@/components/store/collections";
import { PageTransition } from "@/components/store/page-transition";
import { ProductGrid } from "@/components/store/product-card";
import { SectionHeading } from "@/components/store/section-heading";
import { TrustList } from "@/components/store/trust";
import { ButtonLink } from "@/components/ui/button";
import { FitWord } from "@/components/ui/fit-word";
import { ArrowRightIcon } from "@/components/ui/icons";
import { Magnetic } from "@/components/ui/magnetic";
import { formatBRL } from "@/lib/money";
import { getBestsellers, getFeaturedProducts, getProductBySlug, listProducts } from "@/server/catalog/queries";
import { getStoreSettings } from "@/server/settings";
import { getStorefrontConfig } from "@/server/storefront";

/** The watch photographed in the hero render (tools/render/studio.py --hero). */
const HERO_SLUG = "ebano";

function HeroImage() {
  // Art-directed LCP image: a single preload link would pick the wrong source, so the <img>
  // itself is eager and high priority (Next 16: `priority` is deprecated).
  const common = {
    alt: "",
    sizes: "(min-width: 1440px) 1360px, 100vw",
    quality: 82,
    loading: "eager",
    fetchPriority: "high",
  } as const;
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

const pad = (n: number) => String(n).padStart(2, "0");

export default async function HomePage() {
  const [config, settings, featured, collections, all, hero] = await Promise.all([
    getStorefrontConfig(),
    getStoreSettings(),
    getFeaturedProducts(8),
    getCollectionsWithCovers(),
    listProducts({ pageSize: 1 }),
    getProductBySlug(HERO_SLUG),
  ]);
  const bestsellers = await getBestsellers(settings.bestsellerMinUnits, 4);
  const heroRef = hero?.variants[0]?.sku;
  const heroHasPix = hero ? hero.pixEligible && hero.pixPriceCents < hero.priceCents : false;
  let section = 0;
  const next = () => pad(++section);

  const lede = (
    <>
      Preço no PIX e no cartão lado a lado, frete calculado pelo CEP e 7 dias para desistir depois de receber.
    </>
  );

  return (
    <PageTransition>
      {/* ── Hero: index line, the word, the plate with a live minute ring over the watch ── */}
      <section aria-labelledby="hero-title" className="sheet-frame [container-type:inline-size]">
        <div className="eyebrow grid grid-cols-2 gap-x-4 gap-y-1 border-b border-line py-3 text-mist lg:grid-cols-12">
          <p className="lg:col-span-3">
            <span className="text-ivory">{pad(all.total)}</span> modelos
          </p>
          <p className="text-right lg:col-span-3 lg:text-left">
            <span className="text-ivory">{pad(collections.length)}</span> coleções
          </p>
          <p className="hidden lg:col-span-3 lg:block">Frete calculado pelo CEP</p>
          <p className="hidden text-right lg:col-span-3 lg:block">Fig. 01</p>
        </div>

        <h1 id="hero-title" className="display-xl hero-word pt-5 pb-4 text-ivory sm:pt-7 sm:pb-6">
          <span className="enter-mask">
            <span className="enter-type">Relógios</span>
          </span>
        </h1>
        <FitWord targetId="hero-title" />

        <div className="halo">
          <div className="plate plate-vignette enter-plate aspect-[3/4] md:aspect-[2/1]">
            <HeroImage />
            {/* Minute ring centred on the watch dial (coordinates measured on the render). */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[65.3%] left-[48.5%] z-[2] aspect-square w-[66%] -translate-x-1/2 -translate-y-1/2 text-paper/55 md:top-[48.3%] md:left-[61.2%] md:w-[33%]"
            >
              <LiveRing className="h-full w-full" />
            </div>

            <div className="absolute inset-0 z-[3] hidden flex-col justify-end p-8 md:flex lg:p-12">
              <div className="flex items-end justify-between gap-10">
                <div className="max-w-[24rem] enter-rise" style={{ ["--i" as string]: 3 }}>
                  <p className="text-lede leading-relaxed text-paper/85">{lede}</p>
                  <Magnetic className="mt-7">
                    <ButtonLink href="/relogios" size="lg" icon={<ArrowRightIcon size={16} />}>
                      Ver relógios
                    </ButtonLink>
                  </Magnetic>
                </div>
                {hero ? (
                  <Link
                    href={`/relogios/${hero.slug}`}
                    className="group enter-fade hidden w-[15rem] shrink-0 border-t border-paper/30 pt-3 text-paper lg:block"
                    style={{ ["--i" as string]: 5 }}
                  >
                    <span className="eyebrow flex justify-between text-paper/60">
                      <span>Fig. 01</span>
                      {heroRef ? <span>Ref. {heroRef}</span> : null}
                    </span>
                    <span className="title-x mt-2 flex items-center justify-between text-title-md">
                      {hero.name}
                      <ArrowRightIcon size={18} className="text-paper/60 transition-transform duration-[280ms] ease-precise group-hover:translate-x-1 group-hover:text-brass" />
                    </span>
                    <span className="num mt-1 block text-meta text-paper/75">
                      {formatBRL(heroHasPix ? hero.pixPriceCents : hero.priceCents)}
                      {heroHasPix ? " no PIX" : ""}
                    </span>
                    {hero.illustrativeImages ? <span className="eyebrow mt-2 block text-paper/50">Imagem ilustrativa</span> : null}
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Below md the copy sits under the plate. */}
        <div className="border-b border-line pt-6 pb-10 md:hidden">
          <p className="text-copy leading-relaxed text-ivory/85">{lede}</p>
          <ButtonLink href="/relogios" size="lg" block className="mt-6" icon={<ArrowRightIcon size={16} />}>
            Ver relógios
          </ButtonLink>
          {hero ? (
            <Link href={`/relogios/${hero.slug}`} className="eyebrow mt-5 flex justify-between gap-3 text-mist">
              <span>
                Fig. 01 — <span className="text-ivory">{hero.name}</span>
              </span>
              {hero.illustrativeImages ? <span>Imagem ilustrativa</span> : null}
            </Link>
          ) : null}
        </div>
      </section>

      {/* ── 01 Coleção (featured products) ── */}
      {featured.length ? (
        <section aria-labelledby="destaques-title" className="sheet-frame mt-20 lg:mt-32">
          <SectionHeading
            id="destaques-title"
            index={next()}
            eyebrow="Seleção"
            title="Em destaque"
            action={
              <Link href="/relogios" className="label link-draw inline-flex items-center gap-2 text-ivory hover:text-gold">
                Ver todos os relógios <ArrowRightIcon size={14} />
              </Link>
            }
          />
          <ProductGrid products={featured.slice(0, featured.length >= 8 ? 8 : 4)} className="reveal mt-10" />
        </section>
      ) : null}

      {/* ── 02 Coleções (index table) ── */}
      {collections.length ? (
        <section aria-labelledby="colecoes-title" className="sheet-frame mt-20 lg:mt-32">
          <SectionHeading
            id="colecoes-title"
            index={next()}
            eyebrow="Índice"
            title="Coleções"
            action={
              <Link href="/colecoes" className="label link-draw inline-flex items-center gap-2 text-ivory hover:text-gold">
                Todas as coleções <ArrowRightIcon size={14} />
              </Link>
            }
          />
          <ul className="mt-8 border-t border-line-strong">
            {collections.map((c, i) => (
              <li key={c.slug} className="reveal">
                <CollectionRow collection={c} index={i} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* ── Bestsellers: only from real paid orders (hidden until the configured minimum). ── */}
      {bestsellers.length ? (
        <section aria-labelledby="mais-vendidos-title" className="sheet-frame mt-20 lg:mt-32">
          <SectionHeading id="mais-vendidos-title" index={next()} eyebrow="Pedidos pagos" title="Mais vendidos" />
          <ProductGrid products={bestsellers} morph={false} className="reveal mt-10" />
        </section>
      ) : null}

      {/* ── Como comprar (facts only) ── */}
      <section aria-labelledby="como-comprar-title" className="sheet-frame mt-20 lg:mt-32">
        <SectionHeading
          id="como-comprar-title"
          index={next()}
          eyebrow="Compra"
          title="Como comprar"
          action={
            <Link href="/sobre" className="label link-draw inline-flex items-center gap-2 text-ivory hover:text-gold">
              Sobre a loja <ArrowRightIcon size={14} />
            </Link>
          }
        />
        <TrustList pixEnabled={config.pixEnabled} pixDiscountBps={config.pixDiscountBps} className="reveal mt-8" />
      </section>
    </PageTransition>
  );
}

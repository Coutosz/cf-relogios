import { getImageProps } from "next/image";
import Image from "next/image";
import Link from "next/link";
import { DialArc, HandMark, MinuteTrack } from "@/components/brand/motifs";
import { CollectionTile, getCollectionsWithCovers } from "@/components/store/collections";
import { NewsletterForm } from "@/components/store/newsletter-form";
import { PageTransition } from "@/components/store/page-transition";
import { ProductGrid } from "@/components/store/product-card";
import { SectionHeading } from "@/components/store/section-heading";
import { TrustList } from "@/components/store/trust";
import { ButtonLink } from "@/components/ui/button";
import { ArrowRightIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/reveal";
import { formatBps } from "@/lib/money";
import { getBestsellers, getFeaturedProducts } from "@/server/catalog/queries";
import { getStoreSettings } from "@/server/settings";
import { getStorefrontConfig } from "@/server/storefront";

function HeroImage() {
  const common = { alt: "", sizes: "100vw", priority: true, quality: 82 } as const;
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
      <img
        {...rest}
        alt=""
        className="enter-image absolute inset-0 h-full w-full object-cover object-[50%_100%] md:object-[60%_50%] lg:object-[64%_50%]"
      />
    </picture>
  );
}

export default async function HomePage() {
  const [config, settings, featured, collections] = await Promise.all([
    getStorefrontConfig(),
    getStoreSettings(),
    getFeaturedProducts(8),
    getCollectionsWithCovers(),
  ]);
  const bestsellers = await getBestsellers(settings.bestsellerMinUnits, 4);

  return (
    <PageTransition>
      {/* Hero */}
      <section aria-labelledby="hero-title" className="relative isolate flex flex-col overflow-hidden bg-ink lg:block">
        {/* Below lg the photo sits under the copy; lg+: full-bleed behind it. */}
        <div className="relative order-2 -mt-24 aspect-[3/4] w-full md:-mt-16 md:aspect-[2/1] lg:absolute lg:inset-0 lg:mt-0 lg:aspect-auto">
          <HeroImage />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-ink via-ink/10 to-ink/60 lg:bg-gradient-to-r lg:from-ink/85 lg:via-ink/20 lg:to-transparent" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-ink to-transparent lg:h-40" />
        </div>
        <div className="relative z-10 order-1 mx-auto flex w-full max-w-[var(--container-page)] flex-col px-5 pt-12 md:pt-16 lg:min-h-[min(calc(100svh-7rem),56rem)] lg:justify-center lg:px-8 lg:pb-24">
          <div className="max-w-xl">
            <p className="eyebrow enter-rise flex items-center gap-3 text-gold" style={{ ["--i" as string]: 0 }}>
              <HandMark className="h-3.5 w-3.5" />
              CF Relógios
            </p>
            <h1 id="hero-title" className="enter-rise mt-6 text-display-xl" style={{ ["--i" as string]: 1 }}>
              O tempo, <em className="font-serif italic text-gold-soft">com presença.</em>
            </h1>
            <span aria-hidden="true" className="enter-line mt-8 block h-px w-24 bg-gold" style={{ ["--i" as string]: 2 }} />
            <p className="enter-rise mt-8 max-w-md text-[1.0625rem] leading-relaxed text-ivory/80" style={{ ["--i" as string]: 3 }}>
              Relógios de desenho preciso para acompanhar o seu dia. Compra on-line, pagamento no ambiente seguro do
              provedor
              {config.pixEnabled ? <> e {formatBps(config.pixDiscountBps)} de desconto no PIX</> : null}.
            </p>
            <div className="enter-rise mt-10 flex flex-wrap gap-3" style={{ ["--i" as string]: 4 }}>
              <ButtonLink href="/relogios" size="lg" icon={<ArrowRightIcon size={16} />}>
                Comprar relógios
              </ButtonLink>
              <ButtonLink href="/colecoes" size="lg" variant="secondary">
                Ver as coleções
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      {/* Collections */}
      {collections.length ? (
        <section aria-labelledby="colecoes-title" className="mx-auto mt-16 max-w-[var(--container-page)] px-5 lg:mt-24 lg:px-8">
          <Reveal>
            <SectionHeading
              id="colecoes-title"
              eyebrow="Coleções"
              title="Uma coleção para cada estilo"
              action={
                <Link href="/colecoes" className="label link-draw text-ivory/85 hover:text-ivory">
                  Todas as coleções
                </Link>
              }
            />
          </Reveal>
          <ul className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
            {collections.map((c, i) => (
              <li key={c.slug}>
                <Reveal delay={i * 90}>
                  <CollectionTile collection={c} compact />
                </Reveal>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Featured */}
      {featured.length ? (
        <section aria-labelledby="destaques-title" className="mx-auto mt-24 max-w-[var(--container-page)] px-5 lg:mt-36 lg:px-8">
          <Reveal>
            <SectionHeading
              id="destaques-title"
              eyebrow="Destaques"
              title="Escolhidos para começar"
              action={
                <Link href="/relogios" className="label link-draw text-ivory/85 hover:text-ivory">
                  Ver todos os relógios
                </Link>
              }
            />
          </Reveal>
          <Reveal>
            <ProductGrid products={featured.slice(0, featured.length >= 8 ? 8 : 4)} className="mt-10" />
          </Reveal>
        </section>
      ) : null}

      {/* Bestsellers: only from real paid orders (hidden until the configured minimum is reached). */}
      {bestsellers.length ? (
        <section aria-labelledby="mais-vendidos-title" className="mx-auto mt-24 max-w-[var(--container-page)] px-5 lg:mt-36 lg:px-8">
          <Reveal>
            <SectionHeading id="mais-vendidos-title" eyebrow="Mais vendidos" title="Os preferidos de quem já comprou" />
          </Reveal>
          <Reveal>
            <ProductGrid products={bestsellers} className="mt-10" />
          </Reveal>
        </section>
      ) : null}

      {/* Institutional (facts only) */}
      <section aria-labelledby="sobre-title" className="relative mt-24 overflow-hidden border-y border-line bg-ink-2 lg:mt-36">
        <div className="mx-auto grid max-w-[var(--container-page)] items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:gap-20 lg:px-8 lg:py-28">
          <Reveal className="relative order-2 lg:order-1">
            <div className="relative mx-auto aspect-square w-full max-w-[34rem]">
              <DialArc className="absolute inset-0 h-full w-full text-gold/50" />
              <div className="absolute inset-[9%] overflow-hidden rounded-full bg-ink">
                <Image
                  src="/products/marfim/3.webp"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 30rem, 80vw"
                  className="object-cover object-[50%_40%]"
                />
              </div>
            </div>
            <p className="mt-4 text-center text-[0.75rem] text-mist">Imagem ilustrativa</p>
          </Reveal>
          <Reveal className="order-1 lg:order-2" delay={120}>
            <p className="eyebrow flex items-center gap-2.5 text-gold">
              <HandMark className="h-3.5 w-3.5" />A CF Relógios
            </p>
            <h2 id="sobre-title" className="mt-4 text-display-md">
              Uma loja de relógios, sem letras miúdas.
            </h2>
            <div className="prose-cf mt-6 max-w-lg">
              <p>
                A CF Relógios vende relógios pela internet. Em cada produto você vê o preço no PIX e no cartão lado a lado
                e a disponibilidade do estoque.
              </p>
              <p>
                As regras de entrega, de troca e devolução e de privacidade ficam publicadas antes da compra, e o
                pagamento é concluído no ambiente seguro do provedor.
              </p>
            </div>
            <Link href="/sobre" className="label link-draw mt-8 inline-flex items-center gap-2 text-ivory hover:text-gold">
              Conheça a CF Relógios <ArrowRightIcon size={14} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Trust */}
      <section aria-labelledby="confianca-title" className="mx-auto mt-24 max-w-[var(--container-page)] px-5 lg:mt-36 lg:px-8">
        <Reveal>
          <h2 id="confianca-title" className="sr-only">
            Como comprar com tranquilidade
          </h2>
          <TrustList pixEnabled={config.pixEnabled} pixDiscountBps={config.pixDiscountBps} className="border border-line" />
        </Reveal>
      </section>

      {/* Newsletter */}
      <section aria-labelledby="newsletter-title" className="mx-auto mt-24 max-w-[var(--container-page)] px-5 lg:mt-36 lg:px-8">
        <Reveal className="grid gap-10 border-t border-line pt-16 lg:grid-cols-2 lg:gap-20">
          <div>
            <MinuteTrack className="mb-10 w-48" />
            <h2 id="newsletter-title" className="text-display-md">
              Novidades da CF, quando houver.
            </h2>
            <p className="mt-4 max-w-md text-[1rem] leading-relaxed text-mist">
              Lançamentos, reposições e ofertas por e-mail — somente com a sua autorização, e com cancelamento a qualquer
              momento.
            </p>
          </div>
          <NewsletterForm tone="feature" className="lg:pt-14" />
        </Reveal>
      </section>
    </PageTransition>
  );
}

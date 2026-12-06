import Image from "next/image";
import Link from "next/link";
import { cn } from "@/components/ui/cn";
import { ArrowRightIcon } from "@/components/ui/icons";
import { getProductBySlug, listCategories, listProducts } from "@/server/catalog/queries";

/**
 * Collection covers: the editorial cover when set, otherwise the first product photo of the
 * collection. `detail` is the close-up used by the big home tiles: the editorial cover, else the
 * lead watch's third photo (the dial macro of the render set), else the cover.
 */
export async function getCollectionsWithCovers() {
  const categories = await listCategories();
  return Promise.all(
    categories.map(async (c) => {
      const first = await listProducts({ category: c.slug, pageSize: 1 });
      const lead = first.items[0];
      const cover = c.coverImage
        ? { url: c.coverImage, alt: c.name }
        : lead?.image
          ? { url: lead.image.url, alt: lead.image.alt }
          : null;
      const macro = !c.coverImage && lead ? (await getProductBySlug(lead.slug))?.images[2] : undefined;
      const detail = macro ? { url: macro.url, alt: macro.alt } : cover;
      return { slug: c.slug, name: c.name, description: c.description, cover, detail, leadSlug: lead?.slug ?? null, count: first.total };
    }),
  );
}

type Collection = Awaited<ReturnType<typeof getCollectionsWithCovers>>[number];

const count = (n: number) => `${String(n).padStart(2, "0")} ${n === 1 ? "relógio" : "relógios"}`;

/** Collection card for /colecoes: photo plate with crop marks, then index, name and description. */
export function CollectionTile({
  collection: c,
  index,
  eager = false,
}: {
  collection: Collection;
  index?: number;
  /** Above the fold: load at once with high priority. */
  eager?: boolean;
}) {
  return (
    <Link href={`/colecoes/${c.slug}`} className="group block focus-visible:outline-offset-8">
      <div className="cropmarks">
        <div className="plate plate-vignette aspect-[5/4]">
          {c.cover ? (
            <Image
              src={c.cover.url}
              alt=""
              fill
              loading={eager ? "eager" : undefined}
              fetchPriority={eager ? "high" : undefined}
              sizes="(min-width: 1440px) 42rem, (min-width: 768px) 46vw, 92vw"
              className="object-cover object-[50%_38%] transition-transform duration-[1200ms] ease-luxe group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          ) : null}
        </div>
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="eyebrow flex gap-3 text-mist">
            {index !== undefined ? <span className="text-gold">{String(index + 1).padStart(2, "0")}</span> : null}
            <span>{count(c.count)}</span>
          </p>
          <h2 className="caps-x mt-3 text-display-sm text-ivory">{c.name}</h2>
        </div>
        <ArrowRightIcon size={20} className="mt-6 text-mist transition-transform duration-[280ms] ease-precise group-hover:translate-x-1 group-hover:text-gold" />
        {c.description ? <p className="col-span-2 max-w-md text-body text-mist">{c.description}</p> : null}
      </div>
    </Link>
  );
}

/**
 * Big photo tile (home page): the dial close-up fills the tile, the name sits on it in capitals,
 * the photo eases in on hover. Always dark (`.plate`), whatever the theme.
 */
export function CollectionFeature({ collection: c, className }: { collection: Collection; className?: string }) {
  return (
    <Link
      href={`/colecoes/${c.slug}`}
      className={cn("group plate relative block aspect-[16/10] overflow-hidden focus-visible:outline-offset-4 sm:aspect-[3/4]", className)}
    >
      {c.detail ? (
        <Image
          src={c.detail.url}
          alt=""
          fill
          sizes="(min-width: 1280px) 23vw, (min-width: 768px) 46vw, 92vw"
          className="object-cover transition-transform duration-[1400ms] ease-luxe group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      ) : null}
      <span aria-hidden="true" className="scrim-b absolute inset-0" />
      <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 lg:p-6">
        <span className="min-w-0">
          <span className="eyebrow block text-paper/70">{count(c.count)}</span>
          <span className="caps-x mt-2 block text-display-sm break-words text-paper">{c.name}</span>
        </span>
        <ArrowRightIcon
          size={20}
          className="mb-1 shrink-0 text-paper/70 transition-transform duration-[280ms] ease-precise group-hover:translate-x-1 group-hover:text-brass"
        />
      </span>
    </Link>
  );
}

/**
 * Collection as a row of an index table (home page): number, name in expanded capitals,
 * count and a small plate. The row lights its hairline and nudges the arrow on hover.
 */
export function CollectionRow({ collection: c, index }: { collection: Collection; index: number }) {
  return (
    <Link
      href={`/colecoes/${c.slug}`}
      className="group relative grid grid-cols-[2.5rem_minmax(0,1fr)_4.5rem] items-center gap-x-4 border-b border-line py-4 sm:grid-cols-[3.5rem_minmax(0,1fr)_9rem_6rem_2rem] sm:gap-x-6 sm:py-5"
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 -bottom-px h-px origin-left scale-x-0 bg-gold transition-transform duration-[520ms] ease-luxe group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none"
      />
      <span aria-hidden="true" className="num text-caption text-gold">
        {String(index + 1).padStart(2, "0")}
      </span>
      <span className="min-w-0">
        <span className="caps-x block text-copy leading-none break-words text-ivory transition-transform duration-[520ms] ease-luxe group-hover:translate-x-2 motion-reduce:transform-none md:text-title-md lg:text-headline-sm xl:text-headline-lg">
          {c.name}
        </span>
        <span className="eyebrow mt-2 block text-mist sm:hidden">{count(c.count)}</span>
      </span>
      <span className="eyebrow hidden text-mist sm:block">{count(c.count)}</span>
      <span className="plate block aspect-[4/5] w-full">
        {c.cover ? (
          <Image
            src={c.cover.url}
            alt=""
            fill
            sizes="(min-width: 640px) 6rem, 4.5rem"
            className="object-cover object-[50%_40%] transition-transform duration-[900ms] ease-luxe group-hover:scale-[1.08] motion-reduce:transition-none"
          />
        ) : null}
      </span>
      <ArrowRightIcon
        size={20}
        className={cn(
          "hidden justify-self-end text-mist transition-transform duration-[280ms] ease-precise sm:block",
          "group-hover:translate-x-1 group-hover:text-gold",
        )}
      />
    </Link>
  );
}

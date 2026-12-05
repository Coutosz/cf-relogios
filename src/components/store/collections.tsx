import Image from "next/image";
import Link from "next/link";
import { cn } from "@/components/ui/cn";
import { ArrowRightIcon } from "@/components/ui/icons";
import { listCategories, listProducts } from "@/server/catalog/queries";

/** Collection cover: the editorial cover when set, otherwise the first product photo of the collection. */
export async function getCollectionsWithCovers() {
  const categories = await listCategories();
  return Promise.all(
    categories.map(async (c) => {
      const first = await listProducts({ category: c.slug, pageSize: 1 });
      const cover = c.coverImage
        ? { url: c.coverImage, alt: c.name }
        : first.items[0]?.image
          ? { url: first.items[0].image.url, alt: first.items[0].image.alt }
          : null;
      return { slug: c.slug, name: c.name, description: c.description, cover, count: first.total };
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
        <span className="caps-x block text-lede leading-none break-words min-[400px]:text-title-sm text-ivory transition-transform duration-[520ms] ease-luxe group-hover:translate-x-2 motion-reduce:transform-none sm:text-headline-sm lg:text-headline-lg">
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

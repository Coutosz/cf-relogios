import Image from "next/image";
import Link from "next/link";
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

export function CollectionTile({
  collection: c,
  priority = false,
  compact = false,
}: {
  collection: Awaited<ReturnType<typeof getCollectionsWithCovers>>[number];
  priority?: boolean;
  /** Portrait tile without description (home page row). */
  compact?: boolean;
}) {
  const Heading = compact ? "h3" : "h2";
  return (
    <Link href={`/colecoes/${c.slug}`} className="group block">
      <div className={`relative overflow-hidden bg-ink-2 ${compact ? "aspect-[4/5]" : "aspect-[5/4]"}`}>
        {c.cover ? (
          <Image
            src={c.cover.url}
            alt=""
            fill
            priority={priority}
            sizes={compact ? "(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 92vw" : "(min-width: 768px) 45vw, 92vw"}
            className="object-cover object-[50%_35%] transition-transform duration-[1200ms] ease-luxe group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : null}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 lg:p-8">
          <div>
            <p className="eyebrow text-gold">
              {c.count} {c.count === 1 ? "relógio" : "relógios"}
            </p>
            <Heading className={`mt-2 font-serif text-ivory ${compact ? "text-[1.75rem] leading-tight" : "text-display-sm"}`}>{c.name}</Heading>
          </div>
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center border border-ivory/30 text-ivory transition-colors group-hover:border-gold group-hover:bg-gold group-hover:text-ink">
            <ArrowRightIcon size={18} />
          </span>
        </div>
      </div>
      {c.description && !compact ? <p className="mt-4 max-w-md text-[0.9375rem] text-mist">{c.description}</p> : null}
    </Link>
  );
}

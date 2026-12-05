import type { Metadata } from "next";
import { CollectionTile, getCollectionsWithCovers } from "@/components/store/collections";
import { PageTransition } from "@/components/store/page-transition";
import { PageHeader } from "@/components/store/section-heading";

export const metadata: Metadata = {
  title: "Coleções",
  description: "As coleções da CF Relógios: clássicos, esportivos, minimalistas e mais.",
  alternates: { canonical: "/colecoes" },
};

export default async function CollectionsPage() {
  const collections = await getCollectionsWithCovers();
  return (
    <PageTransition>
      <div className="sheet-frame">
        <PageHeader eyebrow="Índice" title="Coleções" lede="Cada coleção reúne relógios com a mesma ideia de desenho." />
        {collections.length ? (
          <ul className="mt-12 grid gap-x-8 gap-y-14 border-t border-line-strong pt-10 md:grid-cols-2 lg:mt-16">
            {collections.map((c, i) => (
              <li key={c.slug} className={i > 1 ? "reveal" : undefined}>
                <CollectionTile collection={c} index={i} priority={i < 2} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-14 text-mist">Nenhuma coleção publicada ainda.</p>
        )}
      </div>
    </PageTransition>
  );
}

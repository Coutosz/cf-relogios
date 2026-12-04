import type { Metadata } from "next";
import { CollectionTile, getCollectionsWithCovers } from "@/components/store/collections";
import { PageTransition } from "@/components/store/page-transition";
import { SectionHeading } from "@/components/store/section-heading";
import { Reveal } from "@/components/ui/reveal";

export const metadata: Metadata = {
  title: "Coleções",
  description: "As coleções da CF Relógios: clássicos, esportivos, minimalistas e mais.",
  alternates: { canonical: "/colecoes" },
};

export default async function CollectionsPage() {
  const collections = await getCollectionsWithCovers();
  return (
    <PageTransition>
      <div className="mx-auto max-w-[var(--container-page)] px-5 pt-10 lg:px-8 lg:pt-16">
        <SectionHeading
          as="h1"
          eyebrow="Coleções"
          title="Encontre o seu estilo"
          lede="Cada coleção reúne relógios com a mesma intenção de desenho."
        />
        {collections.length ? (
          <ul className="mt-14 grid gap-x-6 gap-y-14 md:grid-cols-2">
            {collections.map((c, i) => (
              <li key={c.slug}>
                <Reveal delay={(i % 2) * 120}>
                  <CollectionTile collection={c} priority={i < 2} />
                </Reveal>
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

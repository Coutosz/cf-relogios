import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { parseCatalogParams, toCatalogQuery } from "@/components/store/catalog-params";
import { CatalogView } from "@/components/store/catalog-view";
import { PageTransition } from "@/components/store/page-transition";
import { SectionHeading } from "@/components/store/section-heading";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { listCategories, listProducts } from "@/server/catalog/queries";

async function findCategory(slug: string) {
  const categories = await listCategories();
  return categories.find((c) => c.slug === slug) ?? null;
}

export async function generateMetadata({ params }: PageProps<"/colecoes/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) return { title: "Coleção não encontrada" };
  return {
    title: category.name,
    description: category.description ?? `Relógios da coleção ${category.name}.`,
    alternates: { canonical: `/colecoes/${category.slug}` },
  };
}

export default async function CollectionPage({ params, searchParams }: PageProps<"/colecoes/[slug]">) {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) notFound();
  const query = parseCatalogParams(await searchParams);
  const result = await listProducts(toCatalogQuery(query, category.slug));

  return (
    <PageTransition>
      <CatalogView
        basePath={`/colecoes/${category.slug}`}
        params={query}
        result={result}
        categories={[]}
        fixedCategory={category.slug}
        header={
          <>
            <Link href="/colecoes" className="label link-draw inline-flex items-center gap-2 text-mist hover:text-ivory">
              <ArrowLeftIcon size={14} /> Coleções
            </Link>
            <SectionHeading as="h1" eyebrow="Coleção" title={category.name} lede={category.description ?? undefined} className="mt-8" />
          </>
        }
      />
    </PageTransition>
  );
}

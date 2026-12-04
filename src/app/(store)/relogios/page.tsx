import type { Metadata } from "next";
import { parseCatalogParams, toCatalogQuery } from "@/components/store/catalog-params";
import { CatalogView } from "@/components/store/catalog-view";
import { PageTransition } from "@/components/store/page-transition";
import { SectionHeading } from "@/components/store/section-heading";
import { listCategories, listProducts } from "@/server/catalog/queries";

export const metadata: Metadata = {
  title: "Relógios",
  description: "Todos os relógios da CF Relógios, com preço especial no PIX.",
  alternates: { canonical: "/relogios" },
};

export default async function CatalogPage({ searchParams }: PageProps<"/relogios">) {
  const params = parseCatalogParams(await searchParams);
  const [result, categories] = await Promise.all([listProducts(toCatalogQuery(params)), listCategories()]);

  return (
    <PageTransition>
      <CatalogView
        basePath="/relogios"
        params={params}
        result={result}
        categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
        header={
          <SectionHeading
            as="h1"
            eyebrow="Coleção completa"
            title="Relógios"
            lede="Escolha pelo estilo, pela faixa de preço ou pela disponibilidade. Os preços em dourado são para pagamento via PIX."
          />
        }
      />
    </PageTransition>
  );
}

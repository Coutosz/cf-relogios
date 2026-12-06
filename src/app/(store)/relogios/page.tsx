import type { Metadata } from "next";
import { parseCatalogParams, toCatalogQuery } from "@/components/store/catalog-params";
import { CatalogView } from "@/components/store/catalog-view";
import { PageTransition } from "@/components/store/page-transition";
import { AffiliateAssistant } from "@/components/store/affiliate-assistant";
import { PageHeader } from "@/components/store/section-heading";
import { isAssistantEnabled } from "@/server/affiliate/config";
import { listCategories, listProducts } from "@/server/catalog/queries";

export const metadata: Metadata = {
  title: "Relógios",
  description: "Todos os relógios da CF Relógios, com preço no PIX e no cartão.",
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
        emptyExtra={params.q && isAssistantEnabled() ? <AffiliateAssistant initialText={params.q} /> : undefined}
        header={
          <PageHeader
            eyebrow="Catálogo"
            title="Relógios"
            lede="Filtre por coleção, preço ou estoque. O primeiro preço de cada relógio é o do PIX."
          />
        }
      />
    </PageTransition>
  );
}

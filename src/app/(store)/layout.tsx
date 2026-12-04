import { connection } from "next/server";
import { AnnouncementBar, DemoNotice } from "@/components/store/bars";
import { CartDrawer } from "@/components/store/cart-drawer";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";
import { Toaster } from "@/components/ui/toast";
import { listCategories } from "@/server/catalog/queries";
import { getStorefrontConfig } from "@/server/storefront";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  // Always render per request: the CSP nonce is fresh for every response.
  await connection();
  const [config, categories] = await Promise.all([getStorefrontConfig(), listCategories()]);
  const cats = categories.map((c) => ({ slug: c.slug, name: c.name }));

  return (
    <>
      <a
        href="#conteudo"
        className="label fixed left-4 top-3 z-[200] -translate-y-24 bg-ivory px-4 py-3 text-ink transition-transform focus:translate-y-0"
      >
        Pular para o conteúdo
      </a>
      {config.demoMode || config.pixEnabled ? (
        <aside aria-label="Avisos da loja">
          {config.demoMode ? <DemoNotice /> : null}
          {config.pixEnabled ? <AnnouncementBar pixDiscountBps={config.pixDiscountBps} /> : null}
        </aside>
      ) : null}
      <SiteHeader categories={cats} />
      <main id="conteudo" tabIndex={-1} className="min-h-[60vh] focus:outline-none">
        {children}
      </main>
      <SiteFooter pixEnabled={config.pixEnabled} pixDiscountBps={config.pixDiscountBps} />
      <CartDrawer />
      <Toaster />
    </>
  );
}

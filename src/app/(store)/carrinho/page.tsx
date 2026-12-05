import type { Metadata } from "next";
import { CartView } from "@/components/store/cart-view";
import { PageTransition } from "@/components/store/page-transition";
import { PageHeader } from "@/components/store/section-heading";

export const metadata: Metadata = {
  title: "Sacola",
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return (
    <PageTransition>
      <div className="sheet-frame">
        <PageHeader eyebrow="Compra · etapa 1 de 2" title="Sacola" size="md" />
        <div className="mt-10">
          <CartView variant="page" />
        </div>
      </div>
    </PageTransition>
  );
}

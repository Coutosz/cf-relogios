import type { Metadata } from "next";
import { CartView } from "@/components/store/cart-view";
import { PageTransition } from "@/components/store/page-transition";
import { SectionHeading } from "@/components/store/section-heading";

export const metadata: Metadata = {
  title: "Sacola",
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return (
    <PageTransition>
      <div className="mx-auto max-w-[var(--container-page)] px-5 pt-10 lg:px-8 lg:pt-16">
        <SectionHeading as="h1" eyebrow="Sua compra" title="Sacola" />
        <div className="mt-10 border-t border-line pt-4">
          <CartView variant="page" />
        </div>
      </div>
    </PageTransition>
  );
}

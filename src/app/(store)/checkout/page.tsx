import type { Metadata } from "next";
import { CheckoutForm } from "@/components/store/checkout-form";
import { PageTransition } from "@/components/store/page-transition";
import { LockIcon } from "@/components/ui/icons";
import { getPaymentAvailability } from "@/server/checkout/actions";

export const metadata: Metadata = {
  title: "Finalizar compra",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const payment = await getPaymentAvailability();
  return (
    <PageTransition>
      <div className="mx-auto max-w-[var(--container-page)] px-5 pt-10 lg:px-8 lg:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-gold">Checkout</p>
            <h1 className="mt-3 text-display-md">Finalizar compra</h1>
          </div>
          <p className="flex items-center gap-2 text-[0.8125rem] text-mist">
            <LockIcon size={15} /> Pagamento no ambiente seguro do provedor
          </p>
        </div>
        <div className="mt-10">
          <CheckoutForm paymentAvailable={payment.available} sandbox={payment.sandbox} />
        </div>
      </div>
    </PageTransition>
  );
}

import type { Metadata } from "next";
import { CheckoutForm } from "@/components/store/checkout-form";
import { PageTransition } from "@/components/store/page-transition";
import { PageHeader } from "@/components/store/section-heading";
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
      <div className="sheet-frame">
        <PageHeader eyebrow="Compra · etapa 2 de 2" title="Finalizar compra" size="md">
          <p className="eyebrow mt-4 flex items-center gap-2 text-mist">
            <LockIcon size={14} /> Pagamento no ambiente do provedor
          </p>
        </PageHeader>
        <div className="mt-10">
          <CheckoutForm paymentAvailable={payment.available} sandbox={payment.sandbox} />
        </div>
      </div>
    </PageTransition>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClasses } from "@/components/ui/button";
import { formatBRL } from "@/lib/money";
import { simulateFakePayment } from "@/server/payments/fake-actions";
import { fakeCheckoutEnabled, getFakeCheckoutOrder } from "@/server/payments/fake-checkout";

/**
 * LOCAL TEST DOUBLE of a hosted checkout (PAYMENT_PROVIDER=fake). Never available in
 * production: the page answers 404 there. Nothing is charged here.
 */
export const metadata: Metadata = {
  title: "Pagamento de teste",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Aguardando pagamento",
  paid: "Pago",
  preparing: "Em preparação",
  shipped: "Enviado",
  delivered: "Entregue",
  cancelled: "Cancelado",
  expired: "Expirado",
  refunded: "Estornado",
};

export default async function FakeCheckoutPage({ params, searchParams }: Props) {
  if (!fakeCheckoutEnabled()) notFound();
  const { orderId } = await params;
  const t = (await searchParams).t;
  const token = typeof t === "string" ? t : "";
  const order = await getFakeCheckoutOrder(orderId, token);
  if (!order) notFound();

  const orderUrl = `/pedido/${order.id}?t=${encodeURIComponent(token)}`;
  const canPay = order.status === "pending_payment" || order.status === "expired" || order.status === "cancelled";
  const rows: [string, string][] = [
    ["Pedido", order.number],
    ["Forma de pagamento", order.paymentMethod === "pix" ? "PIX" : "Cartão"],
    ["Situação", STATUS_LABEL[order.status] ?? order.status],
  ];

  return (
    <main className="min-h-svh text-ivory">
      <p role="alert" className="eyebrow border-b border-gold-deep px-4 py-3 text-center text-gold">
        Ambiente de teste — nenhum valor é cobrado
      </p>

      <div className="sheet-frame">
        <section aria-labelledby="titulo" className="max-w-xl py-12 lg:py-16">
          <p className="eyebrow flex gap-2 text-mist">
            <span className="text-gold">Teste</span>
            <span aria-hidden="true">—</span>
            <span>Provedor de pagamento simulado</span>
          </p>
          <h1 id="titulo" className="caps-x mt-5 text-display-md">
            Simulador de pagamento
          </h1>
          <p className="mt-5 text-[0.9375rem] leading-relaxed text-mist">
            Esta página substitui o checkout do provedor de pagamento nos testes locais. A escolha abaixo passa pelas mesmas
            validações de um pagamento real (valor, forma de pagamento, idempotência e estoque).
          </p>

          <dl className="mt-8 border-t border-line text-[0.9375rem]">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
                <dt className="eyebrow text-mist">{label}</dt>
                <dd className="num">{value}</dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4 border-b border-line py-3">
              <dt className="eyebrow text-mist">Total</dt>
              <dd className="num text-[1.375rem] text-gold">{formatBRL(order.totalCents)}</dd>
            </div>
          </dl>

          {canPay ? (
            <form action={simulateFakePayment} className="mt-8 grid gap-3">
              <input type="hidden" name="orderId" value={order.id} />
              <input type="hidden" name="token" value={token} />
              <button name="decision" value="approve" className={buttonClasses({ variant: "primary", block: true })}>
                Aprovar pagamento
              </button>
              <button
                name="decision"
                value="reject"
                className={buttonClasses({ variant: "secondary", block: true })}
              >
                Recusar pagamento
              </button>
              <button name="decision" value="pending" className={buttonClasses({ variant: "secondary", block: true })}>
                Manter pendente
              </button>
              <details className="mt-2 border-t border-line pt-3 text-[0.875rem] text-mist">
                <summary className="eyebrow cursor-pointer">Cenários avançados</summary>
                <button
                  name="decision"
                  value="approve_wrong_amount"
                  className={buttonClasses({ variant: "secondary", size: "sm", block: true, className: "mt-3" })}
                >
                  Aprovar com valor divergente (R$ 1,00 a menos)
                </button>
              </details>
            </form>
          ) : (
            <p className="mt-8 text-[0.9375rem] text-mist">Este pedido não aceita mais pagamentos simulados.</p>
          )}

          <p className="mt-8 text-[0.875rem]">
            <Link href={orderUrl} className="link-underline text-ivory hover:text-gold">
              Voltar ao pedido
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}

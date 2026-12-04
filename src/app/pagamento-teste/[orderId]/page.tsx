import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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

  return (
    <main className="min-h-screen bg-ink px-4 py-10 font-sans text-ivory">
      <div className="mx-auto max-w-lg">
        <p
          role="alert"
          className="border border-gold bg-ink-2 px-4 py-3 text-center text-sm font-semibold uppercase tracking-[0.2em] text-gold"
        >
          Ambiente de teste — nenhum valor é cobrado
        </p>

        <section aria-labelledby="titulo" className="mt-8 border border-line bg-ink-2 p-6">
          <h1 id="titulo" className="font-serif text-2xl">
            Simulador de pagamento
          </h1>
          <p className="mt-2 text-sm text-mist">
            Esta página substitui o checkout do provedor de pagamento durante testes locais. A escolha abaixo passa
            pelas mesmas validações de um pagamento real (valor, forma de pagamento, idempotência e estoque).
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-mist">Pedido</dt>
            <dd className="text-right">{order.number}</dd>
            <dt className="text-mist">Forma de pagamento</dt>
            <dd className="text-right">{order.paymentMethod === "pix" ? "PIX" : "Cartão"}</dd>
            <dt className="text-mist">Situação</dt>
            <dd className="text-right">{STATUS_LABEL[order.status] ?? order.status}</dd>
            <dt className="text-mist">Total</dt>
            <dd className="text-right text-lg text-gold">{formatBRL(order.totalCents)}</dd>
          </dl>

          {canPay ? (
            <form action={simulateFakePayment} className="mt-8 grid gap-3">
              <input type="hidden" name="orderId" value={order.id} />
              <input type="hidden" name="token" value={token} />
              <button
                name="decision"
                value="approve"
                className="bg-gold px-4 py-3 text-sm font-semibold uppercase tracking-widest text-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
              >
                Aprovar pagamento
              </button>
              <button
                name="decision"
                value="reject"
                className="border border-danger px-4 py-3 text-sm uppercase tracking-widest text-danger hover:bg-ink-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
              >
                Recusar pagamento
              </button>
              <button
                name="decision"
                value="pending"
                className="border border-line px-4 py-3 text-sm uppercase tracking-widest text-ivory hover:bg-ink-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
              >
                Manter pendente
              </button>
              <details className="mt-2 text-sm text-mist">
                <summary className="cursor-pointer">Cenários avançados</summary>
                <button
                  name="decision"
                  value="approve_wrong_amount"
                  className="mt-3 w-full border border-line px-4 py-2 text-xs uppercase tracking-widest hover:bg-ink-3"
                >
                  Aprovar com valor divergente (R$ 1,00 a menos)
                </button>
              </details>
            </form>
          ) : (
            <p className="mt-8 text-sm text-mist">Este pedido não aceita mais pagamentos simulados.</p>
          )}

          <p className="mt-6 text-center text-sm">
            <Link href={orderUrl} className="text-gold underline underline-offset-4">
              Voltar ao pedido
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}

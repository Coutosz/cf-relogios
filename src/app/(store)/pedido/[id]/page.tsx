import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Monogram } from "@/components/brand/logo";
import { MinuteTrack } from "@/components/brand/motifs";
import { AutoRefresh } from "@/components/store/auto-refresh";
import { PageTransition } from "@/components/store/page-transition";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { AlertIcon, CheckIcon, ClockIcon, InfoIcon, LockIcon, TruckIcon } from "@/components/ui/icons";
import { formatBRL } from "@/lib/money";
import { getPublicOrder, type PublicOrder, type PublicOrderStatus } from "@/server/orders/public";

export const metadata: Metadata = {
  title: "Seu pedido",
  robots: { index: false, follow: false },
};

const when = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

const STATUS: Record<PublicOrderStatus, { label: string; title: string; tone: "gold" | "success" | "muted" | "danger" }> = {
  pending_payment: { label: "Aguardando pagamento", title: "Falta pouco", tone: "gold" },
  paid: { label: "Pagamento confirmado", title: "Pagamento confirmado", tone: "success" },
  preparing: { label: "Em preparação", title: "Estamos preparando seu pedido", tone: "success" },
  shipped: { label: "Enviado", title: "Seu pedido está a caminho", tone: "success" },
  delivered: { label: "Entregue", title: "Pedido entregue", tone: "success" },
  cancelled: { label: "Cancelado", title: "Pedido cancelado", tone: "danger" },
  expired: { label: "Expirado", title: "O prazo de pagamento terminou", tone: "muted" },
  refunded: { label: "Reembolsado", title: "Pagamento reembolsado", tone: "muted" },
};

const TIMELINE: { key: PublicOrderStatus; label: string }[] = [
  { key: "pending_payment", label: "Pedido criado" },
  { key: "paid", label: "Pagamento" },
  { key: "preparing", label: "Preparação" },
  { key: "shipped", label: "Envio" },
  { key: "delivered", label: "Entrega" },
];

export default async function OrderPage({ params, searchParams }: PageProps<"/pedido/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : "";
  const order = token ? await getPublicOrder(id, token) : null;

  return (
    <PageTransition>
      <div className="mx-auto max-w-[var(--container-page)] px-5 pt-10 lg:px-8 lg:pt-16">
        {order ? <OrderView order={order} /> : <OrderNotFound />}
      </div>
    </PageTransition>
  );
}

function OrderNotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-16 text-center">
      <Monogram decorative className="h-14 w-14 text-ivory/80" />
      <h1 className="mt-8 text-display-md">Pedido não encontrado</h1>
      <p className="mt-4 text-[1rem] leading-relaxed text-mist">
        Não foi possível abrir este pedido. Confira se o link está completo, exatamente como você o recebeu ao finalizar a
        compra. Se o problema continuar, fale com o atendimento informando o número do pedido.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/atendimento" variant="secondary">
          Falar com o atendimento
        </ButtonLink>
        <ButtonLink href="/relogios" variant="ghost">
          Ver relógios
        </ButtonLink>
      </div>
    </div>
  );
}

function OrderView({ order }: { order: PublicOrder }) {
  const st = STATUS[order.status];
  const reachedIndex = (() => {
    const order_ = ["pending_payment", "paid", "preparing", "shipped", "delivered"];
    return order_.indexOf(order.status);
  })();
  const terminal = reachedIndex === -1;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16">
      {order.status === "pending_payment" ? <AutoRefresh /> : null}
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="eyebrow text-gold">Pedido {order.number}</p>
          <Badge tone={st.tone}>{st.label}</Badge>
          {order.isTestPayment ? <Badge tone="muted">Pagamento de teste</Badge> : null}
        </div>
        <h1 className="enter-rise mt-5 text-display-lg">{st.title}</h1>
        <p className="mt-4 max-w-xl text-[1.0625rem] leading-relaxed text-ivory/80">
          {order.customerFirstName ? `${order.customerFirstName}, ` : ""}
          <StatusText order={order} />
        </p>

        {order.status === "pending_payment" && order.checkoutUrl ? (
          <div className="mt-8 flex flex-col gap-4 border border-gold/40 bg-ink-2 p-6">
            <p className="flex items-center gap-2 text-[0.9375rem]">
              <ClockIcon size={17} className="text-gold" />
              Reservado até <time dateTime={order.expiresAt}>{when.format(new Date(order.expiresAt))}</time>
            </p>
            <div>
              <ButtonLink href={order.checkoutUrl} size="lg" icon={<LockIcon size={16} />} className="w-full sm:w-auto">
                {order.paymentMethod === "pix" ? "Pagar com PIX" : "Pagar com cartão"}
              </ButtonLink>
            </div>
            <p className="text-[0.8125rem] text-mist">
              Esta página é atualizada automaticamente quando o provedor confirma o pagamento.
            </p>
          </div>
        ) : null}

        {order.status === "shipped" || order.status === "delivered" ? (
          <div className="mt-8 flex gap-3 border border-line p-5">
            <TruckIcon size={20} className="mt-0.5 shrink-0 text-gold" />
            <div>
              <p className="text-[0.9375rem]">Código de rastreio</p>
              {order.trackingCode ? (
                <p className="tabular mt-1 select-all font-mono text-[1.0625rem] tracking-[0.08em] text-gold">{order.trackingCode}</p>
              ) : (
                <p className="mt-1 text-[0.875rem] text-mist">O código será informado assim que estiver disponível.</p>
              )}
            </div>
          </div>
        ) : null}

        {!terminal ? (
          <ol className="mt-12 flex flex-col gap-3 sm:grid sm:grid-cols-5 sm:gap-2" aria-label="Andamento do pedido">
            {TIMELINE.map((t, i) => {
              const done = i <= reachedIndex;
              return (
                <li key={t.key} className="flex items-center gap-3 sm:flex-col sm:items-stretch">
                  <span className={cn("h-px w-6 shrink-0 sm:w-full", done ? "bg-gold" : "bg-line-strong")} aria-hidden="true" />
                  <span className={cn("flex items-center gap-1.5 text-[0.875rem] sm:text-[0.8125rem]", done ? "text-ivory" : "text-mist")}>
                    {done ? <CheckIcon size={13} className="shrink-0 text-gold" /> : null}
                    {t.label}
                    <span className="sr-only">{done ? "(concluído)" : "(pendente)"}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        ) : null}

        <MinuteTrack tone="line" className="mt-14" />
        <dl className="mt-8 grid gap-6 text-[0.9375rem] sm:grid-cols-3">
          <div>
            <dt className="label text-mist">Feito em</dt>
            <dd className="mt-1.5">{when.format(new Date(order.createdAt))}</dd>
          </div>
          <div>
            <dt className="label text-mist">Entrega</dt>
            <dd className="mt-1.5">
              {order.shipping.city}/{order.shipping.uf}
              <span className="block text-mist">CEP {order.shipping.cepMasked}</span>
            </dd>
          </div>
          <div>
            <dt className="label text-mist">Contato</dt>
            <dd className="mt-1.5 break-all">{order.maskedEmail}</dd>
          </div>
        </dl>
        <p className="mt-10 flex items-start gap-2 text-[0.8125rem] text-mist">
          <InfoIcon size={15} className="mt-px shrink-0" />
          <span>
            Guarde o link desta página: ele é a forma de acompanhar o pedido. Dúvidas? Fale com o{" "}
            <Link href="/atendimento" className="link-underline text-ivory/90 hover:text-ivory">
              atendimento
            </Link>{" "}
            informando o número {order.number}.
          </span>
        </p>
      </div>

      <aside aria-label="Itens e valores" className="h-fit border border-line bg-ink-2 p-6 lg:sticky lg:top-24">
        <h2 className="font-serif text-[1.375rem]">Itens</h2>
        <ul className="mt-5 flex flex-col gap-4">
          {order.items.map((item, i) => (
            <li key={i} className="flex gap-3">
              <div className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden bg-ink-3">
                {item.image ? <Image src={item.image.url} alt="" fill sizes="56px" className="object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                {item.slug ? (
                  <Link href={`/relogios/${item.slug}`} className="text-[0.9375rem] hover:text-gold">
                    {item.name}
                  </Link>
                ) : (
                  <p className="text-[0.9375rem]">{item.name}</p>
                )}
                <p className="text-[0.75rem] text-mist">
                  {item.variantName && item.variantName.toLowerCase() !== "padrão" ? `${item.variantName} · ` : ""}
                  {item.quantity} × {formatBRL(item.unitPriceCents)}
                </p>
              </div>
              <p className="tabular text-[0.875rem]">{formatBRL(item.unitPriceCents * item.quantity)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-5 border-t border-line pt-4 text-[0.875rem]">
          <Row label="Subtotal" value={formatBRL(order.subtotalCents)} />
          {order.couponDiscountCents > 0 ? <Row label={`Cupom ${order.couponCode ?? ""}`} value={`− ${formatBRL(order.couponDiscountCents)}`} /> : null}
          {order.pixDiscountCents > 0 ? <Row label="Desconto PIX" value={`− ${formatBRL(order.pixDiscountCents)}`} gold /> : null}
          <Row label="Frete" value={order.shippingCents === 0 ? "Grátis" : formatBRL(order.shippingCents)} />
        </dl>
        <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
          <span className="text-[0.9375rem]">Total {order.paymentMethod === "pix" ? "no PIX" : "no cartão"}</span>
          <span className="tabular font-serif text-[1.625rem] leading-none text-gold">{formatBRL(order.totalCents)}</span>
        </div>
        {order.isTestPayment ? (
          <p className="mt-4 flex items-start gap-2 text-[0.75rem] text-mist">
            <AlertIcon size={14} className="mt-px shrink-0" />
            Pagamento de teste: nenhum valor real foi cobrado.
          </p>
        ) : null}
      </aside>
    </div>
  );
}

function StatusText({ order }: { order: PublicOrder }) {
  switch (order.status) {
    case "pending_payment":
      return order.checkoutUrl
        ? <>seu pedido foi criado e os itens estão reservados. Conclua o pagamento para confirmá-lo.</>
        : <>seu pedido foi criado. Estamos aguardando a confirmação do pagamento pelo provedor.</>;
    case "paid":
      return <>recebemos a confirmação do pagamento. O próximo passo é a preparação do envio.</>;
    case "preparing":
      return <>o pagamento foi confirmado e seu pedido está sendo preparado para envio.</>;
    case "shipped":
      return <>seu pedido foi enviado. Acompanhe a entrega pelo código de rastreio.</>;
    case "delivered":
      return <>o pedido consta como entregue. Esperamos que aproveite.</>;
    case "cancelled":
      return <>este pedido foi cancelado. Se houve cobrança, o estorno segue as regras do provedor de pagamento.</>;
    case "expired":
      return <>o pagamento não foi concluído dentro do prazo e a reserva dos itens foi liberada. Você pode fazer um novo pedido.</>;
    case "refunded":
      return <>o pagamento deste pedido foi reembolsado.</>;
  }
}

function Row({ label, value, gold }: { label: string; value: string; gold?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className="text-ivory/85">{label}</dt>
      <dd className={cn("tabular", gold && "text-gold")}>{value}</dd>
    </div>
  );
}

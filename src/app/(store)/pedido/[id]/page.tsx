import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AutoRefresh } from "@/components/store/auto-refresh";
import { PageTransition } from "@/components/store/page-transition";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { AlertIcon, LockIcon } from "@/components/ui/icons";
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
  pending_payment: { label: "Aguardando pagamento", title: "Conclua o pagamento", tone: "gold" },
  paid: { label: "Pagamento confirmado", title: "Pagamento confirmado", tone: "success" },
  preparing: { label: "Em preparação", title: "Pedido em preparação", tone: "success" },
  shipped: { label: "Enviado", title: "Pedido a caminho", tone: "success" },
  delivered: { label: "Entregue", title: "Pedido entregue", tone: "success" },
  cancelled: { label: "Cancelado", title: "Pedido cancelado", tone: "danger" },
  expired: { label: "Expirado", title: "Prazo de pagamento encerrado", tone: "muted" },
  refunded: { label: "Reembolsado", title: "Pagamento reembolsado", tone: "muted" },
};

const TIMELINE: { key: PublicOrderStatus; label: string }[] = [
  { key: "pending_payment", label: "Pedido criado" },
  { key: "paid", label: "Pagamento" },
  { key: "preparing", label: "Preparação" },
  { key: "shipped", label: "Envio" },
  { key: "delivered", label: "Entrega" },
];

const pad = (n: number) => String(n).padStart(2, "0");

export default async function OrderPage({ params, searchParams }: PageProps<"/pedido/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : "";
  const order = token ? await getPublicOrder(id, token) : null;

  return (
    <PageTransition>
      <div className="sheet-frame">{order ? <OrderView order={order} /> : <OrderNotFound />}</div>
    </PageTransition>
  );
}

function OrderNotFound() {
  return (
    <div className="max-w-2xl pt-8 lg:pt-14">
      <p className="eyebrow flex gap-2 text-mist">
        <span className="text-gold">Pedido</span>
        <span aria-hidden="true">—</span>
        <span>Link inválido</span>
      </p>
      <h1 className="caps-x mt-5 text-display-md text-ivory">
        <span className="enter-mask">
          <span className="enter-type">Pedido não encontrado</span>
        </span>
      </h1>
      <p className="enter-fade mt-5 text-[1.0625rem] leading-relaxed text-mist">
        Confira se o link está completo, igual ao que você recebeu ao finalizar a compra. Se continuar sem abrir, fale com
        o atendimento e informe o número do pedido.
      </p>
      <div className="mt-9 flex flex-wrap gap-3">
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

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 border-b border-line py-3">
      <dt className="eyebrow pt-0.5 text-mist">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function OrderView({ order }: { order: PublicOrder }) {
  const st = STATUS[order.status];
  const reachedIndex = TIMELINE.findIndex((t) => t.key === order.status);
  const terminal = reachedIndex === -1;

  return (
    <div className="grid gap-12 pt-8 lg:grid-cols-12 lg:gap-8 lg:pt-14">
      {order.status === "pending_payment" ? <AutoRefresh /> : null}
      <div className="lg:col-span-7">
        <div className="flex flex-wrap items-center gap-3">
          <p className="eyebrow text-mist">
            Pedido <span className="num text-gold">{order.number}</span>
          </p>
          <Badge tone={st.tone}>{st.label}</Badge>
          {order.isTestPayment ? <Badge tone="muted">Pagamento de teste</Badge> : null}
        </div>
        <h1 className="caps-x mt-5 text-display-md text-ivory">
          <span className="enter-mask">
            <span className="enter-type">{st.title}</span>
          </span>
        </h1>
        <p className="enter-fade mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-mist">
          {order.customerFirstName ? `${order.customerFirstName}, ` : ""}
          <StatusText order={order} />
        </p>

        {order.status === "pending_payment" && order.checkoutUrl ? (
          <div className="mt-9 border-y border-gold-deep py-6">
            <p className="eyebrow text-mist">
              Reservado até{" "}
              <time dateTime={order.expiresAt} className="num text-ivory">
                {when.format(new Date(order.expiresAt))}
              </time>
            </p>
            <div className="mt-5">
              <ButtonLink href={order.checkoutUrl} size="lg" icon={<LockIcon size={16} />} className="w-full sm:w-auto">
                {order.paymentMethod === "pix" ? "Pagar com PIX" : "Pagar com cartão"}
              </ButtonLink>
            </div>
            <p className="mt-4 text-[0.8125rem] text-mist">Esta página se atualiza sozinha quando o provedor confirma o pagamento.</p>
          </div>
        ) : null}

        {order.status === "shipped" || order.status === "delivered" ? (
          <div className="mt-9 border-y border-line py-5">
            <p className="eyebrow text-mist">Código de rastreio</p>
            {order.trackingCode ? (
              <p className="num mt-2 select-all text-[1.25rem] tracking-[0.08em] text-gold">{order.trackingCode}</p>
            ) : (
              <p className="mt-2 text-[0.875rem] text-mist">O código aparece aqui assim que estiver disponível.</p>
            )}
          </div>
        ) : null}

        {!terminal ? (
          <ol className="mt-12 grid gap-y-3 sm:grid-cols-5" aria-label="Andamento do pedido">
            {TIMELINE.map((t, i) => {
              const done = i <= reachedIndex;
              return (
                <li key={t.key} className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-center sm:block">
                  <span
                    aria-hidden="true"
                    className={cn("hidden h-[2px] sm:block", done ? "bg-gold" : "bg-line-strong", i > 0 && "sm:ml-px")}
                  />
                  <span className={cn("num text-[0.75rem] sm:mt-3 sm:block", done ? "text-gold" : "text-mist")}>{pad(i + 1)}</span>
                  <span className={cn("text-[0.875rem] sm:mt-1 sm:block sm:text-[0.8125rem]", done ? "text-ivory" : "text-mist")}>
                    {t.label}
                    <span className="sr-only">{done ? " (concluído)" : " (pendente)"}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        ) : null}

        <dl className="mt-12 border-t border-line text-[0.9375rem]">
          <Fact label="Feito em">
            <span className="num">{when.format(new Date(order.createdAt))}</span>
          </Fact>
          <Fact label="Entrega">
            {order.shipping.city}/{order.shipping.uf} · <span className="num text-mist">CEP {order.shipping.cepMasked}</span>
          </Fact>
          <Fact label="Contato">
            <span className="break-all">{order.maskedEmail}</span>
          </Fact>
        </dl>
        <p className="mt-8 max-w-xl text-[0.8125rem] leading-relaxed text-mist">
          Guarde o link desta página: é por ele que você acompanha o pedido. Dúvidas? Fale com o{" "}
          <Link href="/atendimento" className="link-underline text-ivory hover:text-gold">
            atendimento
          </Link>{" "}
          e informe o número <span className="num">{order.number}</span>.
        </p>
      </div>

      <aside aria-label="Itens e valores" className="h-fit border-t border-ivory pt-5 lg:sticky lg:top-24 lg:col-span-4 lg:col-start-9">
        <h2 className="caps-x text-[1.25rem]">Itens</h2>
        <ul className="mt-5 flex flex-col gap-4">
          {order.items.map((item, i) => (
            <li key={i} className="flex gap-3">
              <div className="plate aspect-[4/5] w-14 shrink-0">
                {item.image ? <Image src={item.image.url} alt="" fill sizes="56px" className="object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                {item.slug ? (
                  <Link href={`/relogios/${item.slug}`} className="title-x text-[0.9375rem] hover:text-gold">
                    {item.name}
                  </Link>
                ) : (
                  <p className="title-x text-[0.9375rem]">{item.name}</p>
                )}
                <p className="num text-[0.75rem] text-mist">
                  {item.variantName && item.variantName.toLowerCase() !== "padrão" ? `${item.variantName} · ` : ""}
                  {item.quantity} × {formatBRL(item.unitPriceCents)}
                </p>
              </div>
              <p className="num text-[0.8125rem]">{formatBRL(item.unitPriceCents * item.quantity)}</p>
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
          <span className="num text-[1.5rem] leading-none text-gold">{formatBRL(order.totalCents)}</span>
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
      return order.checkoutUrl ? (
        <>seu pedido foi criado e os itens estão reservados. Conclua o pagamento para confirmá-lo.</>
      ) : (
        <>seu pedido foi criado. Estamos aguardando a confirmação do pagamento pelo provedor.</>
      );
    case "paid":
      return <>recebemos a confirmação do pagamento. O próximo passo é a preparação do envio.</>;
    case "preparing":
      return <>o pagamento foi confirmado e seu pedido está sendo preparado para envio.</>;
    case "shipped":
      return <>seu pedido foi enviado. Acompanhe a entrega pelo código de rastreio.</>;
    case "delivered":
      return <>o pedido consta como entregue.</>;
    case "cancelled":
      return <>este pedido foi cancelado. Se houve cobrança, o estorno segue as regras do provedor de pagamento.</>;
    case "expired":
      return <>o pagamento não foi concluído no prazo e a reserva dos itens foi liberada. Você pode fazer um novo pedido.</>;
    case "refunded":
      return <>o pagamento deste pedido foi reembolsado.</>;
  }
}

function Row({ label, value, gold }: { label: string; value: string; gold?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className="text-ivory/85">{label}</dt>
      <dd className={cn("num", gold && "text-gold")}>{value}</dd>
    </div>
  );
}

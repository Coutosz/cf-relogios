import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { AdminForm } from "@/components/admin/form";
import { Checkbox, SubmitButton, TextArea, TextField } from "@/components/admin/fields";
import { Badge, Card, DescriptionList, OrderStatusBadge, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { formatCep, formatCpf, formatPhone } from "@/lib/br";
import { formatBRL } from "@/lib/money";
import { formatDateTime } from "@/server/admin/forms";
import { anonymizeOrder, changeOrderStatus, confirmReviewedPayment, updateOrderDetails } from "@/server/admin/order-actions";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { orderItems, orders, paymentEvents } from "@/server/db/schema";
import { formatOrderNumber, UUID_RE } from "@/server/orders/format";
import { ADMIN_TRANSITIONS, ANONYMIZABLE_STATUSES, OWNER_ONLY_TARGETS, TRANSITION_LABEL } from "@/server/orders/transitions";

export const metadata: Metadata = { title: "Pedido" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) notFound();
  const [items, events] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)).orderBy(asc(orderItems.id)),
    db.select().from(paymentEvents).where(eq(paymentEvents.orderId, id)).orderBy(desc(paymentEvents.receivedAt)),
  ]);
  const isOwner = admin.role === "owner";
  const transitions = ADMIN_TRANSITIONS[order.status].filter((t) => isOwner || !OWNER_ONLY_TARGETS.includes(t));
  const hasApprovedEvent = events.some((e) => e.status === "approved");

  return (
    <>
      <PageHeader
        title={`Pedido ${formatOrderNumber(order.number)}`}
        description={
          <>
            <Link href="/admin/pedidos" className="text-gold hover:underline">
              ← Pedidos
            </Link>{" "}
            · criado em {formatDateTime(order.createdAt)}
          </>
        }
        actions={
          <div className="flex items-center gap-2">
            <OrderStatusBadge status={order.status} />
            {order.needsReview ? <Badge tone="danger">Requer atenção</Badge> : null}
            {order.paymentProvider === "fake" ? <Badge>Pagamento de teste</Badge> : null}
            {order.anonymizedAt ? <Badge>Dados anonimizados</Badge> : null}
          </div>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 content-start gap-6">
          <Card title="Itens">
            <Table caption="Itens do pedido" head={<tr><Th>Produto</Th><Th>SKU</Th><Th className="text-right">Qtd.</Th><Th className="text-right">Unitário</Th><Th className="text-right">Total</Th></tr>}>
              {items.map((i) => (
                <tr key={i.id}>
                  <Td>
                    {i.productId ? (
                      <Link href={`/admin/produtos/${i.productId}`} className="hover:text-gold hover:underline">
                        {i.productName}
                      </Link>
                    ) : (
                      i.productName
                    )}
                    <p className="text-xs text-mist">
                      {i.variantName}
                      {i.pixEligible ? "" : " · sem desconto PIX"}
                    </p>
                  </Td>
                  <Td className="text-mist">{i.sku || "—"}</Td>
                  <Td className="text-right tabular-nums">{i.quantity}</Td>
                  <Td className="text-right tabular-nums">{formatBRL(i.unitPriceCents)}</Td>
                  <Td className="text-right tabular-nums">{formatBRL(i.unitPriceCents * i.quantity)}</Td>
                </tr>
              ))}
            </Table>
            <div className="mt-4 ml-auto max-w-xs">
              <DescriptionList
                items={[
                  ["Subtotal", formatBRL(order.subtotalCents)],
                  ...(order.pixDiscountCents ? ([["Desconto PIX", `− ${formatBRL(order.pixDiscountCents)}`]] as [string, string][]) : []),
                  ...(order.couponDiscountCents
                    ? ([[`Cupom ${order.couponCode ?? ""}`, `− ${formatBRL(order.couponDiscountCents)}`]] as [string, string][])
                    : []),
                  ["Frete", order.shippingCents ? formatBRL(order.shippingCents) : "Grátis"],
                  ["Total", <strong key="t" className="text-gold">{formatBRL(order.totalCents)}</strong>],
                ]}
              />
            </div>
          </Card>

          <Card title="Pagamento">
            <DescriptionList
              items={[
                ["Forma", order.paymentMethod === "pix" ? "PIX" : "Cartão (checkout do provedor)"],
                ["Provedor", order.paymentProvider === "fake" ? "Dublê de testes (sem cobrança)" : "Mercado Pago"],
                ["Preferência", order.providerReference ?? "—"],
                ["Pagamento", order.providerPaymentId ?? "—"],
                ["Pago em", formatDateTime(order.paidAt)],
                ["Expira em", order.status === "pending_payment" ? formatDateTime(order.expiresAt) : "—"],
              ]}
            />
            <h3 className="mb-2 mt-5 text-xs uppercase tracking-wider text-mist">Notificações de pagamento</h3>
            {events.length === 0 ? (
              <p className="text-sm text-mist">Nenhuma notificação recebida.</p>
            ) : (
              <Table caption="Eventos de pagamento" head={<tr><Th>Recebido</Th><Th>Pagamento</Th><Th>Status</Th><Th>Tipo</Th><Th className="text-right">Valor</Th></tr>}>
                {events.map((e) => (
                  <tr key={e.id}>
                    <Td className="whitespace-nowrap text-mist">{formatDateTime(e.receivedAt)}</Td>
                    <Td>{e.providerPaymentId}</Td>
                    <Td>
                      {e.status}
                      {e.statusDetail ? <p className="text-xs text-mist">{e.statusDetail}</p> : null}
                    </Td>
                    <Td className="text-mist">{e.paymentType ?? "—"}</Td>
                    <Td className="text-right tabular-nums">{e.amountCents === null ? "—" : formatBRL(e.amountCents)}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </div>

        <div className="grid min-w-0 content-start gap-6">
          {transitions.length > 0 ? (
            <Card title="Atualizar situação" description="Somente as mudanças permitidas para a situação atual são exibidas.">
              <div className="grid gap-3">
                {transitions.map((to) => (
                  <AdminForm key={to} action={changeOrderStatus.bind(null, order.id)} label={TRANSITION_LABEL[to]} className="grid gap-3 border border-line p-3">
                    <input type="hidden" name="to" value={to} />
                    {to === "shipped" ? (
                      <TextField name="trackingCode" label="Código de rastreio" maxLength={60} defaultValue={order.trackingCode} />
                    ) : null}
                    {to === "refunded" ? (
                      <Checkbox
                        name="confirmRefund"
                        required
                        label="Confirmo que o estorno já foi feito no painel do Mercado Pago."
                        hint="Este botão só registra o estorno aqui e devolve os itens ao estoque; ele não devolve o dinheiro."
                      />
                    ) : null}
                    {to === "cancelled" ? (
                      <Checkbox
                        name="confirmCancel"
                        required
                        label="Confirmo o cancelamento deste pedido não pago."
                        hint="O estoque é liberado. Se o cliente pagar depois, o pedido volta como pago e fica sinalizado."
                      />
                    ) : null}
                    <div>
                      <SubmitButton variant={to === "refunded" || to === "cancelled" ? "danger" : "primary"}>{TRANSITION_LABEL[to]}</SubmitButton>
                    </div>
                  </AdminForm>
                ))}
              </div>
            </Card>
          ) : null}

          {isOwner && order.status === "pending_payment" && order.needsReview && hasApprovedEvent ? (
            <Card title="Pagamento em revisão" description="O provedor aprovou um pagamento que não passou na verificação automática (veja as notas).">
              <AdminForm action={confirmReviewedPayment.bind(null, order.id)} label="Confirmar pagamento" className="grid gap-3">
                <Checkbox name="confirmPayment" required label="Conferi o valor e a forma de pagamento no Mercado Pago e aceito este pagamento." />
                <div>
                  <SubmitButton>Confirmar pagamento</SubmitButton>
                </div>
              </AdminForm>
            </Card>
          ) : null}

          <Card title="Cliente e entrega">
            <DescriptionList
              items={[
                ["Nome", order.customerName],
                ["E-mail", order.customerEmail],
                ["Celular", formatPhone(order.customerPhone)],
                ["CPF", formatCpf(order.customerCpf)],
                [
                  "Endereço",
                  <>
                    {order.shipStreet}, {order.shipNumber}
                    {order.shipComplement ? ` — ${order.shipComplement}` : ""}
                    <br />
                    {order.shipDistrict} · {order.shipCity}/{order.shipUf}
                    <br />
                    CEP {formatCep(order.shipCep)}
                  </>,
                ],
              ]}
            />
          </Card>

          {order.anonymizedAt ? (
            <p className="text-xs text-mist">Dados pessoais anonimizados em {formatDateTime(order.anonymizedAt)} (LGPD). Itens e valores foram mantidos.</p>
          ) : null}

          <Card title="Rastreio e notas internas">
            <AdminForm action={updateOrderDetails.bind(null, order.id)} label="Rastreio e notas" className="grid gap-3">
              <TextField name="trackingCode" label="Código de rastreio" maxLength={60} defaultValue={order.trackingCode} />
              <TextArea name="adminNotes" label="Notas internas" rows={8} maxLength={5000} defaultValue={order.adminNotes} hint="Visíveis só no painel. Eventos automáticos também são registrados aqui." />
              {order.needsReview ? <Checkbox name="resolveReview" label="Marcar a pendência como resolvida" /> : null}
              <div>
                <SubmitButton variant="secondary">Salvar</SubmitButton>
              </div>
            </AdminForm>
          </Card>

          {isOwner && !order.anonymizedAt && ANONYMIZABLE_STATUSES.includes(order.status) ? (
            <Card
              title="Excluir / anonimizar dados pessoais"
              description="Para atender um pedido de eliminação (LGPD). Nome, e-mail, celular, CPF, endereço e CEP são substituídos; itens, valores, pagamentos, cidade e UF ficam para a contabilidade. O link do pedido deixa de funcionar."
            >
              <AdminForm action={anonymizeOrder.bind(null, order.id)} label="Anonimizar dados do cliente" className="grid gap-3">
                <Checkbox
                  name="confirmAnonymize"
                  required
                  label="Conferi que não há obrigação legal de guardar estes dados e quero anonimizá-los. Esta ação não pode ser desfeita."
                  hint="Veja docs/seguranca/retencao-de-dados.md. Revise também as notas internas, que não são alteradas."
                />
                <div>
                  <SubmitButton variant="danger">Anonimizar dados do cliente</SubmitButton>
                </div>
              </AdminForm>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

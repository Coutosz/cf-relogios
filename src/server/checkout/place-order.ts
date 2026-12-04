import "server-only";
import { randomUUID } from "node:crypto";
import { and, count, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { checkoutSchema, type CheckoutData, type CheckoutInput, type PlaceOrderResult } from "@/lib/checkout/schema";
import { quoteCart } from "@/server/cart/quote";
import { getDb } from "@/server/db/client";
import { coupons, orderItems, orders, productVariants } from "@/server/db/schema";
import { maybeExpireStaleOrders } from "@/server/orders/expiration";
import { appendNote, formatOrderNumber } from "@/server/orders/format";
import { OutOfStockError, releaseOrderStock, takeStock } from "@/server/orders/stock";
import { getPaymentProvider } from "@/server/payments";
import { PaymentProviderError } from "@/server/payments/types";
import { randomToken, sha256 } from "@/server/security/crypto";
import { getStoreSettings, toPricingRules } from "@/server/settings";

type FieldErrors = NonNullable<Extract<PlaceOrderResult, { ok: false }>["fieldErrors"]>;

class CouponUnavailableError extends Error {}
class TooManyPendingOrdersError extends Error {}

/**
 * SEC-09 (stock hoarding): unpaid orders hold stock until they expire, so one customer may keep
 * at most this many `pending_payment` orders at a time — counted by e-mail OR CPF.
 */
export const MAX_PENDING_ORDERS_PER_CUSTOMER = 2;
// Advisory-lock namespaces (pg_advisory_xact_lock(int, int)): checkouts of the same CPF / e-mail
// run one at a time, so concurrent requests cannot both pass the limit. Always CPF first, then
// e-mail, so two transactions can never wait on each other in a cycle.
const LOCK_CPF = 9101;
const LOCK_EMAIL = 9102;

const fail = (error: string, extra: Omit<Extract<PlaceOrderResult, { ok: false }>, "ok" | "error"> = {}): PlaceOrderResult => ({
  ok: false,
  error,
  ...extra,
});

function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]): FieldErrors {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out as FieldErrors;
}

/**
 * Creates an order from the checkout form. Everything that costs money is recomputed here
 * from the database; the client only contributes ids, quantities and the customer's data.
 * See docs/arquitetura.md for the full flow.
 */
export async function createOrderFromCheckout(raw: CheckoutInput): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) {
    return fail("Revise os campos destacados.", { fieldErrors: fieldErrorsFrom(parsed.error.issues) });
  }
  const data: CheckoutData = parsed.data;

  const provider = getPaymentProvider();
  if (!provider) {
    return fail("O pagamento online ainda não está disponível. Entre em contato com a loja para concluir sua compra.");
  }

  // Free stock held by abandoned orders before checking availability.
  await maybeExpireStaleOrders();

  const quote = await quoteCart({
    entries: data.entries,
    paymentMethod: data.paymentMethod,
    couponCode: data.couponCode,
    cep: data.cep,
  });

  if (quote.removedVariantIds.length > 0) {
    return fail("Alguns produtos do carrinho não estão mais disponíveis. Revise o carrinho.", { cartChanged: true });
  }
  if (quote.lines.length === 0) return fail("Seu carrinho está vazio.", { cartChanged: true });
  if (quote.lines.some((l) => l.issue !== null || l.quantity < l.requestedQuantity)) {
    return fail("Um ou mais itens não têm estoque suficiente. Revise as quantidades.", { cartChanged: true });
  }
  if (quote.shipping.status !== "ok") {
    return fail("Ainda não entregamos neste CEP.", { fieldErrors: { cep: "Não há entrega disponível para este CEP." } });
  }
  if (quote.shipping.uf !== data.uf) {
    return fail("O estado não corresponde ao CEP informado.", { fieldErrors: { uf: "O estado não corresponde ao CEP." } });
  }
  if (data.couponCode && quote.coupon && (quote.coupon.status === "invalid" || quote.coupon.status === "below_minimum")) {
    const message =
      quote.coupon.status === "invalid"
        ? "Cupom inválido, expirado ou esgotado."
        : "O pedido não atinge o valor mínimo deste cupom.";
    return fail(message, { fieldErrors: { couponCode: message }, cartChanged: true });
  }

  const { pricing } = quote;
  if (data.expectedTotalCents !== undefined && data.expectedTotalCents !== pricing.totalCents) {
    return fail("Os valores do pedido foram atualizados. Confira o resumo antes de continuar.", { cartChanged: true });
  }

  const settings = await getStoreSettings();
  const token = randomToken(32);
  const idempotencyKey = randomUUID();
  const expiresAt = new Date(Date.now() + settings.orderExpirationMinutes * 60_000);
  const usesCoupon = pricing.couponDiscountCents > 0 && Boolean(data.couponCode);

  const db = await getDb();
  let created: { id: string; number: number };
  try {
    created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${sql.raw(String(LOCK_CPF))}, hashtext(${data.cpf}))`);
      await tx.execute(sql`select pg_advisory_xact_lock(${sql.raw(String(LOCK_EMAIL))}, hashtext(${data.email}))`);
      const [open] = await tx
        .select({ pending: count() })
        .from(orders)
        .where(
          and(
            eq(orders.status, "pending_payment"),
            gt(orders.expiresAt, new Date()),
            or(eq(orders.customerEmail, data.email), eq(orders.customerCpf, data.cpf)),
          ),
        );
      if ((open?.pending ?? 0) >= MAX_PENDING_ORDERS_PER_CUSTOMER) throw new TooManyPendingOrdersError();

      const [order] = await tx
        .insert(orders)
        .values({
          paymentMethod: data.paymentMethod,
          accessTokenHash: sha256(token),
          customerName: data.name,
          customerEmail: data.email,
          customerPhone: data.phone,
          customerCpf: data.cpf,
          shipCep: data.cep,
          shipStreet: data.street,
          shipNumber: data.number,
          shipComplement: data.complement || null,
          shipDistrict: data.district,
          shipCity: data.city,
          shipUf: data.uf,
          subtotalCents: pricing.subtotalCents,
          pixDiscountCents: pricing.pixDiscountCents,
          couponDiscountCents: pricing.couponDiscountCents,
          couponCode: usesCoupon ? data.couponCode! : null,
          shippingCents: pricing.shippingCents ?? 0,
          totalCents: pricing.totalCents,
          pricingSnapshot: {
            version: 1,
            computedAt: new Date().toISOString(),
            rules: toPricingRules(settings),
            pricing,
            coupon: quote.coupon,
            shipping: quote.shipping,
          },
          paymentProvider: provider.name,
          idempotencyKey,
          expiresAt,
        })
        .returning({ id: orders.id, number: orders.number });

      // Item snapshots: names, SKU and unit prices as they were when the order was placed.
      const skus = await tx
        .select({ id: productVariants.id, sku: productVariants.sku })
        .from(productVariants)
        .where(inArray(productVariants.id, quote.lines.map((l) => l.variantId)));
      await tx.insert(orderItems).values(
        quote.lines.map((l) => ({
          orderId: order!.id,
          productId: l.productId,
          variantId: l.variantId,
          productName: l.name,
          variantName: l.variantName,
          sku: skus.find((s) => s.id === l.variantId)?.sku ?? "",
          unitPriceCents: l.unitPriceCents,
          quantity: l.quantity,
          pixEligible: l.pixEligible,
        })),
      );

      for (const l of quote.lines) {
        if (!(await takeStock(tx, l.variantId, l.quantity))) throw new OutOfStockError(l.variantId);
      }

      if (usesCoupon) {
        const used = await tx
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(
            and(
              eq(coupons.code, data.couponCode!),
              eq(coupons.active, true),
              or(isNull(coupons.maxUses), lt(coupons.usedCount, coupons.maxUses)),
            ),
          )
          .returning({ id: coupons.id });
        if (used.length === 0) throw new CouponUnavailableError();
      }
      return order!;
    });
  } catch (error) {
    if (error instanceof OutOfStockError) {
      return fail("Um dos itens acabou de esgotar. Revise o carrinho.", { cartChanged: true });
    }
    if (error instanceof TooManyPendingOrdersError) {
      return fail(
        "Já existe pedido aguardando pagamento com este e-mail ou CPF. Conclua o pagamento pelo link do pedido " +
          `ou aguarde ele expirar (em até ${settings.orderExpirationMinutes} minutos) para fazer um novo pedido.`,
      );
    }
    if (error instanceof CouponUnavailableError) {
      const message = "Este cupom atingiu o limite de usos.";
      return fail(message, { fieldErrors: { couponCode: message }, cartChanged: true });
    }
    throw error;
  }

  try {
    const session = await provider.createCheckout({
      orderId: created.id,
      orderNumber: created.number,
      totalCents: pricing.totalCents,
      paymentMethod: data.paymentMethod,
      accessToken: token,
      expiresAt,
      idempotencyKey,
      maxInstallments: settings.maxInstallments,
    });
    await db
      .update(orders)
      .set({
        providerReference: session.reference,
        // The fake checkout URL embeds the access token: never store it.
        checkoutUrl: provider.name === "fake" ? null : session.checkoutUrl,
      })
      .where(eq(orders.id, created.id));
    return { ok: true, orderId: created.id, orderNumber: formatOrderNumber(created.number), redirectUrl: session.checkoutUrl };
  } catch (error) {
    console.error(
      `[checkout] pedido ${formatOrderNumber(created.number)}: falha ao criar o pagamento —`,
      error instanceof PaymentProviderError ? error.message : "erro inesperado",
    );
    await cancelAfterPaymentSetupFailure(created.id);
    return fail("Não foi possível iniciar o pagamento agora. Nenhum valor foi cobrado — tente novamente em instantes.");
  }
}

async function cancelAfterPaymentSetupFailure(orderId: string) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [o] = await tx.select({ adminNotes: orders.adminNotes }).from(orders).where(eq(orders.id, orderId)).for("update");
    await tx
      .update(orders)
      .set({ status: "cancelled", adminNotes: appendNote(o?.adminNotes ?? null, "Falha ao criar a cobrança no provedor; pedido cancelado e estoque liberado.") })
      .where(eq(orders.id, orderId));
    await releaseOrderStock(tx, orderId);
  });
}

import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { orderItems, orders, productImages, products } from "@/server/db/schema";
import { fakeCheckoutPath } from "@/server/payments/fake";
import { safeEqual, sha256 } from "@/server/security/crypto";
import { expireOrder } from "./expiration";
import { formatOrderNumber, maskCep, maskEmail, UUID_RE } from "./format";

/**
 * CONTRACT (implementation owned by fullstack-engineer; page UI by creative-director).
 *
 * Public order view for the customer, reachable only with the per-order access token
 * that is created with the order (`/pedido/[id]?t=<token>`). Returns null when the id or
 * token do not match (never reveal whether an order exists). Personal data is masked.
 */
export type PublicOrderStatus =
  | "pending_payment"
  | "paid"
  | "preparing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "expired"
  | "refunded";

export type PublicOrder = {
  id: string;
  number: string; // "CF-000123"
  status: PublicOrderStatus;
  paymentMethod: "pix" | "card";
  createdAt: string; // ISO
  paidAt: string | null;
  expiresAt: string;
  /** Hosted checkout URL to resume payment while pending (null otherwise). */
  checkoutUrl: string | null;
  trackingCode: string | null;
  customerFirstName: string;
  maskedEmail: string; // "pe***@gmail.com"
  shipping: { city: string; uf: string; cepMasked: string };
  items: {
    name: string;
    variantName: string;
    quantity: number;
    unitPriceCents: number;
    image: { url: string; alt: string; width: number; height: number } | null;
    slug: string | null;
  }[];
  subtotalCents: number;
  pixDiscountCents: number;
  couponDiscountCents: number;
  couponCode: string | null;
  shippingCents: number;
  totalCents: number;
  /** True when the order was paid through the local test double (never in production). */
  isTestPayment: boolean;
};

const TOKEN_RE = /^[A-Za-z0-9_-]{20,128}$/;

export async function getPublicOrder(orderId: string, token: string): Promise<PublicOrder | null> {
  if (typeof orderId !== "string" || typeof token !== "string") return null;
  if (!UUID_RE.test(orderId) || !TOKEN_RE.test(token)) return null;

  const db = await getDb();
  let [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  // Constant-time comparison of the token hash; same null answer for "no order" and "wrong token".
  if (!order || !safeEqual(order.accessTokenHash, sha256(token))) return null;

  // Show the truth right away instead of waiting for the expiration job.
  if (order.status === "pending_payment" && order.expiresAt < new Date() && (await expireOrder(order.id))) {
    [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  }

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(asc(orderItems.id));
  const productIds = [...new Set(items.map((i) => i.productId).filter((id): id is number => id !== null))];
  const [productRows, imageRows] = productIds.length
    ? await Promise.all([
        db.select({ id: products.id, slug: products.slug, active: products.active }).from(products).where(inArray(products.id, productIds)),
        db.select().from(productImages).where(inArray(productImages.productId, productIds)).orderBy(asc(productImages.position)),
      ])
    : [[], []];

  const canResume = order.status === "pending_payment" && order.expiresAt > new Date();
  const checkoutUrl = !canResume
    ? null
    : order.paymentProvider === "fake"
      ? fakeCheckoutPath(order.id, token)
      : order.checkoutUrl;

  return {
    id: order.id,
    number: formatOrderNumber(order.number),
    status: order.status,
    paymentMethod: order.paymentMethod,
    createdAt: order.createdAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    expiresAt: order.expiresAt.toISOString(),
    checkoutUrl,
    trackingCode: order.trackingCode,
    customerFirstName: order.customerName.trim().split(/\s+/)[0] ?? "",
    maskedEmail: maskEmail(order.customerEmail),
    shipping: { city: order.shipCity, uf: order.shipUf, cepMasked: maskCep(order.shipCep) },
    items: items.map((item) => {
      const product = productRows.find((p) => p.id === item.productId);
      const image = imageRows.find((img) => img.productId === item.productId);
      return {
        name: item.productName,
        variantName: item.variantName,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        image: image ? { url: image.url, alt: image.alt || item.productName, width: image.width, height: image.height } : null,
        slug: product?.active ? product.slug : null,
      };
    }),
    subtotalCents: order.subtotalCents,
    pixDiscountCents: order.pixDiscountCents,
    couponDiscountCents: order.couponDiscountCents,
    couponCode: order.couponCode,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    isTestPayment: order.paymentProvider === "fake",
  };
}

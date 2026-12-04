import "server-only";
import { and, asc, count, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { dataSubjectRequests, orderItems, orders, products, productVariants } from "@/server/db/schema";

/** Orders that represent real sales (refunded, cancelled and expired are excluded). */
export const SALE_STATUSES = ["paid", "preparing", "shipped", "delivered"] as const;

export type Dashboard = {
  periodDays: number;
  revenueCents: number;
  orderCount: number;
  averageTicketCents: number;
  daily: { day: string; revenueCents: number; orders: number }[];
  topProducts: { name: string; units: number; revenueCents: number }[];
  pendingPayment: number;
  needsReview: number;
  toShip: number;
  openDataRequests: number;
  lowStock: { productId: number; product: string; variant: string; stock: number }[];
};

/** Sales figures from paid orders only (by payment date, São Paulo time). */
export async function getDashboard(now = new Date(), periodDays = 30): Promise<Dashboard> {
  const db = await getDb();
  const since = new Date(now.getTime() - periodDays * 86_400_000);
  const sales = and(inArray(orders.status, [...SALE_STATUSES]), gte(orders.paidAt, since), lte(orders.paidAt, now));

  const [totals] = await db
    .select({ revenue: sql<number>`coalesce(sum(${orders.totalCents}), 0)::int`, n: count() })
    .from(orders)
    .where(sales);

  const dayExpr = sql<string>`to_char(${orders.paidAt} at time zone 'America/Sao_Paulo', 'YYYY-MM-DD')`;
  const daily = await db
    .select({ day: dayExpr, revenueCents: sql<number>`sum(${orders.totalCents})::int`, orders: count() })
    .from(orders)
    .where(sales)
    .groupBy(dayExpr)
    .orderBy(asc(dayExpr));

  const topProducts = await db
    .select({
      name: orderItems.productName,
      units: sql<number>`sum(${orderItems.quantity})::int`,
      revenueCents: sql<number>`sum(${orderItems.quantity} * ${orderItems.unitPriceCents})::int`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(sales)
    .groupBy(orderItems.productName)
    .orderBy(desc(sql`sum(${orderItems.quantity})`))
    .limit(5);

  const statusCount = async (status: (typeof orders.status.enumValues)[number]) =>
    ((await db.select({ n: count() }).from(orders).where(eq(orders.status, status)))[0]?.n ?? 0);
  const [pendingPayment, toShipPaid, toShipPreparing, review, openRequests, lowStock] = await Promise.all([
    statusCount("pending_payment"),
    statusCount("paid"),
    statusCount("preparing"),
    db.select({ n: count() }).from(orders).where(eq(orders.needsReview, true)),
    db.select({ n: count() }).from(dataSubjectRequests).where(inArray(dataSubjectRequests.status, ["open", "in_progress"])),
    db
      .select({ productId: products.id, product: products.name, variant: productVariants.name, stock: productVariants.stock })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(and(eq(products.active, true), eq(productVariants.active, true), lte(productVariants.stock, 2)))
      .orderBy(asc(productVariants.stock), asc(products.name))
      .limit(8),
  ]);

  const revenueCents = totals?.revenue ?? 0;
  const orderCount = totals?.n ?? 0;
  return {
    periodDays,
    revenueCents,
    orderCount,
    averageTicketCents: orderCount ? Math.round(revenueCents / orderCount) : 0,
    daily,
    topProducts,
    pendingPayment,
    needsReview: review[0]?.n ?? 0,
    toShip: toShipPaid + toShipPreparing,
    openDataRequests: openRequests[0]?.n ?? 0,
    lowStock,
  };
}

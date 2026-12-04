import "server-only";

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

export async function getPublicOrder(orderId: string, token: string): Promise<PublicOrder | null> {
  void orderId;
  void token;
  return null;
}

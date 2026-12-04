/**
 * CF Relógios — database schema (PostgreSQL dialect).
 *
 * Runs on PGlite (embedded Postgres) in local development and on any managed
 * PostgreSQL in production. Money is always stored as integer cents (BRL) and
 * percentages as basis points (1000 bps = 10%) to avoid floating point errors.
 */
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  /** Optional editorial cover image path (e.g. /products/...webp or /media/...). */
  coverImage: text("cover_image"),
  position: integer("position").notNull().default(0),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

/** A free-form technical attribute shown on the product page (only confirmed data). */
export type ProductSpec = { label: string; value: string };

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    shortDescription: text("short_description").notNull().default(""),
    description: text("description").notNull().default(""),
    categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
    /** Regular price (card / other methods) in cents. */
    priceCents: integer("price_cents").notNull(),
    /** Whether the PIX discount applies to this product. */
    pixEligible: boolean("pix_eligible").notNull().default(true),
    active: boolean("active").notNull().default(true),
    featured: boolean("featured").notNull().default(false),
    /** True while the photos are illustrative placeholders, not real product photos. */
    illustrativeImages: boolean("illustrative_images").notNull().default(true),
    // Technical data — nullable on purpose: only filled when confirmed by the supplier.
    caseMaterial: text("case_material"),
    caseDiameterMm: integer("case_diameter_mm"),
    caseThicknessMm: integer("case_thickness_mm"),
    strapMaterial: text("strap_material"),
    movement: text("movement"),
    waterResistance: text("water_resistance"),
    crystal: text("crystal"),
    weightGrams: integer("weight_grams"),
    warranty: text("warranty"),
    extraSpecs: jsonb("extra_specs").$type<ProductSpec[]>().notNull().default([]),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    ...timestamps,
  },
  (t) => [
    index("products_category_idx").on(t.categoryId),
    index("products_active_idx").on(t.active),
    check("products_price_positive", sql`${t.priceCents} > 0`),
  ],
);

/**
 * Every product has at least one variant. Stock always lives on the variant,
 * so products without options simply have a single "Padrão" variant.
 */
export const productVariants = pgTable(
  "product_variants",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull().default("Padrão"),
    sku: text("sku").notNull().unique(),
    /** Optional price override in cents; null = use the product price. */
    priceCents: integer("price_cents"),
    stock: integer("stock").notNull().default(0),
    position: integer("position").notNull().default(0),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    index("variants_product_idx").on(t.productId),
    check("variants_stock_non_negative", sql`${t.stock} >= 0`),
  ],
);

export const productImages = pgTable(
  "product_images",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    /** Public path: /products/... (bundled placeholder) or /media/... (admin upload). */
    url: text("url").notNull(),
    alt: text("alt").notNull().default(""),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    position: integer("position").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("images_product_idx").on(t.productId)],
);

/* ------------------------------------------------------------------ */
/* Commercial settings                                                 */
/* ------------------------------------------------------------------ */

/** Single-row table (id = 1) with the store's configurable commercial rules. */
export const storeSettings = pgTable("store_settings", {
  id: integer("id").primaryKey().default(1),
  pixEnabled: boolean("pix_enabled").notNull().default(true),
  /** PIX discount in basis points: 1000 = 10%. */
  pixDiscountBps: integer("pix_discount_bps").notNull().default(1000),
  /** If false, the customer gets the best of (PIX discount, coupon) — never both. */
  pixStacksWithCoupon: boolean("pix_stacks_with_coupon").notNull().default(false),
  /** If true, the PIX discount also applies to the shipping fee. Default: products only. */
  pixAppliesToShipping: boolean("pix_applies_to_shipping").notNull().default(false),
  /** Orders at or above this product subtotal ship for free. Null = disabled. */
  freeShippingThresholdCents: integer("free_shipping_threshold_cents"),
  /** Minimum paid units for a product to appear in "Mais vendidos". */
  bestsellerMinUnits: integer("bestseller_min_units").notNull().default(5),
  /** Minutes before an unpaid order expires and its stock is released. */
  orderExpirationMinutes: integer("order_expiration_minutes").notNull().default(30),
  /** Max card installments to advertise. Null = do not advertise installments. */
  maxInstallments: integer("max_installments"),
  ...timestamps,
});

/** Shipping fee per Brazilian state (UF). Values are configured by the store owner. */
export const shippingRates = pgTable("shipping_rates", {
  id: serial("id").primaryKey(),
  uf: text("uf").notNull().unique(),
  priceCents: integer("price_cents").notNull(),
  /** Free text shown to the customer, e.g. "5 a 8 dias úteis" — only when confirmed. */
  deliveryEstimate: text("delivery_estimate"),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

export const coupons = pgTable(
  "coupons",
  {
    id: serial("id").primaryKey(),
    /** Stored upper-case. */
    code: text("code").notNull().unique(),
    type: text("type", { enum: ["percent", "fixed"] }).notNull(),
    /** Basis points for "percent", cents for "fixed". */
    value: integer("value").notNull(),
    minSubtotalCents: integer("min_subtotal_cents").notNull().default(0),
    maxUses: integer("max_uses"),
    usedCount: integer("used_count").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (t) => [check("coupons_value_positive", sql`${t.value} > 0`)],
);

/* ------------------------------------------------------------------ */
/* Orders & payments                                                   */
/* ------------------------------------------------------------------ */

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
  "expired",
  "refunded",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["pix", "card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Human readable sequential number shown as CF-000123. */
    number: serial("number").notNull().unique(),
    status: text("status", { enum: ORDER_STATUSES }).notNull().default("pending_payment"),
    paymentMethod: text("payment_method", { enum: PAYMENT_METHODS }).notNull(),
    /** SHA-256 of the per-order access token used on the public order page. */
    accessTokenHash: text("access_token_hash").notNull(),
    // Customer (minimum data needed to invoice and deliver)
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone").notNull(),
    customerCpf: text("customer_cpf").notNull(),
    // Shipping address
    shipCep: text("ship_cep").notNull(),
    shipStreet: text("ship_street").notNull(),
    shipNumber: text("ship_number").notNull(),
    shipComplement: text("ship_complement"),
    shipDistrict: text("ship_district").notNull(),
    shipCity: text("ship_city").notNull(),
    shipUf: text("ship_uf").notNull(),
    // Totals (all server-calculated, in cents)
    subtotalCents: integer("subtotal_cents").notNull(),
    pixDiscountCents: integer("pix_discount_cents").notNull().default(0),
    couponDiscountCents: integer("coupon_discount_cents").notNull().default(0),
    couponCode: text("coupon_code"),
    shippingCents: integer("shipping_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    /** Snapshot of the pricing rules used, for auditability. */
    pricingSnapshot: jsonb("pricing_snapshot").$type<Record<string, unknown>>().notNull(),
    // Payment provider
    paymentProvider: text("payment_provider").notNull(),
    providerReference: text("provider_reference"),
    providerPaymentId: text("provider_payment_id"),
    checkoutUrl: text("checkout_url"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    stockReleased: boolean("stock_released").notNull().default(false),
    /**
     * Set when something needs a human decision: payment amount/method mismatch,
     * a late payment whose stock could not be re-reserved, a refund/chargeback at the
     * provider… The reason is appended to `adminNotes`. Flagged orders never expire.
     */
    needsReview: boolean("needs_review").notNull().default(false),
    trackingCode: text("tracking_code"),
    adminNotes: text("admin_notes"),
    /**
     * When the customer's personal data (name, e-mail, phone, CPF, street address) was
     * replaced by placeholders (LGPD request). Items, totals, city and UF are kept.
     */
    anonymizedAt: timestamp("anonymized_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("orders_status_idx").on(t.status),
    index("orders_status_expires_idx").on(t.status, t.expiresAt),
    index("orders_created_idx").on(t.createdAt),
    index("orders_email_idx").on(t.customerEmail),
    index("orders_cpf_idx").on(t.customerCpf),
    check("orders_total_non_negative", sql`${t.totalCents} >= 0`),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
    variantId: integer("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
    productName: text("product_name").notNull(),
    variantName: text("variant_name").notNull(),
    sku: text("sku").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    quantity: integer("quantity").notNull(),
    pixEligible: boolean("pix_eligible").notNull(),
  },
  (t) => [
    index("order_items_order_idx").on(t.orderId),
    check("order_items_qty_positive", sql`${t.quantity} > 0`),
  ],
);

/** Every verified payment notification, deduplicated — makes webhooks idempotent. */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: serial("id").primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerPaymentId: text("provider_payment_id").notNull(),
    status: text("status").notNull(),
    statusDetail: text("status_detail"),
    amountCents: integer("amount_cents"),
    paymentType: text("payment_type"),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("payment_events_dedupe").on(t.provider, t.providerPaymentId, t.status),
    index("payment_events_order_idx").on(t.orderId),
  ],
);

/* ------------------------------------------------------------------ */
/* Admin auth                                                          */
/* ------------------------------------------------------------------ */

export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["owner", "staff"] }).notNull().default("staff"),
  active: boolean("active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...timestamps,
});

export const adminSessions = pgTable(
  "admin_sessions",
  {
    /** SHA-256 of the random session token; the raw token only lives in the cookie. */
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("admin_sessions_user_idx").on(t.userId)],
);

export const adminAuditLog = pgTable(
  "admin_audit_log",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => adminUsers.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

/* ------------------------------------------------------------------ */
/* LGPD / marketing                                                    */
/* ------------------------------------------------------------------ */

export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  /** Version of the consent text the person agreed to. */
  consentVersion: text("consent_version").notNull(),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull().defaultNow(),
  /** Random token for one-click unsubscribe links. */
  unsubscribeToken: text("unsubscribe_token").notNull().unique(),
  unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
});

export const dataSubjectRequests = pgTable("data_subject_requests", {
  id: serial("id").primaryKey(),
  type: text("type", {
    enum: ["access", "correction", "deletion", "portability", "revoke_consent", "other"],
  }).notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  message: text("message").notNull(),
  status: text("status", { enum: ["open", "in_progress", "done", "rejected"] })
    .notNull()
    .default("open"),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  ...timestamps,
});

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  variants: many(productVariants),
  images: many(productImages),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, { fields: [productVariants.productId], references: [products.id] }),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
  paymentEvents: many(paymentEvents),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));

export const paymentEventsRelations = relations(paymentEvents, ({ one }) => ({
  order: one(orders, { fields: [paymentEvents.orderId], references: [orders.id] }),
}));

export const adminSessionsRelations = relations(adminSessions, ({ one }) => ({
  user: one(adminUsers, { fields: [adminSessions.userId], references: [adminUsers.id] }),
}));

import { describe, expect, it, vi } from "vitest";
import { buildPreferenceBody, createMercadoPagoProvider, parsePaymentResponse } from "@/server/payments/mercadopago";
import { checkPaymentMatchesOrder, mapProviderStatus, toCents } from "@/server/payments/status";
import type { CheckoutRequest, ProviderPayment } from "@/server/payments/types";

const ORDER_ID = "8f6c2a1e-1b2c-4d3e-9f00-123456789abc";

const pixPayment = (over: Partial<ProviderPayment> = {}): ProviderPayment => ({
  id: "1",
  status: "approved",
  statusDetail: "accredited",
  amountCents: 45_000,
  currency: "BRL",
  paymentMethodId: "pix",
  paymentTypeId: "bank_transfer",
  externalReference: ORDER_ID,
  ...over,
});

describe("status mapping", () => {
  it.each([
    ["approved", "approved"],
    ["pending", "pending"],
    ["in_process", "pending"],
    ["authorized", "pending"],
    ["in_mediation", "disputed"],
    ["rejected", "failed"],
    ["cancelled", "failed"],
    ["refunded", "refunded"],
    ["charged_back", "refunded"],
  ])("%s → %s", (status, outcome) => {
    expect(mapProviderStatus(status)).toBe(outcome);
  });

  it("returns null for unknown statuses", () => {
    expect(mapProviderStatus("something_new")).toBeNull();
    expect(mapProviderStatus("__proto__")).toBeNull();
  });
});

describe("payment ↔ order validation", () => {
  const order = { id: ORDER_ID, totalCents: 45_000, paymentMethod: "pix" as const };

  it("accepts an exact PIX payment", () => {
    expect(checkPaymentMatchesOrder(pixPayment(), order)).toEqual([]);
  });

  it("rejects a different amount, currency or reference", () => {
    expect(checkPaymentMatchesOrder(pixPayment({ amountCents: 44_999 }), order)).toEqual(["amount"]);
    expect(checkPaymentMatchesOrder(pixPayment({ amountCents: null }), order)).toEqual(["amount"]);
    expect(checkPaymentMatchesOrder(pixPayment({ currency: "USD" }), order)).toEqual(["currency"]);
    expect(checkPaymentMatchesOrder(pixPayment({ externalReference: "outro" }), order)).toEqual(["reference"]);
  });

  it("rejects a PIX order paid with another method (PIX discount abuse)", () => {
    expect(checkPaymentMatchesOrder(pixPayment({ paymentMethodId: "visa", paymentTypeId: "credit_card" }), order)).toEqual([
      "method",
    ]);
    expect(checkPaymentMatchesOrder(pixPayment({ paymentMethodId: "account_money", paymentTypeId: "account_money" }), order)).toEqual([
      "method",
    ]);
  });

  it("accepts any method for a card order (full price)", () => {
    const cardOrder = { ...order, paymentMethod: "card" as const };
    expect(checkPaymentMatchesOrder(pixPayment({ paymentMethodId: "visa", paymentTypeId: "credit_card" }), cardOrder)).toEqual([]);
  });

  it("converts decimal amounts to cents without float drift", () => {
    expect(toCents(1290.1)).toBe(129_010);
    expect(toCents("0.3")).toBe(30);
    expect(toCents(-1)).toBeNull();
    expect(toCents("abc")).toBeNull();
  });
});

describe("Mercado Pago preference", () => {
  const request: CheckoutRequest = {
    orderId: ORDER_ID,
    orderNumber: 123,
    totalCents: 45_000,
    paymentMethod: "pix",
    accessToken: "tok_abcdefghijklmnopqrstuvwxyz",
    expiresAt: new Date("2026-12-04T12:00:00.000Z"),
    idempotencyKey: "idem-1",
    maxInstallments: 6,
  };

  it("builds a single-item PIX-only preference with the server total", () => {
    const body = buildPreferenceBody(request, "https://loja.example.com", new Date("2026-12-04T11:00:00.000Z"));
    expect(body.items).toEqual([
      { id: "CF-000123", title: "Pedido CF-000123 — CF Relógios", quantity: 1, currency_id: "BRL", unit_price: 450 },
    ]);
    expect(body.external_reference).toBe(ORDER_ID);
    expect(body.notification_url).toBe("https://loja.example.com/api/webhooks/mercadopago");
    expect(body.auto_return).toBe("approved");
    expect(body.back_urls.success).toBe(`https://loja.example.com/pedido/${ORDER_ID}?t=tok_abcdefghijklmnopqrstuvwxyz`);
    expect(body.payment_methods.excluded_payment_types.map((t) => t.id)).toEqual([
      "credit_card",
      "debit_card",
      "ticket",
      "prepaid_card",
      "atm",
    ]);
    expect(body.payment_methods.installments).toBe(1);
    expect(body.expires).toBe(true);
    expect(body.expiration_date_to).toBe("2026-12-04T12:00:00.000Z");
  });

  it("limits card installments to the configured maximum and hides PIX", () => {
    const body = buildPreferenceBody({ ...request, paymentMethod: "card" }, "https://loja.example.com");
    expect(body.payment_methods.excluded_payment_types.map((t) => t.id)).toEqual(["bank_transfer", "ticket", "atm"]);
    expect(body.payment_methods.installments).toBe(6);
    expect(buildPreferenceBody({ ...request, paymentMethod: "card", maxInstallments: null }, "https://x.example").payment_methods.installments).toBe(1);
  });

  it("omits notification_url/auto_return for non-public origins (Mercado Pago requires HTTPS)", () => {
    const body = buildPreferenceBody(request, "http://localhost:3000");
    expect(body).not.toHaveProperty("notification_url");
    expect(body).not.toHaveProperty("auto_return");
  });

  it("sends the idempotency key and uses sandbox_init_point in sandbox", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({ id: "pref-1", init_point: "https://www.mercadopago.com.br/x", sandbox_init_point: "https://sandbox.mercadopago.com.br/x" }),
    );
    const provider = createMercadoPagoProvider({ accessToken: "TEST-123", siteUrl: "https://loja.example.com", sandbox: true, fetchImpl });
    const session = await provider.createCheckout(request);
    expect(session).toEqual({ reference: "pref-1", checkoutUrl: "https://sandbox.mercadopago.com.br/x" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.mercadopago.com/checkout/preferences");
    const headers = init.headers as Record<string, string>;
    expect(headers["X-Idempotency-Key"]).toBe("idem-1");
    expect(headers.Authorization).toBe("Bearer TEST-123");
  });

  it("maps the payments API response", () => {
    expect(
      parsePaymentResponse({
        id: 987,
        status: "approved",
        status_detail: "accredited",
        transaction_amount: 450,
        currency_id: "BRL",
        payment_method_id: "pix",
        payment_type_id: "bank_transfer",
        external_reference: ORDER_ID,
      }),
    ).toEqual(pixPayment({ id: "987" }));
    expect(parsePaymentResponse({})).toBeNull();
  });

  it("returns null for unknown payments and throws on transient errors", async () => {
    const notFound = createMercadoPagoProvider({
      accessToken: "x",
      siteUrl: "https://x.example",
      sandbox: false,
      fetchImpl: vi.fn(async () => new Response("{}", { status: 404 })),
    });
    expect(await notFound.fetchPayment("123")).toBeNull();
    expect(await notFound.fetchPayment("../etc")).toBeNull();

    const down = createMercadoPagoProvider({
      accessToken: "x",
      siteUrl: "https://x.example",
      sandbox: false,
      fetchImpl: vi.fn(async () => new Response("{}", { status: 502 })),
    });
    await expect(down.fetchPayment("123")).rejects.toThrow(/502/);
  });
});

import { createHmac } from "node:crypto";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { checkoutInput, loadOrder, seedStore, setEnv, variantStock } from "../../helpers/fixtures";
import { POST as cronPost } from "@/app/api/cron/expire-orders/route";
import { POST as webhookPost } from "@/app/api/webhooks/mercadopago/route";
import { createOrderFromCheckout } from "@/server/checkout/place-order";
import { buildManifest } from "@/server/payments/signature";

const SECRET = "assinatura-secreta-de-teste";
const CRON = "cron-secret-com-mais-de-24-caracteres";

beforeAll(setupTestDb);
beforeEach(async () => {
  await resetTestDb();
  setEnv({
    PAYMENT_PROVIDER: "mercadopago",
    MERCADOPAGO_ACCESS_TOKEN: "TEST-token",
    MERCADOPAGO_WEBHOOK_SECRET: SECRET,
    CRON_SECRET: CRON,
  });
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

/** Fake Mercado Pago API: preferences + one payment resource. */
function mockMercadoPago(payment: () => Record<string, unknown> | { status: number }) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith("/checkout/preferences")) {
      return Response.json({ id: "pref-1", init_point: "https://mp.example/i", sandbox_init_point: "https://mp.example/s" });
    }
    if (url.includes("/v1/payments/")) {
      const p = payment();
      if ("status" in p && typeof p.status === "number") return new Response("{}", { status: p.status });
      return Response.json(p);
    }
    return new Response("not found", { status: 404 });
  });
}

function notification(dataId: string, opts: { secret?: string; ts?: number; signature?: string | null; type?: string } = {}) {
  const ts = String(opts.ts ?? Math.floor(Date.now() / 1000));
  const requestId = "req-123";
  const v1 = createHmac("sha256", opts.secret ?? SECRET).update(buildManifest(dataId, requestId, ts)).digest("hex");
  const headers: Record<string, string> = { "content-type": "application/json", "x-request-id": requestId };
  const sig = opts.signature === undefined ? `ts=${ts},v1=${v1}` : opts.signature;
  if (sig !== null) headers["x-signature"] = sig;
  return new Request(`https://loja.example.com/api/webhooks/mercadopago?data.id=${dataId}&type=${opts.type ?? "payment"}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ type: opts.type ?? "payment", action: "payment.updated", data: { id: dataId } }),
  });
}

async function mpOrder() {
  const { variant } = await seedStore({ stock: 3 });
  const result = await createOrderFromCheckout(checkoutInput(variant.id));
  if (!result.ok) throw new Error(result.error);
  const order = await loadOrder(result.orderId);
  return { variant, order };
}

describe("POST /api/webhooks/mercadopago", () => {
  it("fetches the payment from the API and confirms the order (idempotent on retries)", async () => {
    const ref = {} as { order: Awaited<ReturnType<typeof mpOrder>>["order"] };
    const fetchMock = mockMercadoPago(() => ({
      id: 555,
      status: "approved",
      status_detail: "accredited",
      transaction_amount: ref.order.totalCents / 100,
      currency_id: "BRL",
      payment_method_id: "pix",
      payment_type_id: "bank_transfer",
      external_reference: ref.order.id,
    }));
    const { order } = await mpOrder();
    ref.order = order;

    const res = await webhookPost(notification("555"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "applied" });
    expect((await loadOrder(order.id)).status).toBe("paid");
    expect(fetchMock.mock.calls.some(([u]) => String(u) === "https://api.mercadopago.com/v1/payments/555")).toBe(true);

    const retry = await webhookPost(notification("555"));
    expect(await retry.json()).toEqual({ status: "duplicate" });
  });

  it("does not trust the body: a forged amount in the API answer is flagged, not confirmed", async () => {
    const ref = {} as { order: Awaited<ReturnType<typeof mpOrder>>["order"] };
    mockMercadoPago(() => ({
      id: 556,
      status: "approved",
      transaction_amount: 1,
      currency_id: "BRL",
      payment_method_id: "pix",
      payment_type_id: "bank_transfer",
      external_reference: ref.order.id,
    }));
    const { order } = await mpOrder();
    ref.order = order;
    const res = await webhookPost(notification("556"));
    expect(res.status).toBe(200);
    expect(await loadOrder(order.id)).toMatchObject({ status: "pending_payment", needsReview: true });
  });

  it("rejects bad, missing and stale signatures with 401 without calling the API", async () => {
    const fetchMock = mockMercadoPago(() => ({ status: 500 }));
    await mpOrder();
    fetchMock.mockClear();

    expect((await webhookPost(notification("555", { secret: "outro" }))).status).toBe(401);
    expect((await webhookPost(notification("555", { signature: null }))).status).toBe(401);
    expect((await webhookPost(notification("555", { ts: Math.floor(Date.now() / 1000) - 3600 }))).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("acknowledges unsigned legacy IPN calls and other topics without processing them", async () => {
    const fetchMock = mockMercadoPago(() => ({ status: 500 }));
    const ipn = new Request("https://loja.example.com/api/webhooks/mercadopago?topic=payment&id=1", { method: "POST" });
    expect((await webhookPost(ipn)).status).toBe(200);
    expect((await webhookPost(notification("777", { type: "topic_merchant_order_wh" }))).status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers 500 on transient API errors so Mercado Pago retries", async () => {
    mockMercadoPago(() => ({ status: 503 }));
    expect((await webhookPost(notification("558"))).status).toBe(500);
  });

  it("answers 200 for payments unknown to the API", async () => {
    mockMercadoPago(() => ({ status: 404 }));
    expect((await webhookPost(notification("559"))).status).toBe(200);
  });

  it("answers 503 when the integration is not configured", async () => {
    setEnv({ MERCADOPAGO_WEBHOOK_SECRET: undefined });
    expect((await webhookPost(notification("555"))).status).toBe(503);
  });
});

describe("POST /api/cron/expire-orders", () => {
  const call = (auth?: string) =>
    cronPost(new Request("https://loja.example.com/api/cron/expire-orders", { method: "POST", headers: auth ? { authorization: auth } : {} }));

  it("requires the bearer secret", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer errado")).status).toBe(401);
    expect((await call(CRON)).status).toBe(401);
  });

  it("expires overdue orders", async () => {
    mockMercadoPago(() => ({ status: 404 }));
    const { variant, order } = await mpOrder();
    expect(await variantStock(variant.id)).toBe(2);
    const res = await call(`Bearer ${CRON}`);
    expect(await res.json()).toEqual({ expired: 0 });

    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(Date.now() + 3 * 3600_000));
    try {
      const later = await call(`Bearer ${CRON}`);
      expect(await later.json()).toEqual({ expired: 1 });
    } finally {
      vi.useRealTimers();
    }
    expect((await loadOrder(order.id)).status).toBe("expired");
    expect(await variantStock(variant.id)).toBe(3);
  });

  it("is disabled without CRON_SECRET", async () => {
    setEnv({ CRON_SECRET: undefined });
    expect((await call(`Bearer ${CRON}`)).status).toBe(503);
  });
});

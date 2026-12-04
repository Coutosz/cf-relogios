import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildManifest, normalizeDataId, parseSignatureHeader, verifyMercadoPagoSignature } from "@/server/payments/signature";

const SECRET = "segredo-de-teste-do-webhook";
const NOW_S = 1_796_000_000; // fixed clock (seconds)

function sign(dataId: string | null, requestId: string | null, ts: string, secret = SECRET) {
  return createHmac("sha256", secret).update(buildManifest(dataId, requestId, ts)).digest("hex");
}

function check(overrides: Partial<Parameters<typeof verifyMercadoPagoSignature>[0]> = {}) {
  const ts = String(NOW_S);
  return verifyMercadoPagoSignature({
    signatureHeader: `ts=${ts},v1=${sign("123456789", "req-abc", ts)}`,
    requestId: "req-abc",
    dataId: "123456789",
    secret: SECRET,
    nowMs: NOW_S * 1000,
    ...overrides,
  });
}

describe("Mercado Pago webhook signature", () => {
  it("builds the documented manifest", () => {
    expect(buildManifest("123", "req-1", "1700000000")).toBe("id:123;request-id:req-1;ts:1700000000;");
    expect(buildManifest("123", null, "1700000000")).toBe("id:123;ts:1700000000;");
    expect(buildManifest("ABC123", "r", "1")).toBe("id:abc123;request-id:r;ts:1;");
  });

  it("lower-cases alphanumeric data.id only", () => {
    expect(normalizeDataId("ORD01ABC")).toBe("ord01abc");
    expect(normalizeDataId("a-B")).toBe("a-B");
  });

  it("parses ts and v1 regardless of spacing/order", () => {
    expect(parseSignatureHeader(" v1=abc , ts=123 ")).toEqual({ ts: "123", v1: "abc" });
  });

  it("accepts a valid signature", () => {
    expect(check()).toEqual({ ok: true });
  });

  it("accepts a valid signature without x-request-id (left out of the manifest)", () => {
    const ts = String(NOW_S);
    expect(
      check({ requestId: null, signatureHeader: `ts=${ts},v1=${sign("123456789", null, ts)}` }),
    ).toEqual({ ok: true });
  });

  it("accepts ts in milliseconds", () => {
    const ts = String(NOW_S * 1000);
    expect(check({ signatureHeader: `ts=${ts},v1=${sign("123456789", "req-abc", ts)}` })).toEqual({ ok: true });
  });

  it("rejects a tampered data.id, request id, ts or hash", () => {
    expect(check({ dataId: "123456780" })).toEqual({ ok: false, reason: "mismatch" });
    expect(check({ requestId: "req-other" })).toEqual({ ok: false, reason: "mismatch" });
    const ts = String(NOW_S + 1);
    expect(check({ signatureHeader: `ts=${ts},v1=${sign("123456789", "req-abc", String(NOW_S))}` })).toEqual({
      ok: false,
      reason: "mismatch",
    });
    const good = sign("123456789", "req-abc", String(NOW_S));
    const flipped = (good[0] === "a" ? "b" : "a") + good.slice(1);
    expect(check({ signatureHeader: `ts=${NOW_S},v1=${flipped}` })).toEqual({ ok: false, reason: "mismatch" });
  });

  it("rejects a signature made with another secret", () => {
    const ts = String(NOW_S);
    expect(check({ signatureHeader: `ts=${ts},v1=${sign("123456789", "req-abc", ts, "outro-segredo")}` })).toEqual({
      ok: false,
      reason: "mismatch",
    });
  });

  it("rejects stale (or future) timestamps beyond 10 minutes", () => {
    const old = String(NOW_S - 11 * 60);
    expect(check({ signatureHeader: `ts=${old},v1=${sign("123456789", "req-abc", old)}` })).toEqual({
      ok: false,
      reason: "stale",
    });
    const future = String(NOW_S + 11 * 60);
    expect(check({ signatureHeader: `ts=${future},v1=${sign("123456789", "req-abc", future)}` })).toEqual({
      ok: false,
      reason: "stale",
    });
    const recent = String(NOW_S - 9 * 60);
    expect(check({ signatureHeader: `ts=${recent},v1=${sign("123456789", "req-abc", recent)}` })).toEqual({ ok: true });
  });

  it("rejects missing or malformed headers", () => {
    expect(check({ signatureHeader: null })).toEqual({ ok: false, reason: "missing_signature" });
    expect(check({ signatureHeader: "  " })).toEqual({ ok: false, reason: "missing_signature" });
    expect(check({ signatureHeader: "v1=abc" })).toEqual({ ok: false, reason: "malformed_signature" });
    expect(check({ signatureHeader: `ts=${NOW_S}` })).toEqual({ ok: false, reason: "malformed_signature" });
    expect(check({ signatureHeader: `ts=abc,v1=${"0".repeat(64)}` })).toEqual({ ok: false, reason: "malformed_signature" });
    expect(check({ dataId: null })).toEqual({ ok: false, reason: "missing_data_id" });
  });
});

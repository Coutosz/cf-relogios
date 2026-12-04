import "server-only";
import { hmacSha256Hex, safeEqual } from "@/server/security/crypto";

/**
 * Mercado Pago webhook signature (header `x-signature: ts=<ts>,v1=<hex>`).
 *
 * The signed manifest is `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` — HMAC-SHA256 with
 * the webhook "assinatura secreta", hex encoded. Per Mercado Pago's docs: `data.id` comes from
 * the query string and is lower-cased when alphanumeric; a value missing from the notification
 * is left out of the manifest. Same algorithm as `WebhookSignatureValidator` in the official
 * Node SDK (mercadopago@3.6, src/utils/webhook).
 */

export type SignatureFailure =
  | "missing_signature"
  | "malformed_signature"
  | "missing_data_id"
  | "mismatch"
  | "stale";

export type SignatureCheck = { ok: true } | { ok: false; reason: SignatureFailure };

/** Max accepted age (or clock skew) of a notification's `ts`. */
export const SIGNATURE_TOLERANCE_SECONDS = 10 * 60;

export function parseSignatureHeader(header: string): { ts?: string; v1?: string } {
  const out: { ts?: string; v1?: string } = {};
  for (const part of header.split(",")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    const key = part.slice(0, i).trim().toLowerCase();
    const value = part.slice(i + 1).trim();
    if (key === "ts") out.ts = value;
    else if (key === "v1") out.v1 = value;
  }
  return out;
}

/** `data.id` as it must appear in the manifest (lower-case when alphanumeric). */
export function normalizeDataId(dataId: string): string {
  return /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
}

export function buildManifest(dataId: string | null, requestId: string | null, ts: string): string {
  let manifest = "";
  if (dataId) manifest += `id:${normalizeDataId(dataId)};`;
  if (requestId) manifest += `request-id:${requestId};`;
  return `${manifest}ts:${ts};`;
}

/** `ts` has been documented both in seconds and in milliseconds; accept either. */
function tsToMs(ts: string): number {
  const n = Number(ts);
  return ts.length >= 13 ? n : n * 1000;
}

export function verifyMercadoPagoSignature(input: {
  signatureHeader: string | null;
  requestId: string | null;
  dataId: string | null;
  secret: string;
  nowMs?: number;
  toleranceSeconds?: number;
}): SignatureCheck {
  const header = input.signatureHeader?.trim();
  if (!header) return { ok: false, reason: "missing_signature" };
  if (header.length > 512) return { ok: false, reason: "malformed_signature" };

  const { ts, v1 } = parseSignatureHeader(header);
  if (!ts || !v1 || !/^\d{9,14}$/.test(ts) || !/^[0-9a-f]{64}$/i.test(v1)) {
    return { ok: false, reason: "malformed_signature" };
  }

  const dataId = input.dataId?.trim() || null;
  if (!dataId || dataId.length > 128) return { ok: false, reason: "missing_data_id" };
  const requestId = input.requestId?.trim() || null;
  if (requestId && requestId.length > 256) return { ok: false, reason: "malformed_signature" };

  const expected = hmacSha256Hex(input.secret, buildManifest(dataId, requestId, ts));
  if (!safeEqual(expected, v1.toLowerCase())) return { ok: false, reason: "mismatch" };

  const now = input.nowMs ?? Date.now();
  const tolerance = (input.toleranceSeconds ?? SIGNATURE_TOLERANCE_SECONDS) * 1000;
  if (Math.abs(now - tsToMs(ts)) > tolerance) return { ok: false, reason: "stale" };

  return { ok: true };
}

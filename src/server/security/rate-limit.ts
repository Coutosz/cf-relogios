import "server-only";
import { headers } from "next/headers";

/**
 * Fixed-window in-memory rate limiter.
 *
 * Good enough for a single Node instance. When the store runs on several
 * instances / serverless functions, swap the `store` for a shared backend
 * (e.g. Redis/Upstash) — the `rateLimit()` contract stays the same.
 */
type Bucket = { count: number; resetAt: number };
const store = new Map<string, Bucket>();
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of store) if (bucket.resetAt <= now) store.delete(key);
}

export type RateLimitResult = { ok: boolean; remaining: number; retryAfterSeconds: number };

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(now);
  const bucket = store.get(key);
  if (!bucket || bucket.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }
  bucket.count += 1;
  const ok = bucket.count <= limit;
  return {
    ok,
    remaining: Math.max(0, limit - bucket.count),
    retryAfterSeconds: ok ? 0 : Math.ceil((bucket.resetAt - now) / 1000),
  };
}

/** Best-effort client IP. Only trust X-Forwarded-For behind a proxy you control (e.g. Vercel). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return h.get("x-real-ip") ?? "local";
}

/** Convenience: limit an action per client IP. */
export async function rateLimitByIp(scope: string, limit: number, windowMs: number) {
  const ip = await clientIp();
  return rateLimit(`${scope}:${ip}`, limit, windowMs);
}

/** Test helper. */
export function __resetRateLimits() {
  store.clear();
}

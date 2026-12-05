import "server-only";
import { isIP } from "node:net";
import { headers } from "next/headers";
import { env } from "@/server/env";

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

/** Upper bound on tracked keys, so a flood of distinct keys cannot exhaust memory. */
const MAX_KEYS = 50_000;

function sweep(now: number, force = false) {
  if (!force && now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of store) if (bucket.resetAt <= now) store.delete(key);
}

export type RateLimitResult = { ok: boolean; remaining: number; retryAfterSeconds: number };

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(now);
  const bucket = store.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (!bucket && store.size >= MAX_KEYS) {
      sweep(now, true);
      // Still full of live buckets: drop the oldest ones (Map keeps insertion order).
      for (const oldest of store.keys()) {
        if (store.size < MAX_KEYS) break;
        store.delete(oldest);
      }
    }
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

/** Forgets every hit counted for `key` (e.g. after a successful sign-in). */
export function resetRateLimit(key: string): void {
  store.delete(key);
}

/** True when `key` already used up `limit` in its current window (does not count a hit). */
export function isRateLimited(key: string, limit: number): boolean {
  const bucket = store.get(key);
  return bucket !== undefined && bucket.resetAt > Date.now() && bucket.count >= limit;
}

/**
 * Picks the client address from X-Forwarded-For.
 *
 * Each proxy APPENDS the address it received the connection from, so only the entries added
 * by proxies you control are trustworthy; anything to their left was sent by the client and
 * can be forged (Next.js itself keeps a client-sent X-Forwarded-For as is). With `hops`
 * trusted proxies, the client is the entry `hops` positions from the right.
 */
export function pickForwardedIp(forwardedFor: string | null, realIp: string | null, hops: number): string | null {
  const list = (forwardedFor ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.length > 0) return list[Math.max(0, list.length - Math.max(1, hops))]!;
  return realIp?.trim() || null;
}

/**
 * Rate-limit bucket for an address: IPv4 as is; IPv6 by /64 prefix (one subscriber usually
 * controls a whole /64, so per-address buckets would be trivial to rotate). Anything that is
 * not an IP address falls into a single "unknown" bucket.
 */
export function ipBucket(raw: string | null): string {
  if (!raw) return "unknown";
  let ip = raw.trim();
  if (ip.length > 64) return "unknown";
  // "[2001:db8::1]:443" / "203.0.113.7:51234" (some proxies keep the port)
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(ip);
  if (bracketed) ip = bracketed[1]!;
  else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(ip)) ip = ip.slice(0, ip.lastIndexOf(":"));
  ip = ip.replace(/%.*$/, ""); // IPv6 zone id

  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (mapped) ip = mapped[1]!;

  const version = isIP(ip);
  if (version === 4) return ip;
  if (version === 6) {
    const groups = expandIpv6(ip);
    return groups ? `${groups.slice(0, 4).join(":")}::/64` : "unknown";
  }
  return "unknown";
}

/** "2001:db8::1" → ["2001","db8","0","0","0","0","0","1"] (input already validated by isIP). */
function expandIpv6(ip: string): string[] | null {
  let s = ip.toLowerCase();
  const lastColon = s.lastIndexOf(":");
  const tail = s.slice(lastColon + 1);
  if (tail.includes(".")) {
    const o = tail.split(".").map(Number);
    if (o.length !== 4 || o.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    s = `${s.slice(0, lastColon + 1)}${((o[0]! << 8) | o[1]!).toString(16)}:${((o[2]! << 8) | o[3]!).toString(16)}`;
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const fill = halves.length === 2 ? 8 - head.length - rest.length : 0;
  if (fill < 0) return null;
  const groups = [...head, ...Array<string>(fill).fill("0"), ...rest];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => Number.parseInt(g, 16).toString(16));
}

/**
 * Client address bucket for rate limiting, from the headers set by the trusted proxies
 * (see `TRUSTED_PROXY_HOPS` in `src/server/env.ts` and docs/seguranca/README.md).
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return ipBucket(pickForwardedIp(h.get("x-forwarded-for"), h.get("x-real-ip"), env().TRUSTED_PROXY_HOPS));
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

/** Test helper. */
export function __rateLimitKeyCount() {
  return store.size;
}

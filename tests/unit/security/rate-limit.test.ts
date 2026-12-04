import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockRequest } from "../../helpers/next-headers";
import { setEnv } from "../../helpers/fixtures";
import { GET as unsubscribeGet } from "@/app/api/newsletter/unsubscribe/route";
import {
  __rateLimitKeyCount,
  __resetRateLimits,
  clientIp,
  ipBucket,
  pickForwardedIp,
  rateLimit,
  rateLimitByIp,
} from "@/server/security/rate-limit";

vi.mock("next/headers", () => import("../../helpers/next-headers"));

beforeEach(() => {
  __resetRateLimits();
  mockRequest.reset();
});
afterEach(() => setEnv({ TRUSTED_PROXY_HOPS: undefined }));

describe("client address behind proxies", () => {
  it("ignores the client-controlled left part of X-Forwarded-For", () => {
    // Client sent "X-Forwarded-For: 1.1.1.1"; the trusted proxy appended the real address.
    expect(pickForwardedIp("1.1.1.1, 203.0.113.10", null, 1)).toBe("203.0.113.10");
    expect(pickForwardedIp("203.0.113.10", null, 1)).toBe("203.0.113.10");
  });

  it("honours the number of trusted proxies", () => {
    // spoofed, real client (appended by the CDN), CDN edge (appended by the platform)
    expect(pickForwardedIp("1.1.1.1, 203.0.113.10, 198.51.100.1", null, 2)).toBe("203.0.113.10");
    // Fewer entries than hops (request skipped the CDN): the leftmost is the best we have.
    expect(pickForwardedIp("203.0.113.10", null, 2)).toBe("203.0.113.10");
  });

  it("falls back to X-Real-IP, then to nothing", () => {
    expect(pickForwardedIp(null, "203.0.113.20", 1)).toBe("203.0.113.20");
    expect(pickForwardedIp(" , ", null, 1)).toBeNull();
    expect(pickForwardedIp(null, null, 1)).toBeNull();
  });

  it("buckets IPv4 as is and IPv6 by /64", () => {
    expect(ipBucket("203.0.113.7")).toBe("203.0.113.7");
    expect(ipBucket("203.0.113.7:51234")).toBe("203.0.113.7");
    expect(ipBucket("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(ipBucket("2001:db8:1:2::1")).toBe("2001:db8:1:2::/64");
    expect(ipBucket("2001:0db8:0001:0002:ffff:ffff:ffff:ffff")).toBe("2001:db8:1:2::/64");
    expect(ipBucket("[2001:db8:1:2::abcd]:443")).toBe("2001:db8:1:2::/64");
    expect(ipBucket("2001:db8:1:3::1")).toBe("2001:db8:1:3::/64");
    expect(ipBucket("::1")).toBe("0:0:0:0::/64");
    expect(ipBucket("64:ff9b::192.0.2.33")).toBe("64:ff9b:0:0::/64");
  });

  it("puts anything that is not an IP address in one bucket", () => {
    expect(ipBucket("not-an-ip")).toBe("unknown");
    expect(ipBucket("")).toBe("unknown");
    expect(ipBucket(null)).toBe("unknown");
    expect(ipBucket(`1.2.3.4${"x".repeat(100)}`)).toBe("unknown");
  });

  it("reads TRUSTED_PROXY_HOPS from the environment", async () => {
    mockRequest.headers = new Headers({ "x-forwarded-for": "9.9.9.9, 203.0.113.10, 198.51.100.1" });
    expect(await clientIp()).toBe("198.51.100.1");
    setEnv({ TRUSTED_PROXY_HOPS: "2" });
    expect(await clientIp()).toBe("203.0.113.10");
  });
});

describe("rate limiting", () => {
  it("cannot be bypassed by rotating a forged X-Forwarded-For (regression)", async () => {
    let blocked = 0;
    for (let i = 0; i < 40; i++) {
      // Same real client (appended by the proxy), different forged value each time.
      mockRequest.headers = new Headers({ "x-forwarded-for": `10.9.${i}.1, 203.0.113.10` });
      const res = await unsubscribeGet(new Request("http://loja.test/api/newsletter/unsubscribe"));
      if (res.status === 429) blocked++;
    }
    expect(blocked).toBe(10); // limit is 30 per minute
  });

  it("cannot be bypassed by rotating addresses inside one IPv6 /64", async () => {
    const results = [];
    for (let i = 0; i < 6; i++) {
      mockRequest.headers = new Headers({ "x-forwarded-for": `2001:db8:aa:bb::${(i + 1).toString(16)}` });
      results.push((await rateLimitByIp("test", 5, 60_000)).ok);
    }
    expect(results).toEqual([true, true, true, true, true, false]);
  });

  it("keeps the number of tracked keys bounded", () => {
    for (let i = 0; i < 50_010; i++) rateLimit(`flood:${i}`, 1, 60_000);
    expect(__rateLimitKeyCount()).toBeLessThanOrEqual(50_000);
    // The newest key is still tracked.
    expect(rateLimit("flood:50009", 1, 60_000).ok).toBe(false);
  });
});

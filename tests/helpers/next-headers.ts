/**
 * Test double for `next/headers` (request headers and the cookie jar only exist inside a
 * Next.js request). Use it from a test file with:
 *
 *   vi.mock("next/headers", () => import("../helpers/next-headers"));
 *   import { mockRequest } from "../helpers/next-headers";
 */
type CookieValue = { name: string; value: string };

export const mockRequest = {
  headers: new Headers({ "x-forwarded-for": "203.0.113.10" }),
  cookies: new Map<string, string>(),
  /** Restores a clean request coming from `ip`. */
  reset(ip = "203.0.113.10") {
    this.headers = new Headers({ "x-forwarded-for": ip });
    this.cookies.clear();
  },
};

export async function headers() {
  return mockRequest.headers;
}

export async function cookies() {
  return {
    get(name: string): CookieValue | undefined {
      const value = mockRequest.cookies.get(name);
      return value === undefined ? undefined : { name, value };
    },
    getAll(): CookieValue[] {
      return [...mockRequest.cookies].map(([name, value]) => ({ name, value }));
    },
    has(name: string) {
      return mockRequest.cookies.has(name);
    },
    set(name: string, value: string) {
      mockRequest.cookies.set(name, value);
    },
    delete(name: string) {
      mockRequest.cookies.delete(name);
    },
  };
}

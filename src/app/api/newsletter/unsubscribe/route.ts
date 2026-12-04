import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { newsletterSubscribers } from "@/server/db/schema";
import { rateLimitByIp } from "@/server/security/rate-limit";

/**
 * Newsletter unsubscribe (SEC-11).
 *  - GET never changes anything: link scanners and mail filters open links automatically, so the
 *    link only leads to /newsletter/cancelar, a page with a "Cancelar inscrição" button.
 *  - POST cancels: the button on that page (token in the form body) or a mail client's one-click
 *    unsubscribe (RFC 8058: POST to the List-Unsubscribe URL, token in the query string).
 * Answers are always the same, so they never reveal whether a token or e-mail exists.
 */
const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;
const PAGE = "/newsletter/cancelar";

/** Relative Location: correct behind proxies whatever host the request URL carries. */
function seeOther(location: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

const tooMany = () => new Response("Muitas requisições.", { status: 429, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request): Promise<Response> {
  const limit = await rateLimitByIp("unsubscribe", 30, 60_000);
  if (!limit.ok) return tooMany();
  const token = new URL(request.url).searchParams.get("token") ?? "";
  return seeOther(TOKEN_RE.test(token) ? `${PAGE}?token=${encodeURIComponent(token)}` : PAGE);
}

export async function POST(request: Request): Promise<Response> {
  const limit = await rateLimitByIp("unsubscribe", 30, 60_000);
  if (!limit.ok) return tooMany();

  let token = new URL(request.url).searchParams.get("token") ?? "";
  if (!token) {
    const type = request.headers.get("content-type") ?? "";
    if (type.startsWith("application/x-www-form-urlencoded") || type.startsWith("multipart/form-data")) {
      // Small bodies only (the form carries just the token); unknown length is not read.
      const length = Number(request.headers.get("content-length") ?? Number.NaN);
      if (Number.isFinite(length) && length <= 4096) {
        const body = await request.formData().catch(() => null);
        const value = body?.get("token");
        token = typeof value === "string" ? value : "";
      }
    }
  }

  if (TOKEN_RE.test(token)) {
    const db = await getDb();
    await db
      .update(newsletterSubscribers)
      .set({ unsubscribedAt: new Date() })
      .where(and(eq(newsletterSubscribers.unsubscribeToken, token), isNull(newsletterSubscribers.unsubscribedAt)));
  }
  return seeOther(`${PAGE}?concluido=1`);
}

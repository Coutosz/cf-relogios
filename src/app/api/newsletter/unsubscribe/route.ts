import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { newsletterSubscribers } from "@/server/db/schema";
import { rateLimitByIp } from "@/server/security/rate-limit";

/**
 * One-click newsletter unsubscribe: GET (link in e-mails) or POST (RFC 8058 List-Unsubscribe-Post).
 * Always answers the same way, so it never reveals whether a token or e-mail exists.
 */
async function unsubscribe(request: Request): Promise<Response> {
  const limit = await rateLimitByIp("unsubscribe", 30, 60_000);
  if (!limit.ok) return new Response("Muitas requisições.", { status: 429 });

  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (/^[A-Za-z0-9_-]{16,64}$/.test(token)) {
    const db = await getDb();
    await db
      .update(newsletterSubscribers)
      .set({ unsubscribedAt: new Date() })
      .where(and(eq(newsletterSubscribers.unsubscribeToken, token), isNull(newsletterSubscribers.unsubscribedAt)));
  }
  return page();
}

function page() {
  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Inscrição cancelada · CF Relógios</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0b;color:#f3f0e9;font:16px/1.6 system-ui,sans-serif}
main{max-width:32rem;padding:2rem;text-align:center}h1{font:400 1.75rem Georgia,serif;margin:0 0 1rem}p{color:#a3a3a3}a{color:#c6a76a}</style></head>
<body><main><h1>Inscrição cancelada</h1>
<p>Se este link corresponde a uma inscrição ativa, ela foi cancelada e você não receberá mais nossos e-mails de novidades.</p>
<p><a href="/">Voltar para a loja</a></p></main></body></html>`;
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "X-Robots-Tag": "noindex",
    },
  });
}

export const GET = unsubscribe;
export const POST = unsubscribe;

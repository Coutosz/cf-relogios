import { addProductImage } from "@/server/admin/product-images";
import { type AdminUser, requireAdmin } from "@/server/auth/session";
import { env } from "@/server/env";
import { MAX_UPLOAD_BYTES } from "@/server/media/storage";

/**
 * Product photo upload (SEC-14). A route handler instead of a server action so the large body
 * limit applies only here (server actions keep Next's 1 MB default). In order:
 *  1. CSRF: the Origin header must be the store's own origin (SITE_URL). Browsers always send it
 *     on POST; the admin cookie is also SameSite=Strict.
 *  2. requireAdmin(): anonymous requests are sent to the login page (303, never re-POSTed).
 *  3. Body: multipart only, at most 5 MB of image plus a small margin for the alt text and the
 *     multipart framing. The declared length is checked first and the stream is counted while
 *     it is read, so a missing or false Content-Length cannot push past the limit.
 * The plain HTML form on /admin/produtos/[id] posts here and gets a 303 back to the product page
 * with `?imagem=<code>`, so it works without JavaScript.
 */
const MAX_BODY_BYTES = MAX_UPLOAD_BYTES + 64 * 1024;
const ID_RE = /^[1-9]\d{0,9}$/;

function text(status: number, message: string) {
  return new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

function seeOther(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store" } });
}

/** requireAdmin() redirects by throwing; answer that with a 303 so the browser follows with GET. */
async function adminOrNull(): Promise<AdminUser | null> {
  try {
    return await requireAdmin();
  } catch (error) {
    const digest = (error as { digest?: unknown } | null)?.digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) return null;
    throw error;
  }
}

/** Reads the body, giving up (null) as soon as it passes `max` bytes. */
async function readCapped(request: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (request.headers.get("origin") !== new URL(env().SITE_URL).origin) return text(403, "Origem não permitida.");

  const admin = await adminOrNull();
  if (!admin) return seeOther("/admin/login");

  const { id } = await params;
  if (!ID_RE.test(id) || Number(id) > 2_147_483_647) return text(404, "Produto não encontrado.");
  const productId = Number(id);
  const back = (code: string) => seeOther(`/admin/produtos/${productId}?imagem=${code}#imagens`);
  // A browser form gets the product page with the message; other clients get a plain 413.
  const tooLarge = () => (request.headers.get("sec-fetch-mode") === "navigate" ? back("grande") : text(413, "A imagem deve ter no máximo 5 MB."));

  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) return text(415, "Envie o formulário como multipart/form-data.");
  const declared = request.headers.get("content-length");
  if (declared !== null && !(Number(declared) <= MAX_BODY_BYTES)) return tooLarge();
  const body = await readCapped(request, MAX_BODY_BYTES);
  if (!body) return tooLarge();

  const form = await new Response(body, { headers: { "Content-Type": type } }).formData().catch(() => null);
  if (!form) return text(400, "Formulário inválido.");

  const result = await addProductImage(admin, productId, form.get("alt"), form.get("file"));
  if (result === "produto") return text(404, "Produto não encontrado.");
  return back(result);
}

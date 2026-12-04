import { readFile } from "node:fs/promises";
import { resolveMediaPath } from "@/server/media/storage";

/**
 * Serves images uploaded through the admin panel (UPLOAD_DIR, outside /public).
 * File names are random and never reused, so responses are immutable.
 */
export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const file = resolveMediaPath(path);
  if (!file) return notFound();
  try {
    const data = await readFile(file);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(data.length),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch {
    return notFound();
  }
}

function notFound() {
  return new Response("Não encontrado", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" },
  });
}

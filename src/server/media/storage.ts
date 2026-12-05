import "server-only";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env } from "@/server/env";
import { randomToken } from "@/server/security/crypto";

/**
 * Uploaded product photos.
 *  - Validated by DECODING the bytes with sharp (extension and MIME type are ignored).
 *  - Only JPEG, PNG and WebP are accepted; max 5 MB and 50 megapixels.
 *  - Re-encoded to WebP (max 2000 px, auto-rotated) — re-encoding drops EXIF/GPS/XMP
 *    metadata and anything that is not pixels.
 *  - Saved under UPLOAD_DIR/products with a random name, served by /media/[...path].
 */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_PIXELS = 50_000_000;
const MAX_EDGE = 2000;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);
/** Folders under UPLOAD_DIR that may be served. */
const MEDIA_FOLDERS = new Set(["products"]);
const FILE_RE = /^[A-Za-z0-9_-]{16,64}\.webp$/;

/** Upload problems the admin can fix; the code travels in the redirect after an upload. */
export const UPLOAD_ERRORS = {
  arquivo: "Selecione uma imagem.",
  grande: "A imagem deve ter no máximo 5 MB.",
  invalida: "Arquivo não reconhecido como imagem válida (use JPEG, PNG ou WebP).",
  formato: "Formato não permitido. Use JPEG, PNG ou WebP.",
  processamento: "Não foi possível processar a imagem (arquivo corrompido ou grande demais).",
} as const;
export type UploadErrorCode = keyof typeof UPLOAD_ERRORS;

export class UploadError extends Error {
  name = "UploadError";
  readonly code: UploadErrorCode;
  constructor(code: UploadErrorCode) {
    super(UPLOAD_ERRORS[code]);
    this.code = code;
  }
}

export type ProcessedImage = { data: Buffer; width: number; height: number };

export async function processProductImage(input: Buffer): Promise<ProcessedImage> {
  if (input.length === 0) throw new UploadError("arquivo");
  if (input.length > MAX_UPLOAD_BYTES) throw new UploadError("grande");

  let format: string | undefined;
  try {
    const meta = await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata();
    format = meta.format;
    if (!meta.width || !meta.height) throw new Error("no size");
  } catch {
    throw new UploadError("invalida");
  }
  if (!format || !ALLOWED_FORMATS.has(format)) {
    throw new UploadError("formato");
  }

  try {
    const { data, info } = await sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "error" })
      .rotate() // apply EXIF orientation before the metadata is dropped
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    throw new UploadError("processamento");
  }
}

function uploadRoot(): string {
  return path.resolve(env().UPLOAD_DIR);
}

/** Saves a processed image; returns the public URL (/media/products/<random>.webp). */
export async function saveProductImage(image: ProcessedImage): Promise<string> {
  const dir = path.join(uploadRoot(), "products");
  await mkdir(dir, { recursive: true });
  const name = `${randomToken(18)}.webp`;
  await writeFile(path.join(dir, name), image.data, { flag: "wx" });
  return `/media/products/${name}`;
}

/**
 * Maps URL path segments to a file inside UPLOAD_DIR, or null. Strict allow-list:
 * exactly `<folder>/<random>.webp`, no dots, slashes or encoded tricks in any segment.
 */
export function resolveMediaPath(segments: string[]): string | null {
  if (!Array.isArray(segments) || segments.length !== 2) return null;
  const [folder, file] = segments as [string, string];
  if (!MEDIA_FOLDERS.has(folder) || !FILE_RE.test(file)) return null;
  const root = uploadRoot();
  const full = path.resolve(root, folder, file);
  if (!full.startsWith(root + path.sep)) return null;
  return full;
}

/** Deletes the file behind a /media/... URL (ignores other URLs and missing files). */
export async function deleteMediaFile(url: string): Promise<void> {
  if (!url.startsWith("/media/")) return;
  const file = resolveMediaPath(url.slice("/media/".length).split("/"));
  if (file) await rm(file, { force: true });
}

import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { formData, signInAs } from "../../helpers/admin";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { seedStore, setEnv } from "../../helpers/fixtures";
import { mockRequest } from "../../helpers/next-headers";
import { POST as uploadPOST } from "@/app/api/admin/products/[id]/images/route";
import { GET as mediaGET } from "@/app/media/[...path]/route";
import { initialFormState } from "@/components/admin/form-state";
import { updateProductImage } from "@/server/admin/product-actions";
import { imageUploadNotice } from "@/server/admin/product-images";
import { getDb } from "@/server/db/client";
import { adminAuditLog, productImages, products } from "@/server/db/schema";
import { MAX_UPLOAD_BYTES, processProductImage, resolveMediaPath, UploadError } from "@/server/media/storage";
import { __resetRateLimits } from "@/server/security/rate-limit";

vi.mock("next/headers", () => import("../../helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

let uploadDir: string;

const ORIGIN = "https://loja.example";

beforeAll(async () => {
  uploadDir = await mkdtemp(path.join(os.tmpdir(), "cf-uploads-"));
  setEnv({ UPLOAD_DIR: uploadDir, SITE_URL: ORIGIN });
  await setupTestDb();
});
afterAll(async () => {
  await rm(uploadDir, { recursive: true, force: true });
});
beforeEach(async () => {
  await resetTestDb();
  __resetRateLimits();
  mockRequest.reset();
  setEnv({ UPLOAD_DIR: uploadDir, SITE_URL: ORIGIN });
});

/** POST /api/admin/products/[id]/images as the admin's browser would send it. */
function upload(productId: number | string, fields: Record<string, string | File>, headers: Record<string, string> = { origin: ORIGIN }) {
  const request = new Request(`${ORIGIN}/api/admin/products/${productId}/images`, { method: "POST", body: formData(fields), headers });
  return uploadPOST(request, { params: Promise.resolve({ id: String(productId) }) });
}

const location = (res: Response) => res.headers.get("location");

const solid = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: { r: 180, g: 140, b: 60 } } });

describe("processProductImage", () => {
  it("re-encodes JPEG to WebP and drops EXIF/GPS metadata", async () => {
    const jpeg = await solid(64, 48)
      .withExif({ IFD0: { Copyright: "Fotógrafo", Artist: "Alguém" } })
      .jpeg()
      .toBuffer();
    expect((await sharp(jpeg).metadata()).exif).toBeDefined();
    const out = await processProductImage(jpeg);
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
    expect({ width: out.width, height: out.height }).toEqual({ width: 64, height: 48 });
  });

  it("downsizes large images to 2000 px on the longest edge", async () => {
    const png = await solid(3000, 1500).png().toBuffer();
    const out = await processProductImage(png);
    expect({ width: out.width, height: out.height }).toEqual({ width: 2000, height: 1000 });
  });

  it("rejects non-images, disallowed formats and oversized files", async () => {
    await expect(processProductImage(Buffer.from("<?php echo 1; ?>"))).rejects.toThrow(UploadError);
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>');
    await expect(processProductImage(svg)).rejects.toThrow(/Formato não permitido/);
    const gif = await solid(10, 10).gif().toBuffer();
    await expect(processProductImage(gif)).rejects.toThrow(/Formato não permitido/);
    await expect(processProductImage(Buffer.alloc(MAX_UPLOAD_BYTES + 1))).rejects.toThrow(/5 MB/);
    await expect(processProductImage(Buffer.alloc(0))).rejects.toThrow(UploadError);
  });

  it("rejects a JPEG header followed by garbage", async () => {
    const jpeg = await solid(64, 64).jpeg().toBuffer();
    await expect(processProductImage(Buffer.concat([jpeg.subarray(0, 40), Buffer.alloc(200, 7)]))).rejects.toThrow(UploadError);
  });
});

describe("resolveMediaPath", () => {
  const good = "AbCdEfGhIjKlMnOpQrStUvWx.webp";

  it("accepts only products/<random>.webp inside UPLOAD_DIR", () => {
    expect(resolveMediaPath(["products", good])).toBe(path.join(path.resolve(uploadDir), "products", good));
  });

  it.each([
    [["..", "etc", "passwd"]],
    [["products", "..", good]],
    [["products", `../${good}`]],
    [["products", "..%2F..%2Fsecret.webp"]],
    [["products", "AbCdEfGhIjKlMnOp.png"]],
    [["products", "curto.webp"]],
    [["products", `${good}\0.txt`]],
    [["outra", good]],
    [[good]],
    [["products", "sub", good]],
  ])("rejects %j", (segments) => {
    expect(resolveMediaPath(segments)).toBeNull();
  });
});

describe("image upload and /media route", () => {
  it("uploads, serves with safe headers, clears the illustrative flag and deletes the file", async () => {
    const { product } = await seedStore();
    const db = await getDb();
    await db.update(products).set({ illustrativeImages: true }).where(eq(products.id, product.id));
    await signInAs("owner");

    const jpeg = await solid(800, 1000).jpeg().toBuffer();
    const file = new File([new Uint8Array(jpeg)], "../../foto.php.jpg", { type: "application/x-php" });
    const res = await upload(product.id, { alt: "Relógio de frente", file });
    expect(res.status).toBe(303);
    expect(location(res)).toBe(`/admin/produtos/${product.id}?imagem=enviada#imagens`);
    expect(await db.select().from(adminAuditLog).where(eq(adminAuditLog.action, "image.upload"))).toHaveLength(1);

    const [image] = await db.select().from(productImages).where(eq(productImages.productId, product.id));
    expect(image).toMatchObject({ alt: "Relógio de frente", width: 800, height: 1000, position: 0 });
    expect(image!.url).toMatch(/^\/media\/products\/[A-Za-z0-9_-]{24}\.webp$/);
    const [p] = await db.select().from(products).where(eq(products.id, product.id));
    expect(p!.illustrativeImages).toBe(false);

    const segments = image!.url.slice("/media/".length).split("/");
    const served = await mediaGET(new Request(`http://localhost${image!.url}`), { params: Promise.resolve({ path: segments }) });
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/webp");
    expect(served.headers.get("x-content-type-options")).toBe("nosniff");
    expect(served.headers.get("cache-control")).toContain("immutable");
    expect((await sharp(Buffer.from(await served.arrayBuffer())).metadata()).format).toBe("webp");

    const del = await updateProductImage(image!.id, initialFormState, formData({ intent: "delete" }));
    expect(del.status).toBe("success");
    expect(await readdir(path.join(uploadDir, "products"))).toHaveLength(0);
    const gone = await mediaGET(new Request(`http://localhost${image!.url}`), { params: Promise.resolve({ path: segments }) });
    expect(gone.status).toBe(404);
  });

  it("refuses a non-image upload without writing anything", async () => {
    const { product } = await seedStore();
    await signInAs("staff");
    const file = new File(["<script>alert(1)</script>"], "foto.jpg", { type: "image/jpeg" });
    const res = await upload(product.id, { alt: "Foto", file });
    expect(location(res)).toBe(`/admin/produtos/${product.id}?imagem=invalida#imagens`);
    expect(await (await getDb()).select().from(productImages)).toHaveLength(0);
  });

  it("returns 404 for traversal attempts", async () => {
    const res = await mediaGET(new Request("http://localhost/media/x"), { params: Promise.resolve({ path: ["..", "..", "package.json"] }) });
    expect(res.status).toBe(404);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("SEC-14: upload route POST /api/admin/products/[id]/images", () => {
  const jpeg = () => solid(40, 50).jpeg().toBuffer();
  const photo = async () => new File([new Uint8Array(await jpeg())], "foto.jpg", { type: "image/jpeg" });

  it("sends anonymous requests to the login page (303, so the browser does not re-POST)", async () => {
    const { product } = await seedStore();
    const res = await upload(product.id, { alt: "Foto de frente", file: await photo() });
    expect(res.status).toBe(303);
    expect(location(res)).toBe("/admin/login");
    expect(await (await getDb()).select().from(productImages)).toHaveLength(0);
  });

  it("refuses requests from another origin or without Origin (CSRF), even with a valid session", async () => {
    const { product } = await seedStore();
    await signInAs("owner");
    const attempts: Record<string, string>[] = [{ origin: "https://atacante.example" }, { origin: "null" }, { origin: "http://loja.example" }, {}];
    for (const headers of attempts) {
      const res = await upload(product.id, { alt: "Foto de frente", file: await photo() }, headers);
      expect(res.status, JSON.stringify(headers)).toBe(403);
    }
    expect(await (await getDb()).select().from(productImages)).toHaveLength(0);
  });

  it("enforces its own 5 MB body limit (declared length and counted stream)", async () => {
    const { product } = await seedStore();
    await signInAs("owner");
    const big = new File([new Uint8Array(MAX_UPLOAD_BYTES + 128 * 1024)], "grande.jpg", { type: "image/jpeg" });

    // Declared too large: refused before reading.
    const declared = await upload(product.id, { alt: "Foto", file: await photo() }, { origin: ORIGIN, "content-length": String(50 * 1024 * 1024) });
    expect(declared.status).toBe(413);
    // No Content-Length (streamed) or a false small one: the reader stops at the limit.
    expect((await upload(product.id, { alt: "Foto", file: big })).status).toBe(413);
    expect((await upload(product.id, { alt: "Foto", file: big }, { origin: ORIGIN, "content-length": "1000" })).status).toBe(413);
    // A browser form navigation gets the product page with the message instead.
    const nav = await upload(product.id, { alt: "Foto", file: big }, { origin: ORIGIN, "sec-fetch-mode": "navigate" });
    expect(nav.status).toBe(303);
    expect(location(nav)).toBe(`/admin/produtos/${product.id}?imagem=grande#imagens`);
    // Just over 5 MB of file fits the multipart margin but is still refused by the image check.
    const justOver = new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], "quase.jpg", { type: "image/jpeg" });
    expect(location(await upload(product.id, { alt: "Foto", file: justOver }))).toBe(`/admin/produtos/${product.id}?imagem=grande#imagens`);
    expect(await (await getDb()).select().from(productImages)).toHaveLength(0);
  });

  it("validates the form and the product", async () => {
    const { product } = await seedStore();
    await signInAs("staff");
    expect(location(await upload(product.id, { alt: "x", file: await photo() }))).toBe(`/admin/produtos/${product.id}?imagem=alt#imagens`);
    expect(location(await upload(product.id, { alt: "Foto de frente" }))).toBe(`/admin/produtos/${product.id}?imagem=arquivo#imagens`);
    expect((await upload(999_999, { alt: "Foto de frente", file: await photo() })).status).toBe(404);
    expect((await upload("1;drop", { alt: "Foto de frente", file: await photo() })).status).toBe(404);

    const json = new Request(`${ORIGIN}/api/admin/products/${product.id}/images`, {
      method: "POST",
      body: JSON.stringify({ alt: "Foto" }),
      headers: { origin: ORIGIN, "content-type": "application/json" },
    });
    expect((await uploadPOST(json, { params: Promise.resolve({ id: String(product.id) }) })).status).toBe(415);
    expect(await (await getDb()).select().from(productImages)).toHaveLength(0);
  });

  it("maps result codes to the notices on the product page", () => {
    expect(imageUploadNotice("enviada")).toEqual({ ok: true, message: expect.stringMatching(/WebP/) });
    expect(imageUploadNotice("grande")).toEqual({ ok: false, message: expect.stringMatching(/5 MB/) });
    expect(imageUploadNotice("formato")?.ok).toBe(false);
    for (const code of [undefined, "", "toString", "constructor", "<script>", ["enviada"]]) expect(imageUploadNotice(code)).toBeNull();
  });
});

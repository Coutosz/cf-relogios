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
import { GET as mediaGET } from "@/app/media/[...path]/route";
import { initialFormState } from "@/components/admin/form-state";
import { updateProductImage, uploadProductImage } from "@/server/admin/product-actions";
import { getDb } from "@/server/db/client";
import { productImages, products } from "@/server/db/schema";
import { MAX_UPLOAD_BYTES, processProductImage, resolveMediaPath, UploadError } from "@/server/media/storage";
import { __resetRateLimits } from "@/server/security/rate-limit";

vi.mock("next/headers", () => import("../../helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

let uploadDir: string;

beforeAll(async () => {
  uploadDir = await mkdtemp(path.join(os.tmpdir(), "cf-uploads-"));
  setEnv({ UPLOAD_DIR: uploadDir });
  await setupTestDb();
});
afterAll(async () => {
  await rm(uploadDir, { recursive: true, force: true });
});
beforeEach(async () => {
  await resetTestDb();
  __resetRateLimits();
  mockRequest.reset();
  setEnv({ UPLOAD_DIR: uploadDir });
});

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
    const res = await uploadProductImage(product.id, initialFormState, formData({ alt: "Relógio de frente", file }));
    expect(res.status).toBe("success");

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
    const res = await uploadProductImage(product.id, initialFormState, formData({ alt: "Foto", file }));
    expect(res).toMatchObject({ status: "error", fieldErrors: { file: expect.any(String) } });
    expect(await (await getDb()).select().from(productImages)).toHaveLength(0);
  });

  it("returns 404 for traversal attempts", async () => {
    const res = await mediaGET(new Request("http://localhost/media/x"), { params: Promise.resolve({ path: ["..", "..", "package.json"] }) });
    expect(res.status).toBe(404);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

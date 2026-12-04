#!/usr/bin/env node
/**
 * CF Relógios — renders the illustrative product photos and converts them to WebP.
 *
 *   node tools/render/render.mjs                      # all products + home hero (final quality)
 *   node tools/render/render.mjs --only ebano,linha   # some products
 *   node tools/render/render.mjs --hero               # only the home hero
 *   node tools/render/render.mjs --draft              # quick look-dev pass (25% size, few samples)
 *   node tools/render/render.mjs --convert-only       # re-encode existing PNGs (no Blender)
 *
 * Env: BLENDER (default D:\Blender\blender.exe), RENDER_TMP (default <os tmp>/cf-render).
 * Output: public/products/<slug>/{1,2,3}.webp (1600×2000) and public/brand/hero-{desktop,mobile}.webp
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const BLENDER = process.env.BLENDER || "D:\\Blender\\blender.exe";
const TMP = process.env.RENDER_TMP || join(tmpdir(), "cf-render");
const SLUGS = ["ebano", "marfim", "atlantico", "basalto", "linha", "grafite", "ambar", "meia-noite"];
const SHOTS = [
  ["front", "1.webp"],
  ["three_quarter", "2.webp"],
  ["detail", "3.webp"],
];
const MAX_BYTES = 250 * 1024;

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const draft = flag("draft");
const convertOnly = flag("convert-only");
const heroOnly = flag("hero");
const only = value("only")?.split(",").map((s) => s.trim()).filter(Boolean);
const scale = draft ? 0.25 : Number(value("scale") ?? 1);
const samples = draft ? 32 : Number(value("samples") ?? 160);

function blender(extra) {
  const res = spawnSync(
    BLENDER,
    ["-b", "--factory-startup", "-P", join(ROOT, "tools/render/studio.py"), "--", ...extra, "--scale", String(scale), "--samples", String(samples)],
    { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const log = `${res.stdout ?? ""}${res.stderr ?? ""}`;
  if (res.status !== 0 || /Traceback/.test(log)) {
    console.error(log.split("\n").filter((l) => !l.startsWith("Fra:")).slice(-40).join("\n"));
    throw new Error(`Blender falhou (${extra.join(" ")})`);
  }
}

/** Encodes to WebP, lowering quality until the file fits the budget. */
async function toWebp(png, out, width, height) {
  mkdirSync(dirname(out), { recursive: true });
  for (const quality of [82, 78, 74, 70, 66, 62]) {
    await sharp(png)
      .resize(width, height, { fit: "cover" })
      .webp({ quality, effort: 6, smartSubsample: true })
      .toFile(out);
    const size = statSync(out).size;
    if (size <= MAX_BYTES || quality === 62) {
      console.log(`  ${out.replace(ROOT, ".")}  q${quality}  ${(size / 1024).toFixed(0)} KB`);
      return;
    }
  }
}

async function product(slug) {
  const dir = join(TMP, slug);
  console.log(`• ${slug}`);
  if (!convertOnly) blender(["--slug", slug, "--out", dir]);
  for (const [shot, file] of SHOTS) {
    const png = join(dir, `${shot}.png`);
    if (!existsSync(png)) throw new Error(`Render ausente: ${png}`);
    await toWebp(png, join(ROOT, "public/products", slug, file), 1600, 2000);
  }
}

async function hero() {
  const dir = join(TMP, "brand");
  console.log("• hero");
  if (!convertOnly) blender(["--hero", "--out", dir]);
  await toWebp(join(dir, "hero_desktop.png"), join(ROOT, "public/brand/hero-desktop.webp"), 2400, 1200);
  await toWebp(join(dir, "hero_mobile.png"), join(ROOT, "public/brand/hero-mobile.webp"), 1080, 1440);
}

const started = Date.now();
if (!heroOnly) for (const slug of only ?? SLUGS) await product(slug);
if (heroOnly || !only) await hero();
console.log(`✓ concluído em ${Math.round((Date.now() - started) / 1000)} s`);

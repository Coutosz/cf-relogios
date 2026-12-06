#!/usr/bin/env node
/**
 * CF Relógios — renders the illustrative product photos and converts them to WebP.
 *
 *   node tools/render/render.mjs                      # all products + home hero (final quality)
 *   node tools/render/render.mjs --only ebano,linha   # some products
 *   node tools/render/render.mjs --hero               # only the home hero
 *   node tools/render/render.mjs --draft              # quick look-dev pass (25% size, few samples)
 *   node tools/render/render.mjs --convert-only       # re-encode existing PNGs (no Blender)
 *   node tools/render/render.mjs --turntable          # 360° sequences (36 frames) for all products
 *   node tools/render/render.mjs --turntable --only ambar --frames 24
 *   node tools/render/render.mjs --turntable --resume  # keep frames already rendered in RENDER_TMP
 *
 * Env: BLENDER (default D:\Blender\blender.exe), RENDER_TMP (default <os tmp>/cf-render).
 * Output: public/products/<slug>/{1,2,3}.webp (1600×2000) and public/brand/hero-{desktop,mobile}.webp
 *         public/products/<slug>/360/NN.webp (960×1200) + src/components/store/turntables.generated.ts
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, existsSync, statSync, readdirSync, rmSync, writeFileSync } from "node:fs";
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
const turntable = flag("turntable");
const ttFrames = Number(value("frames") ?? 36);
const only = value("only")?.split(",").map((s) => s.trim()).filter(Boolean);
const scale = draft ? 0.25 : Number(value("scale") ?? 1);
const samples = draft ? 32 : Number(value("samples") ?? (turntable ? 96 : 160));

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

/* ---------------------------------------------------------------- 360° turntable */

const TT_SIZE = [960, 1200];
const TT_MAX_BYTES = 40 * 1024;

async function turntableFor(slug) {
  const dir = join(TMP, `${slug}-360`);
  console.log(`• ${slug} 360° (${ttFrames} quadros)`);
  if (!convertOnly) {
    // Long GPU sequences can hit a driver fault; each retry resumes from the last saved frame.
    for (let attempt = 1; ; attempt++) {
      try {
        blender(["--slug", slug, "--out", dir, "--turntable", String(ttFrames), ...(attempt > 1 || flag("resume") ? ["--resume"] : [])]);
        break;
      } catch (err) {
        if (attempt >= 4) throw err;
        console.warn(`  tentativa ${attempt} falhou; retomando do último quadro salvo`);
      }
    }
  }
  const outDir = join(ROOT, "public/products", slug, "360");
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  let total = 0;
  for (let i = 0; i < ttFrames; i++) {
    const png = join(dir, `tt_${String(i).padStart(3, "0")}.png`);
    if (!existsSync(png)) throw new Error(`Render ausente: ${png}`);
    const out = join(outDir, `${String(i).padStart(2, "0")}.webp`);
    for (const quality of [72, 66, 60]) {
      await sharp(png).resize(...TT_SIZE).webp({ quality, effort: 6, smartSubsample: true }).toFile(out);
      if (statSync(out).size <= TT_MAX_BYTES || quality === 60) break;
    }
    total += statSync(out).size;
  }
  console.log(`  ${ttFrames} quadros · ${(total / 1024).toFixed(0)} KB`);
}

/** Lists every product that has a complete sequence, for the storefront viewer. */
function writeTurntableManifest() {
  const entries = [];
  for (const slug of SLUGS) {
    const dir = join(ROOT, "public/products", slug, "360");
    if (!existsSync(dir)) continue;
    const frames = readdirSync(dir).filter((f) => /^\d{2,3}\.webp$/.test(f)).length;
    if (frames) entries.push(`  ${JSON.stringify(slug)}: { frames: ${frames}, width: ${TT_SIZE[0]}, height: ${TT_SIZE[1]} },`);
  }
  const file = join(ROOT, "src/components/store/turntables.generated.ts");
  const lines = [
    "/**",
    " * 360° sequences available in public/products/<slug>/360/NN.webp.",
    " * GENERATED by tools/render/render.mjs --turntable — do not edit by hand.",
    " */",
    "export const TURNTABLES: Record<string, { frames: number; width: number; height: number }> = {",
    ...entries,
    "};",
    "",
  ];
  writeFileSync(file, lines.join("\n"));
  console.log(`  manifesto: ${entries.length} produtos`);
}

const started = Date.now();
if (turntable) {
  for (const slug of only ?? SLUGS) await turntableFor(slug);
  writeTurntableManifest();
} else {
  if (!heroOnly) for (const slug of only ?? SLUGS) await product(slug);
  if (heroOnly || !only) await hero();
}
console.log(`✓ concluído em ${Math.round((Date.now() - started) / 1000)} s`);

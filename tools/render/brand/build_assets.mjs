// Builds the static brand files Next.js serves from src/app:
//   src/app/icon.svg            favicon (small-cut monogram on ink)
//   src/app/apple-icon.png      180×180 home-screen icon
//   src/app/opengraph-image.png 1200×630 social preview (technical-sheet layout: monogram,
//                               wordmark, degree ruler and the hero render as a plate)
// Usage: node tools/render/brand/build_assets.mjs   (run after build_logo.py and the hero render)
// Everything is drawn from the path data in src/components/brand/glyphs.ts: no font is needed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const src = fs.readFileSync(path.join(root, "src/components/brand/glyphs.ts"), "utf8");
const str = (name) => src.match(new RegExp(`export const ${name} = "([^"]+)"`))[1];
const wordView = str("WORDMARK_VIEWBOX").split(" ").map(Number);

const INK = "#0b0b0b";
const GOLD = "#c6a76a";
const IVORY = "#f3f0e9";
const LINE = "rgba(243,240,233,0.14)";
const LINE_STRONG = "rgba(243,240,233,0.32)";

/** Monogram (glyph viewBox -50 -50 100 100): gold ring (+ minute track on the display cut), ivory F. */
function monogram({ small }) {
  const body = small
    ? `<path d="${str("MONO_RING_SMALL")}" fill="${GOLD}"/><path d="${str("MONO_F_SMALL")}" fill="${IVORY}"/>`
    : `<path d="${str("MONO_RING")}" fill="${GOLD}"/><path d="${str("MONO_TRACK")}" fill="${GOLD}"/>` +
      `<path d="${str("MONO_F")}" fill="${IVORY}"/>`;
  return { body, box: { x: -50, y: -50, w: 100, h: 100 } };
}

function iconSvg(px, { radius = 0.22, inset = 0.12 } = {}) {
  const m = monogram({ small: true });
  const scale = (1 - inset * 2) / m.box.w;
  const t = `translate(${inset} ${inset}) scale(${scale}) translate(${-m.box.x} ${-m.box.y})`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"${px ? ` width="${px}" height="${px}"` : ""}>` +
    `<rect width="1" height="1" rx="${radius}" fill="${INK}"/><g transform="${t}">${m.body}</g></svg>`
  );
}

function wordmarkGroup(x, y, width) {
  const [vx, vy, vw] = wordView;
  const s = width / vw;
  return (
    `<g transform="translate(${x} ${y}) scale(${s}) translate(${-vx} ${-vy})">` +
    `<path d="${str("WORDMARK_LETTERS")}" fill="${IVORY}"/><path d="${str("WORDMARK_ACCENT")}" fill="${GOLD}"/></g>`
  );
}

/** Four L-shaped crop marks just outside a rectangle. */
function cropMarks(x, y, w, h, len = 14, gap = 8) {
  const l = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${LINE_STRONG}" stroke-width="1"/>`;
  const out = [];
  for (const [cx, cy, sx, sy] of [
    [x, y, -1, -1],
    [x + w, y, 1, -1],
    [x, y + h, -1, 1],
    [x + w, y + h, 1, 1],
  ]) {
    out.push(l(cx + sx * gap, cy, cx + sx * (gap + len), cy), l(cx, cy + sy * gap, cx, cy + sy * (gap + len)));
  }
  return out.join("");
}

/** 0–360° ruler: baseline, a tick every 30°, the 0° tick in gold. */
function ruler(x, y, w) {
  const ticks = Array.from({ length: 13 }, (_, i) => {
    const tx = x + (w * i) / 12;
    const major = i % 3 === 0;
    return `<line x1="${tx}" y1="${y}" x2="${tx}" y2="${y - (major ? 12 : 7)}" stroke="${i === 0 ? GOLD : LINE_STRONG}" stroke-width="1"/>`;
  });
  return `<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${LINE_STRONG}" stroke-width="1"/>${ticks.join("")}`;
}

// 1) favicon
fs.writeFileSync(path.join(root, "src/app/icon.svg"), iconSvg(0) + "\n");

// 2) apple icon (iOS applies its own mask: full-bleed square)
await sharp(Buffer.from(iconSvg(180, { radius: 0, inset: 0.16 })))
  .png()
  .toFile(path.join(root, "src/app/apple-icon.png"));

// 3) Open Graph image
const W = 1200;
const H = 630;
const PLATE = { x: 630, y: 60, w: 510, h: 510 };
// The hero render is 2400×1200 with the watch at ≈ (61%, 48%): crop a square around it.
const hero = await sharp(path.join(root, "public/brand/hero-desktop.webp"))
  .extract({ left: 909, top: 20, width: 1120, height: 1120 })
  .resize(PLATE.w, PLATE.h)
  .toBuffer();
const m = monogram({ small: false });
const monoSize = 92;
const ms = monoSize / m.box.w;
const overlay =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` +
  // sheet frame: outer hairline and the column rule
  `<rect x="20.5" y="20.5" width="${W - 41}" height="${H - 41}" fill="none" stroke="${LINE}"/>` +
  `<line x1="${PLATE.x - 30.5}" y1="20" x2="${PLATE.x - 30.5}" y2="${H - 20}" stroke="${LINE}"/>` +
  `<g transform="translate(80 ${PLATE.y}) scale(${ms}) translate(${-m.box.x} ${-m.box.y})">${m.body}</g>` +
  wordmarkGroup(80, 214, 430) +
  `<rect x="80" y="298" width="72" height="2" fill="${GOLD}"/>` +
  ruler(80, PLATE.y + PLATE.h, 430) +
  cropMarks(PLATE.x, PLATE.y, PLATE.w, PLATE.h) +
  `</svg>`;
await sharp({ create: { width: W, height: H, channels: 3, background: INK } })
  .composite([
    { input: hero, left: PLATE.x, top: PLATE.y },
    { input: Buffer.from(overlay), left: 0, top: 0 },
  ])
  .png({ compressionLevel: 9 })
  .toFile(path.join(root, "src/app/opengraph-image.png"));

console.log("ok: icon.svg, apple-icon.png, opengraph-image.png");

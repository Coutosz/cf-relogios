// Builds the static brand files Next.js serves from src/app:
//   src/app/icon.svg            favicon (small-cut monogram on ink)
//   src/app/apple-icon.png      180×180 home-screen icon
//   src/app/opengraph-image.png 1200×630 social preview (hero render + wordmark)
// Usage: node tools/render/brand/build_assets.mjs   (run after build_logo.py and the hero render)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const src = fs.readFileSync(path.join(root, "src/components/brand/glyphs.ts"), "utf8");
const str = (name) => src.match(new RegExp(`export const ${name} = "([^"]+)"`))[1];
const ring = JSON.parse(src.match(/MONO_RING = (\{[^}]+\})/)[1].replace(/(\w+):/g, '"$1":'));
const hand = JSON.parse(src.match(/WORDMARK_HAND = (\[[^\]]+\])/)[1]);
const wordView = str("WORDMARK_VIEWBOX").split(" ").map(Number);

const INK = "#0b0b0b";
const INK2 = "#151515";
const GOLD = "#c6a76a";
const GOLD_SOFT = "#d8c08f";
const IVORY = "#f3f0e9";

/** Monogram group (C knocked out around the F, inside a ring), in glyph units. */
function monogram({ small, letter = IVORY, accent = GOLD }) {
  const { cx, cy, r } = ring;
  const c = small ? str("MONO_C_SMALL") : str("MONO_C");
  const f = small ? str("MONO_F_SMALL") : str("MONO_F");
  const ringWidth = small ? 60 : 16;
  const gap = small ? 120 : 95;
  const pad = 40;
  const size = r + pad;
  const ticks = small
    ? ""
    : [[0, -34], [0, 34], [90, 0], [180, 0], [270, 0]]
        .map(([deg, off]) => {
          const t = (deg * Math.PI) / 180;
          const r1 = r - 90;
          const r2 = r - ringWidth / 2;
          const ox = Math.cos(t) * off;
          const oy = Math.sin(t) * off;
          return `<line x1="${cx + Math.sin(t) * r1 + ox}" y1="${cy - Math.cos(t) * r1 + oy}" x2="${cx + Math.sin(t) * r2 + ox}" y2="${cy - Math.cos(t) * r2 + oy}" stroke="${accent}" stroke-width="${ringWidth}"/>`;
        })
        .join("");
  const box = { x: cx - size, y: cy - size, w: size * 2, h: size * 2 };
  const body =
    `<defs><mask id="k" maskUnits="userSpaceOnUse" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}">` +
    `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="#fff"/>` +
    `<path d="${f}" fill="#000" stroke="#000" stroke-width="${gap}" stroke-linejoin="round"/></mask></defs>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${accent}" stroke-width="${ringWidth}"/>${ticks}` +
    `<path d="${c}" fill="${letter}" mask="url(#k)"/><path d="${f}" fill="${letter}"/>`;
  return { body, box };
}

function iconSvg(px, { radius = 0.22, inset = 0.14 } = {}) {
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
    `<path d="${str("WORDMARK_LETTERS")}" fill="${IVORY}"/>` +
    `<path d="${hand[0]}" fill="${GOLD_SOFT}"/><path d="${hand[1]}" fill="${GOLD}"/></g>`
  );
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
const hero = await sharp(path.join(root, "public/brand/hero-desktop.webp"))
  .resize(W, H, { fit: "cover", position: "right" })
  .toBuffer();
const m = monogram({ small: false });
const monoSize = 84;
const ms = monoSize / m.box.w;
const overlay =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` +
  `<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="${INK}" stop-opacity="0.92"/>` +
  `<stop offset="0.55" stop-color="${INK}" stop-opacity="0.35"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></linearGradient></defs>` +
  `<rect width="${W}" height="${H}" fill="url(#g)"/>` +
  `<g transform="translate(80 150) scale(${ms}) translate(${-m.box.x} ${-m.box.y})">${m.body}</g>` +
  wordmarkGroup(80, 290, 470) +
  `<rect x="80" y="380" width="72" height="2" fill="${GOLD}"/>` +
  `<rect x="0" y="${H - 6}" width="${W}" height="6" fill="${INK2}"/>` +
  `</svg>`;
await sharp(hero)
  .composite([{ input: Buffer.from(overlay) }])
  .png({ compressionLevel: 9 })
  .toFile(path.join(root, "src/app/opengraph-image.png"));

console.log("ok: icon.svg, apple-icon.png, opengraph-image.png");

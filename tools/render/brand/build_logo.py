"""
CF Relógios — brand mark builder (direção "Relojoaria técnica").

Writes src/components/brand/glyphs.ts (plain SVG path data, no font needed at runtime):

  * WORDMARK — "CF RELÓGIOS" set in the display face, Syncopate Bold (SIL Open Font License
    1.1), letter-spaced 0.2 em for small sizes. The acute accent of the Ó is replaced by a
    short baton index tilted towards one o'clock. A variable face can be instanced with
    --wdth / --wght (e.g. the earlier Archivo cut: --wdth 125 --wght 600 --tracking 0.075).

  * MONOGRAM — drawn from dial geometry only (no font):
      - the C is a chapter ring left open between 01:30 and 04:30;
      - the display cut adds a minute track (60 positions, longer every 5, doubled index at
        12); the small cut keeps a heavier solid ring for favicons;
      - the F is built from dial parts: the stem is a baton on the 6–12 axis, the top arm
        leaves the dial through the opening, the middle arm is a short hand pointing to 3.

Usage (fontTools required; Brotli is provided by Node's zlib through ./brotli.py):
  python tools/render/brand/build_logo.py <font.woff2|ttf> [--tracking 0.2] [--wdth N] [--wght N]
The woff2 is the latin file that next/font downloads for the display face
(.next*/**/media/*.woff2 whose name table reads "Syncopate Bold" and that contains "Ó").
Then run `node tools/render/brand/build_assets.mjs` to redraw the icons and the OG image.
"""
import argparse
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)  # brotli shim

from fontTools.pens.boundsPen import BoundsPen  # noqa: E402
from fontTools.pens.svgPathPen import SVGPathPen  # noqa: E402
from fontTools.pens.transformPen import TransformPen  # noqa: E402
from fontTools.ttLib import TTFont  # noqa: E402
from fontTools.varLib.instancer import instantiateVariableFont  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
OUT = os.path.join(ROOT, "src", "components", "brand", "glyphs.ts")


def fmt(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


def instance(path, wdth=None, wght=None):
    font = TTFont(path)
    if "fvar" not in font:
        return font  # static face (Syncopate Bold): use as is
    axes = {a.axisTag for a in font["fvar"].axes}
    loc = {k: v for k, v in (("wdth", wdth), ("wght", wght)) if v is not None and k in axes}
    return instantiateVariableFont(font, loc)


def glyph_path(font, ch, dx=0.0, dy=0.0, scale=1.0):
    gs = font.getGlyphSet()
    g = gs[font.getBestCmap()[ord(ch)]]
    pen = SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
    g.draw(TransformPen(pen, (scale, 0, 0, -scale, dx, dy)))
    bp = BoundsPen(gs)
    g.draw(TransformPen(bp, (scale, 0, 0, -scale, dx, dy)))
    return pen.getCommands(), g.width * scale, bp.bounds


def polygon(points):
    return "M" + "L".join(f"{fmt(x)} {fmt(y)}" for x, y in points) + "Z"


def rotated_rect(cx, cy, length, width, angle_deg):
    """Rectangle centred on (cx, cy); angle measured clockwise from 12 o'clock (SVG y down)."""
    a = math.radians(angle_deg)
    ux, uy = math.sin(a), -math.cos(a)  # along the bar
    px, py = math.cos(a), math.sin(a)  # across
    hl, hw = length / 2, width / 2
    return polygon(
        [
            (cx - ux * hl - px * hw, cy - uy * hl - py * hw),
            (cx + ux * hl - px * hw, cy + uy * hl - py * hw),
            (cx + ux * hl + px * hw, cy + uy * hl + py * hw),
            (cx - ux * hl + px * hw, cy - uy * hl + py * hw),
        ]
    )


# --------------------------------------------------------------------------- wordmark


def wordmark(font_path, tracking_em=0.2, wdth=None, wght=None):
    word = instance(font_path, wdth, wght)
    upm = word["head"].unitsPerEm
    tracking = tracking_em * upm
    space = word["hmtx"][word.getBestCmap()[ord(" ")]][0]
    x = 0.0
    letters = []
    o_box = None
    minx, maxx = 1e9, -1e9
    text = "CF RELOGIOS"
    for i, ch in enumerate(text):
        if ch == " ":
            x += space
            continue
        d, adv, b = glyph_path(word, ch, dx=x)
        letters.append(d)
        if i == 6:  # the O that carries the accent (Ó)
            o_box = b
        minx, maxx = min(minx, b[0]), max(maxx, b[2])
        x += adv + tracking
    cap = word["OS/2"].sCapHeight
    _, _, i_box = glyph_path(word, "I")
    stem = i_box[2] - i_box[0]  # stroke weight of the caps (width of the I), used for the accent
    ox = (o_box[0] + o_box[2]) / 2
    # Accent: a baton index pointing to one o'clock, floating above the O.
    accent = rotated_rect(ox + 0.06 * cap, -cap - 0.27 * cap, 0.36 * cap, stem * 0.6, 36)
    top = -cap - 0.5 * cap
    # Box from the top of the accent to half a cap below the baseline: the capitals sit on the
    # box's centre line, so the wordmark centres optically next to the monogram.
    view = (minx, top, maxx - minx, 0.5 * cap - top)
    return "".join(letters), accent, view


# --------------------------------------------------------------------------- monogram

R = 44.0  # ring centre line radius (monogram units; viewBox is -50 -50 100 100)
GAP = 42.0  # half-opening of the C, degrees either side of 3 o'clock


def arc_band(r_in, r_out, a_from, a_to):
    """Filled annular sector between two angles (clockwise from 12 o'clock)."""

    def pt(r, a):
        t = math.radians(a)
        return r * math.sin(t), -r * math.cos(t)

    large = 1 if (a_to - a_from) % 360 > 180 else 0
    p1, p2 = pt(r_out, a_from), pt(r_out, a_to)
    p3, p4 = pt(r_in, a_to), pt(r_in, a_from)
    return (
        f"M{fmt(p1[0])} {fmt(p1[1])}A{fmt(r_out)} {fmt(r_out)} 0 {large} 1 {fmt(p2[0])} {fmt(p2[1])}"
        f"L{fmt(p3[0])} {fmt(p3[1])}A{fmt(r_in)} {fmt(r_in)} 0 {large} 0 {fmt(p4[0])} {fmt(p4[1])}Z"
    )


def ring_c(width):
    # From 04:30 clockwise (through 6, 9 and 12) to 01:30.
    return arc_band(R - width / 2, R + width / 2, 90 + GAP, 360 + 90 - GAP)


def minute_track():
    """60 minute positions inside the ring (skipping the opening); doubled index at 12."""
    parts = []
    inner = R - 3.6
    for i in range(60):
        a = i * 6.0
        rel = (a - 90) % 360
        if rel < GAP - 2 or rel > 360 - GAP + 2:
            continue  # inside the opening
        major = i % 5 == 0
        length = 6.4 if major else 3.0
        w = 1.9 if major else 0.95
        r_mid = inner - length / 2
        t = math.radians(a)
        cx, cy = r_mid * math.sin(t), -r_mid * math.cos(t)
        if i == 0:
            for off in (-1.8, 1.8):
                parts.append(rotated_rect(cx + off, cy, length, 1.5, a))
            continue
        parts.append(rotated_rect(cx, cy, length, w, a))
    return "".join(parts)


def letter_f(stroke, inset=0.0):
    """F from dial parts. Stem on the 6–12 axis (shifted left), arms reaching for the opening."""
    s = stroke
    x0 = -14.5 - s / 2
    top, bottom = -22.0, 23.0
    y_arm = top + s / 2
    # The top arm ends on the ring's centre line, inside the opening.
    x_end = math.sqrt(R * R - y_arm * y_arm) - inset
    stem = polygon([(x0, top), (x0 + s, top), (x0 + s, bottom), (x0, bottom)])
    arm = polygon([(x0 + s, top), (x_end, top), (x_end, top + s), (x0 + s, top + s)])
    # Middle arm: a short hand pointing to 3 o'clock (tapered tip).
    my = 0.5
    mid = polygon(
        [
            (x0 + s, my - s / 2),
            (11.5, my - s / 2),
            (19.0, my),
            (11.5, my + s / 2),
            (x0 + s, my + s / 2),
        ]
    )
    return stem + arm + mid


def main(font_path, tracking_em, wdth, wght):
    letters, accent, view = wordmark(font_path, tracking_em, wdth, wght)

    fam = TTFont(font_path)["name"].getDebugName(4)
    mono = {
        "MONO_RING": ring_c(3.4),
        "MONO_TRACK": minute_track(),
        "MONO_F": letter_f(6.8),
        "MONO_RING_SMALL": ring_c(8.5),
        "MONO_F_SMALL": letter_f(10.0, inset=0.5),
    }

    js = f'''/**
 * CF Relógios — brand outlines. GENERATED by tools/render/brand/build_logo.py — do not edit by hand.
 * Wordmark letterforms: {fam} (SIL Open Font License 1.1), tracking {tracking_em} em.
 * Monogram: original geometry from dial parts (chapter ring, minute track, indices, hand).
 */

/** Wordmark "CF RELÓGIOS" letters (the accent of the Ó is WORDMARK_ACCENT). */
export const WORDMARK_LETTERS = "{letters}";
/** Accent of the Ó: a baton index pointing to one o'clock. */
export const WORDMARK_ACCENT = "{accent}";
export const WORDMARK_VIEWBOX = "{view[0]:.0f} {view[1]:.0f} {view[2]:.0f} {view[3]:.0f}";

/** Monogram (viewBox "-50 -50 100 100"). Display cut: open ring (C) + minute track + F. */
export const MONO_RING = "{mono["MONO_RING"]}";
export const MONO_TRACK = "{mono["MONO_TRACK"]}";
export const MONO_F = "{mono["MONO_F"]}";
/** Small cut (≤ 32 px, favicon): heavier ring and F, no minute track. */
export const MONO_RING_SMALL = "{mono["MONO_RING_SMALL"]}";
export const MONO_F_SMALL = "{mono["MONO_F_SMALL"]}";
'''
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(js)
    print("wrote", OUT, "| wordmark view", [round(v) for v in view])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("font")
    ap.add_argument("--tracking", type=float, default=0.2, help="letter spacing in em")
    ap.add_argument("--wdth", type=float, default=None)
    ap.add_argument("--wght", type=float, default=None)
    a = ap.parse_args()
    main(a.font, a.tracking, a.wdth, a.wght)

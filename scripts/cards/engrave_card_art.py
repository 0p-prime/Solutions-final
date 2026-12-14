"""Turn the render passes into engraved card art (docs/02, Playing cards).

  world/.venv/Scripts/python scripts/cards/engrave_card_art.py <passdir> [shot,...|all] [--preview DIR]

Reads <passdir>/<shot>_{lum.png,pos.npy,nrm.npy,id.png} (scripts/cards/render_card_art.py)
and writes public/images/cards/art/<shot>.webp: an ink print on aged ivory, in the
fashion of an illustrated art deck (layout and technique only; the pictures are renders
of the site's own world):
  - line hatching whose lines are isolines of the 3D world position, so they wrap round
    the forms like a hand-cut engraving; two or three directions, crossing in the shadows,
    each line swelling with the darkness it has to carry;
  - contour lines where the surface turns, where depth jumps and where parts meet;
  - paper-white highlights and a woodcut threshold for the deepest blacks;
  - a spot colour layer under the ink: blood red #c8102e for lacquer, silk and the moon,
    gold #c9a45c for gilded fittings;
  - an engraved sky of fine horizontal rules, then distressing: ink dropouts, scratches,
    slightly broken plate edges.
Deterministic (seeded). Output: <shot>.webp up to 540 x 840 (the event-page card) and
<shot>-360.webp (fan, grid, phones: ~displayed size x DPR), opaque WebP, under 90 KB.
"""
import json
import os
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, sobel

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "images" / "cards" / "art"
# Plates are the card's 72 x 112 art panel. Processing size 720 x 1120.
PW, PH = 720, 1120
OUT_W, OUT_H = 540, 840
SMALL_W = 360
# Number plates: the scene window inside the engraved frame, and the two paper bands the
# card face sets its inscription (top) and its row of pips (bottom) into. Keep in step
# with .pc-art-n in app/globals.css.
SCENE = (44, 104, 676, 1016)  # x0, y0, x1, y1
TOP_BAND = (39, 104)
FOOT_BAND = (1016, 1081)
# Line periods at the processing size (720 px wide). Cards show the panel at ~280-380
# device px, so lines must stay >= ~6.5 px here or they alias into grey at card size.
LINE_PX = 8.0
SKY_PX = 5.5

PAPER = np.array([0xEB, 0xE2, 0xCE], np.float32) / 255
INK = np.array([0x1A, 0x16, 0x13], np.float32) / 255
RED = np.array([0xC8, 0x10, 0x2E], np.float32) / 255
GOLD = np.array([0xC9, 0xA4, 0x5C], np.float32) / 255

# Per-shot print settings. dirs: world-space hatch directions (x, y, z Blender) with their
# line frequency in lines per metre; tone: (black point, white point) of the darkness map;
# sky: darkness of the engraved sky at the top and the bottom of the panel.
DEFAULT = {
    "dirs": [[[0.0, 0.25, 1.0], 85], [[1.0, 0.4, 0.15], 92], [[0.6, -1.0, 0.5], 105]],
    "tone": [0.08, 0.92],
    "sky": [0.32, 0.06],
    "contour": 1.0,
    "dark": False,
    "gamma": 1.0,
}
COURTS = [f"{r}_{s}" for r in "kqj" for s in ("spades", "hearts", "diamonds", "clubs")]
NUMBERS = [f"n{r}_{s}" for r in (10, 9) for s in ("spades", "hearts", "diamonds", "clubs")] + [
    "n8_diamonds",
    "n7_diamonds",
    "n6_diamonds",
]
# Court plates are dark woodcuts (black ground, the figure cut out in white, gold, red);
# number plates are light engravings set in a frame.
CONFIG = {**{n: {"dark": True} for n in COURTS}, **{n: {} for n in NUMBERS}}
MAX_BYTES = 90 * 1024


def load(passdir, shot):
    lum = np.asarray(Image.open(passdir / f"{shot}_lum.png").convert("RGBA"), np.float32) / 255
    idm = np.asarray(Image.open(passdir / f"{shot}_id.png").convert("RGBA"), np.float32) / 255
    pos = np.load(passdir / f"{shot}_pos.npy").astype(np.float32)
    nrm = np.load(passdir / f"{shot}_nrm.npy").astype(np.float32)
    return lum, idm, pos, nrm


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def line_ink(phase, coverage, aa):
    """Ink of parallel lines at integer phase; coverage 0..1 of each period; aa in cycles."""
    d = np.abs(phase - np.round(phase))  # 0 at a line centre, 0.5 between lines
    return np.clip((coverage * 0.5 - d) / np.maximum(aa, 1e-4) + 0.5, 0, 1)


def engrave(lum, idm, pos, nrm, cfg, seed):
    rng = np.random.default_rng(seed)
    h, w = lum.shape[:2]
    alpha = lum[..., 3]
    solid = alpha > 0.5
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    # ---- darkness map: luminance, a little local contrast, the shot's tone curve
    L = lum[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    L = L ** cfg["gamma"]
    Ls = gaussian_filter(L, 12)
    L = np.clip(L + (L - Ls) * 0.8, 0, 1)
    t = 1 - L
    lo, hi = cfg["tone"]
    t = np.clip((t - lo) / (hi - lo), 0, 1)

    # ---- hatching on the solid parts, as isolines of world position
    ink = np.zeros((h, w), np.float32)
    thresholds = [0.12, 0.42, 0.68]
    P = pos.copy()
    P[~solid] = 0
    for i, (d, freq) in enumerate(cfg["dirs"]):
        d = np.asarray(d, np.float32)
        d /= np.linalg.norm(d)
        phase = (P @ d) * freq
        # wobble so the cut looks hand-made, not ruled
        phase += gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), 6) * 0.9
        gy, gx = np.gradient(phase)
        g = np.hypot(gx, gy)  # cycles per pixel
        # lines closer than ~2.2 px would alias: fall back to a screen-space rule there
        dense = smooth(0.17, 0.24, g)  # lines closer than ~5 px
        ang = [0.35, -0.9, 1.25][i]
        sphase = (xx * np.cos(ang) + yy * np.sin(ang)) / LINE_PX
        ph = np.where(dense > 0.5, sphase, phase)
        gg = np.where(dense > 0.5, 1 / LINE_PX, g)
        thr = thresholds[i]
        cov = np.clip((t - thr) / (1 - thr), 0, 1) ** 0.8 * 0.95
        cov = np.where(t > thr, np.maximum(cov, 0.12), 0)
        layer = line_ink(ph, cov, gg) * solid
        if i == 2:  # the third direction only where the lines follow the form
            layer = layer * (1 - dense)
        ink = np.maximum(ink, layer)
    # woodcut: the deepest shadows go solid black
    ink = np.maximum(ink, smooth(0.86, 0.95, t) * solid)

    # ---- sky
    sky_phase = yy / SKY_PX + gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), 18) * 0.6
    if cfg["dark"]:
        # woodcut ground: solid ink cut with scratchy white strokes, and a paper gap round
        # the figure so it stands off the black
        cut = line_ink(sky_phase * 0.62, 0.14 + 0.2 * gaussian_filter(rng.random((h, w)).astype(np.float32), 30), 1 / SKY_PX)
        patch = gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), 40)
        cut = cut * smooth(0.2, 0.6, patch / (patch.std() + 1e-6) * 0.5 + 0.2)  # in worn patches
        strokes = np.zeros((h, w), np.float32)
        for _ in range(70):
            x0, y0 = rng.uniform(0, w), rng.uniform(0, h)
            ang = rng.uniform(-0.6, 0.6) + rng.choice([0, np.pi / 2, np.pi / 4])
            ln = rng.uniform(25, 150)
            tt = np.clip(((xx - x0) * np.cos(ang) + (yy - y0) * np.sin(ang)) / ln, 0, 1)
            dd = np.hypot(xx - x0 - tt * ln * np.cos(ang), yy - y0 - tt * ln * np.sin(ang))
            strokes = np.maximum(strokes, smooth(1.6, 0.4, dd) * np.sin(np.pi * tt) ** 0.5)
        sky = np.clip(1 - np.maximum(cut, strokes * 0.9), 0, 1)
        halo = gaussian_filter(alpha, 2.2)
        sky = sky * (1 - smooth(0.04, 0.2, halo))  # paper just outside the silhouette
        ink = np.where(solid, ink, np.maximum(ink * alpha, sky * (1 - alpha)))
    else:
        top, bot = cfg["sky"]
        sky_t = top + (bot - top) * (yy / h)
        sky = line_ink(sky_phase, np.clip(sky_t, 0, 1) * 0.9, 1 / SKY_PX) * (1 - alpha)
        ink = np.maximum(ink, sky)

    # ---- contours: where the surface turns, depth jumps or parts meet
    def grad(a):
        return np.hypot(sobel(a, 0), sobel(a, 1))
    n_edge = sum(grad(gaussian_filter(nrm[..., c], 0.7)) for c in range(3))
    dist = np.linalg.norm(pos, axis=2)
    d_edge = grad(np.where(solid, dist, dist[solid].max() * 1.5 if solid.any() else 0))
    d_edge = d_edge / (np.median(dist[solid]) if solid.any() else 1)
    id_key = idm[..., 0] * 1 + idm[..., 1] * 2 + idm[..., 2] * 4 + alpha * 8
    i_edge = grad(id_key)
    edges = np.maximum.reduce([smooth(1.2, 2.6, n_edge), smooth(0.04, 0.12, d_edge), smooth(0.5, 1.5, i_edge)])
    edges = gaussian_filter(edges, 0.6)
    ink = np.maximum(ink, smooth(0.25, 0.6, edges) * cfg["contour"])

    # ---- highlights stay paper
    spec = smooth(0.90, 0.98, 1 - t) * solid
    ink = ink * (1 - spec * 0.8)

    # ---- spot colours under the ink
    red_m = (idm[..., 0] > 0.5) & (idm[..., 1] < 0.5) & solid
    gold_m = (idm[..., 0] > 0.5) & (idm[..., 1] > 0.5) & (idm[..., 2] < 0.5) & solid
    red_m = gaussian_filter(red_m.astype(np.float32), 0.8)
    gold_m = gaussian_filter(gold_m.astype(np.float32), 0.8)
    # misregistration, like a second plate
    red_m = np.roll(red_m, (1, -1), (0, 1))
    gold_m = np.roll(gold_m, (-1, 1), (0, 1))
    base = PAPER[None, None, :] * np.ones((h, w, 1), np.float32)
    base = base * (1 - red_m[..., None] * 0.9) + RED * red_m[..., None] * 0.9
    base = base * (1 - gold_m[..., None] * 0.9) + GOLD * gold_m[..., None] * 0.9

    # ---- distress: ink dropouts, scratches through the ink, worn plate
    drop = smooth(0.70, 0.78, gaussian_filter(rng.random((h, w)).astype(np.float32), 2.6) * 2.2 - 0.6)
    ink = ink * (1 - drop * 0.85)
    scratch = np.zeros((h, w), np.float32)
    for _ in range(12):
        x0, y0 = rng.uniform(0, w), rng.uniform(0, h)
        ang = rng.uniform(-np.pi, np.pi)
        ln = rng.uniform(30, 260)
        tt = np.clip(((xx - x0) * np.cos(ang) + (yy - y0) * np.sin(ang)) / ln, 0, 1)
        px, py = x0 + tt * ln * np.cos(ang), y0 + tt * ln * np.sin(ang)
        dd = np.hypot(xx - px, yy - py)
        scratch = np.maximum(scratch, smooth(1.0, 0.2, dd) * np.sin(np.pi * tt) * rng.uniform(0.5, 1))
    ink = ink * (1 - scratch * 0.9)

    rgb = base * (1 - ink[..., None]) + INK * ink[..., None]
    return np.clip(rgb, 0, 1)


def to_img(rgb):
    return Image.fromarray((np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")


def ragged_edge(rgb, rng, width=7.0):
    """Court plates: the panel ends in a rough inked edge, like a worn woodblock."""
    h, w, _ = rgb.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy])
    n = gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), 3) * 6
    m = smooth(width + 2.5, width - 1.0, d + n)
    return rgb * (1 - m[..., None]) + INK * m[..., None]


def number_plate(scene, rng):
    """Number plates: the scene inside a hand-ruled engraved frame (outer rule, a hatched
    band with rosettes at the corners, inner rules) with two paper bands for the card's
    inscription and its row of pips."""
    h, w = PH, PW
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ink = np.zeros((h, w), np.float32)
    gold = np.zeros((h, w), np.float32)

    def rect_line(x0, y0, x1, y1, t):
        inside = (xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1)
        dist = np.minimum.reduce([xx - x0, x1 - xx, yy - y0, y1 - yy])
        return (inside & (dist < t)).astype(np.float32)

    wob = gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), 4) * 1.2
    ink = np.maximum(ink, rect_line(4, 4, w - 5, h - 5, 4.5 + wob))
    # hatched band between the outer rule and the inner rule
    band = rect_line(12, 12, w - 13, h - 13, 22).astype(bool)
    hatch = line_ink((xx + yy) / 7.0 + wob * 0.15, 0.42, 1 / 7.0)
    ink = np.maximum(ink, hatch * band)
    ink = np.maximum(ink, rect_line(12, 12, w - 13, h - 13, 1.6))
    ink = np.maximum(ink, rect_line(33, 33, w - 34, h - 34, 3.2))
    ink = np.maximum(ink, rect_line(39, 39, w - 40, h - 40, 1.2))
    # corner rosettes: an inked boss with radial cuts and a gold centre
    for cx, cy in ((22, 22), (w - 23, 22), (22, h - 23), (w - 23, h - 23)):
        r = np.hypot(xx - cx, yy - cy)
        ang = np.arctan2(yy - cy, xx - cx)
        disc = smooth(19, 17, r)
        ink = np.maximum(ink, disc)
        rays = smooth(0.25, 0.1, np.abs(np.sin(ang * 6))) * smooth(16, 14, r) * smooth(6, 8, r)
        ink = ink * (1 - rays)  # cut the rays back to paper
        gold = np.maximum(gold, smooth(5.5, 4.5, r))
        ink = ink * (1 - smooth(5.5, 4.5, r))
    # the two paper bands get a fine rule above and below
    for y0, y1 in (TOP_BAND, FOOT_BAND):
        ink = np.maximum(ink, ((np.abs(yy - y0 - 4) < 0.8) | (np.abs(yy - y1 + 4) < 0.8)) * ((xx > 39) & (xx < w - 40)))
    # small diamond ornaments in the side bands, halfway down
    for cx in (22, w - 23):
        dm = (np.abs(xx - cx) / 9 + np.abs(yy - h / 2) / 22) < 1
        ink = np.where(dm, 1.0, ink)
        gold = np.maximum(gold, ((np.abs(xx - cx) / 4 + np.abs(yy - h / 2) / 10) < 1).astype(np.float32))
    ink = ink * (1 - smooth(0.74, 0.8, gaussian_filter(rng.random((h, w)).astype(np.float32), 1.8) * 2.4 - 0.7))

    base = PAPER[None, None, :] * np.ones((h, w, 1), np.float32)
    base = base * (1 - gold[..., None]) + GOLD * gold[..., None]
    out = base * (1 - ink[..., None]) + INK * ink[..., None]
    x0, y0, x1, y1 = SCENE
    sc = np.asarray(to_img(scene).resize((x1 - x0, y1 - y0), Image.LANCZOS), np.float32) / 255
    out[y0:y1, x0:x1] = sc
    # a hard inked edge round the scene window
    out = np.where(rect_line(x0, y0, x1 - 1, y1 - 1, 2.6)[..., None] > 0, INK, out)
    return out


def main():
    passdir = pathlib.Path(sys.argv[1])
    names = list(CONFIG) if len(sys.argv) < 3 or sys.argv[2] == "all" else sys.argv[2].split(",")
    preview = None
    if "--preview" in sys.argv:
        preview = pathlib.Path(sys.argv[sys.argv.index("--preview") + 1])
        preview.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for i, shot in enumerate(names):
        cfg = {**DEFAULT, **CONFIG.get(shot, {})}
        rng = np.random.default_rng(2000 + i)
        rgb = engrave(*load(passdir, shot), cfg, seed=1000 + i)
        if shot in NUMBERS:
            rgb = number_plate(rgb, rng)
        else:
            rgb = ragged_edge(rgb, rng)
        full = to_img(rgb)
        out = OUT / f"{shot}.webp"
        # Budget: quality steps down to 50; a plate still over budget (busy city views) is
        # cut a little smaller, never below 440 px (the largest panel shows ~330 device px).
        w = OUT_W
        while True:
            img = full.resize((w, round(w * OUT_H / OUT_W)), Image.LANCZOS)
            for q in range(70, 49, -4):
                img.save(out, "WEBP", quality=q, method=6)
                if out.stat().st_size <= MAX_BYTES:
                    break
            if out.stat().st_size <= MAX_BYTES or w <= 440:
                break
            w = max(440, int(w * 0.92))
        # small plate for the fan, the grid and phones (srcset 360w): decode cost follows
        # the pixels, so small cards never decode the large file
        small = OUT / f"{shot}-360.webp"
        full.resize((SMALL_W, round(SMALL_W * OUT_H / OUT_W)), Image.LANCZOS).save(
            small, "WEBP", quality=66, method=6
        )
        print(
            f"{shot}: {out.stat().st_size / 1024:.1f} KB (q{q}, {img.width}x{img.height}),"
            f" 360w {small.stat().st_size / 1024:.1f} KB"
        )
        if preview:
            img.save(preview / f"{shot}.png")


if __name__ == "__main__":
    main()

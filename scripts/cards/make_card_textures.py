"""Generate the aged playing-card textures for components/ui/PlayingCard (docs/02, Cards).

Original, procedural work (no photos, no scans, no franchise artwork). Run with any Python
that has numpy + scipy + Pillow (WebP), e.g. the world pipeline venv:
    world/.venv/Scripts/python scripts/cards/make_card_textures.py
Writes to public/images/cards/:
  stock.webp       opaque ivory card stock: mottled paper, fibre, foxing, edge toning.
                   Painted UNDER the printed face.
  wear-1..3.webp   transparent wear painted OVER the printed face: rust tide-line stains,
                   foxing, a few dried blood specks, edge grime, black ink chips and specks
                   along the edges, fine dark scratches, worn corners and light specks
                   where the ink has rubbed off. Three variants; the component also
                   mirrors/rotates them, so a grid of 20 cards never repeats visibly.
  back.webp        opaque card back: oxblood lacquer, fine lattice, a printed brass double
                   border, handling wear. The centre motif is an inline SVG on top.
All textures are 5:7 (the card) and stretched to the card (background-size 100% 100%).
Deterministic (fixed seeds). Each file stays at a few tens of KB.
Design intent: "a little rusty", premium, never a Halloween prop. Ink must stay readable:
the script prints the contrast of the darkest stock against the card ink.
"""
import pathlib
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = pathlib.Path(__file__).resolve().parents[2] / "public" / "images" / "cards"
OUT.mkdir(parents=True, exist_ok=True)

W, H = 500, 700  # 5:7, ~1.6x the largest card at DPR 1
R = 0.055 * W  # corner radius used for edge distance (matches the CSS ~5.5cqw)


def noise(rng, scale_x, scale_y=None, power=2.0):
    """fBm-like noise in [0,1]; scale = feature size in px (bigger = smoother)."""
    scale_y = scale_x if scale_y is None else scale_y
    fy = np.fft.fftfreq(H)[:, None] * H
    fx = np.fft.fftfreq(W)[None, :] * W
    k = np.sqrt((fx / (W / scale_x)) ** 2 + (fy / (H / scale_y)) ** 2)
    amp = 1.0 / (1.0 + k**power)
    amp[0, 0] = 0
    spec = (rng.standard_normal((H, W)) + 1j * rng.standard_normal((H, W))) * amp
    n = np.real(np.fft.ifft2(spec))
    n = (n - n.mean()) / (n.std() + 1e-9)
    return np.clip(0.5 + n * 0.18, 0, 1).astype(np.float32)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def hexrgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


def mix(a, b, t):
    t = t[..., None] if np.ndim(t) == 2 else t
    return a * (1 - t) + b * t


def over(dst_rgb, dst_a, src_rgb, src_a):
    """Porter-Duff 'over' for straight-alpha layers."""
    src_a = np.clip(src_a, 0, 1)
    out_a = src_a + dst_a * (1 - src_a)
    w = np.where(out_a > 1e-6, src_a / np.maximum(out_a, 1e-6), 0)
    out_rgb = mix(dst_rgb, src_rgb, w)
    return out_rgb, out_a


def warp(n, dx, dy):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    return map_coordinates(n, [yy + dy, xx + dx], order=1, mode="reflect")


yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def edge_distance():
    """Distance in px from each pixel to the rounded-rect card outline (inside > 0)."""
    qx = np.abs(xx + 0.5 - W / 2) - (W / 2 - R)
    qy = np.abs(yy + 0.5 - H / 2) - (H / 2 - R)
    outside = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0))
    inside = np.minimum(np.maximum(qx, qy), 0)
    return R - (outside + inside)  # >0 inside the card


D = edge_distance()
# 0..1 weight that is 1 in the four corner zones (where hands rub a card the most)
CORNER = smooth(3.2 * R, 1.2 * R, np.minimum(np.minimum(xx, W - xx), 1e9)) * smooth(
    3.2 * R, 1.2 * R, np.minimum(yy, H - yy)
)


def lum(rgb):
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    return lin @ np.array([0.2126, 0.7152, 0.0722], np.float32)


def contrast(a, b):
    la, lb = sorted([float(lum(a)), float(lum(b))], reverse=True)
    return (la + 0.05) / (lb + 0.05)


def save(name, rgb, a=None, quality=72):
    out = OUT / name
    if a is None:
        img = Image.fromarray((np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
        img.save(out, "WEBP", quality=quality, method=6)
    else:
        img = np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)[..., None]])
        Image.fromarray((img * 255 + 0.5).astype(np.uint8), "RGBA").save(
            out, "WEBP", quality=quality, alpha_quality=60, method=6
        )
    print(f"{name}: {out.stat().st_size / 1024:.1f} KB")


# ---------------------------------------------------------------- stock (under the ink)
def make_stock():
    rng = np.random.default_rng(271)
    ivory = hexrgb("#ece4d1")
    warm = hexrgb("#e3d6bb")  # aged, yellowed stock
    tone = hexrgb("#cdb994")  # edge toning
    broad = noise(rng, 260, 220)
    mid = noise(rng, 40)
    fibre = noise(rng, 1.2, 9, power=1.3)  # short vertical fibres
    fibre2 = noise(rng, 7, 1.4, power=1.3)
    grain = noise(rng, 1.0, power=1.0)
    c = mix(ivory, warm, smooth(0.25, 0.85, broad) * 0.45)
    c = mix(c, warm, smooth(0.5, 0.8, mid) * 0.12)
    # edge toning: the outer few mm yellow with age, ragged
    ragged = noise(rng, 18)
    toning = smooth(22, 1, D + (ragged - 0.5) * 12)
    c = mix(c, tone, toning * 0.45)
    # foxing under the print: soft rusty freckles
    fox = np.zeros((H, W), np.float32)
    for _ in range(40):
        cx, cy = rng.uniform(0, W), rng.uniform(0, H)
        r = rng.uniform(0.8, 3.0)
        fox += np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r * r))) * rng.uniform(0.2, 0.6)
    fox = np.clip(fox, 0, 1)
    c = mix(c, hexrgb("#b58a5a"), fox * 0.35)
    c = c * (0.975 + fibre[..., None] * 0.03 + fibre2[..., None] * 0.02 + grain[..., None] * 0.02)
    return np.clip(c, 0, 1)


# ---------------------------------------------------------------- wear (over the ink)
def make_wear(seed, stains):
    """stains: list of (cx, cy, radius) in 0..1 card units for rust tide-line blots."""
    rng = np.random.default_rng(seed)
    rgb = np.zeros((H, W, 3), np.float32)
    a = np.zeros((H, W), np.float32)

    # broad, faint handling grime

    # rust stains with darker tide lines (liquid dried from the outside in)
    wx = (noise(rng, 90) - 0.5) * 34
    wy = (noise(rng, 90) - 0.5) * 34
    for cx, cy, rad in stains:
        d = np.hypot((warp(xx, wx, wy) - cx * W) / (rad * W), (warp(yy, wx, wy) - cy * H) / (rad * W))
        body = smooth(1.0, 0.75, d)
        ring = smooth(1.05, 0.97, d) * smooth(0.82, 0.95, d)
        mott = noise(rng, 24)
        ring = gaussian_filter(ring, 0.8)
        rgb, a = over(rgb, a, hexrgb("#a0602a"), body * (0.05 + mott * 0.07))
        rgb, a = over(rgb, a, hexrgb("#7a3d16"), ring * 0.24)

    # foxing over the print (fewer, sharper)
    for _ in range(int(rng.integers(30, 55))):
        cx, cy = rng.uniform(0, W), rng.uniform(0, H)
        r = rng.uniform(0.6, 2.6)
        spot = np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r * r)))
        rgb, a = over(rgb, a, hexrgb("#7c4a22"), spot * rng.uniform(0.25, 0.55))

    # a few dried blood specks, clustered near one edge (tiny; never a splatter prop)
    bx, by = rng.choice([0.08, 0.92]) * W, rng.uniform(0.2, 0.8) * H
    for _ in range(int(rng.integers(3, 7))):
        cx, cy = bx + rng.normal(0, 22), by + rng.normal(0, 30)
        r = rng.uniform(0.6, 1.8)
        spot = smooth(r + 0.8, r - 0.4, np.hypot(xx - cx, yy - cy))
        rgb, a = over(rgb, a, hexrgb("#5e0f12"), spot * rng.uniform(0.45, 0.75))

    # edge grime: dirt collects on the edge, more at the corners
    ragged = noise(rng, 10)
    edge = smooth(4.5, 0.3, D + (ragged - 0.5) * 3.5)
    rgb, a = over(rgb, a, hexrgb("#5a4632"), edge * (0.45 + 0.3 * CORNER))

    # worn corners: fibres rubbed up (lighter, fuzzy) just inside the grime
    fuzz = noise(rng, 2.0, power=1.2)
    worn = smooth(10, 2, D) * CORNER * smooth(0.5, 0.68, fuzz)
    rgb, a = over(rgb, a, hexrgb("#f4eddf"), worn * 0.65)

    # ink rub: sparse light specks and a couple of hairline scuffs that lift the ink
    speck_n = noise(rng, 1.6, power=1.1)
    speck_mod = smooth(0.45, 0.75, noise(rng, 90))
    # sparse, and only in a few rubbed zones (plus the corners), never an even speckle
    specks = smooth(0.86, 0.90, speck_n) * np.maximum(speck_mod, CORNER * 0.8)
    rgb, a = over(rgb, a, hexrgb("#efe7d6"), specks * 0.5)
    for _ in range(3):
        x0, y0 = rng.uniform(0.1, 0.9) * W, rng.uniform(0.1, 0.9) * H
        ang = rng.uniform(-0.9, 0.9)
        length = rng.uniform(40, 140)
        t = np.clip(((xx - x0) * np.cos(ang) + (yy - y0) * np.sin(ang)) / length, 0, 1)
        px, py = x0 + t * length * np.cos(ang), y0 + t * length * np.sin(ang)
        dist = np.hypot(xx - px, yy - py)
        line = smooth(0.9, 0.2, dist) * np.sin(np.pi * t)
        rgb, a = over(rgb, a, hexrgb("#f1e9d8"), line * 0.35)

    # worn black: ink chips and specks crowded along the edges (a card that has been
    # shuffled hard), thinning out toward the middle
    chip_n = noise(rng, 4.0, power=1.4)
    near = smooth(18, 2, D) * smooth(0.52, 0.66, noise(rng, 40))  # in patches, not a band
    chips = smooth(0.70, 0.73, chip_n + near * 0.2) * smooth(0.05, 0.3, near)
    rgb, a = over(rgb, a, hexrgb("#1c1712"), chips * 0.9)
    flecks = smooth(0.91, 0.93, noise(rng, 1.6, power=1.0)) * smooth(45, 4, D)
    rgb, a = over(rgb, a, hexrgb("#221b15"), flecks * 0.75)

    # fine dark scratches: hairlines dragged across the stock, mostly near-vertical or
    # near-horizontal like card-on-card scuffs, a few long ones
    for k in range(20):
        x0, y0 = rng.uniform(0, W), rng.uniform(0, H)
        ang = rng.choice([0.0, np.pi / 2]) + rng.normal(0, 0.18)
        length = rng.uniform(18, 70) if k < 15 else rng.uniform(120, 260)
        t = np.clip(((xx - x0) * np.cos(ang) + (yy - y0) * np.sin(ang)) / length, 0, 1)
        px, py = x0 + t * length * np.cos(ang), y0 + t * length * np.sin(ang)
        dist = np.hypot(xx - px, yy - py)
        line = smooth(0.75, 0.15, dist) * np.sin(np.pi * t) ** 0.6
        rgb, a = over(rgb, a, hexrgb("#2a221b"), line * rng.uniform(0.35, 0.7))

    # soft-edge the whole layer a touch so nothing looks stamped
    a = np.clip(gaussian_filter(a, 0.35), 0, 1)
    a = np.where(a < 0.02, 0, a)
    rgb = np.where(a[..., None] > 0, rgb, hexrgb("#8a6a48"))
    rgb = gaussian_filter(rgb, (1.2, 1.2, 0))  # colour is low-frequency; alpha carries detail
    return rgb, a


# ---------------------------------------------------------------- back
def rounded_rect_sd(x0, y0, x1, y1, r):
    """Signed distance (px) to a rounded rectangle; negative inside."""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    qx = np.abs(xx + 0.5 - cx) - ((x1 - x0) / 2 - r)
    qy = np.abs(yy + 0.5 - cy) - ((y1 - y0) / 2 - r)
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def make_back(stock):
    """Like a real deck: an ivory stock margin around a printed oxblood field with a fine
    lattice and a brass double rule. Handling wear comes from the shared wear layer (CSS)."""
    rng = np.random.default_rng(909)
    lac = hexrgb("#4a0c13")
    lac_dark = hexrgb("#2e070c")
    line = hexrgb("#7a1d24")
    brass = hexrgb("#b08a4e")
    broad = noise(rng, 220, 180)
    grain = noise(rng, 1.3, power=1.1)
    ink = mix(lac_dark, lac, smooth(0.25, 0.75, broad) * 0.8)

    # fine diamond lattice (two diagonal families), slightly lighter red
    s = 12.0
    u = (xx + yy) / s
    v = (xx - yy) / s
    lat = np.maximum(
        smooth(0.11, 0.02, np.abs(u - np.round(u))), smooth(0.11, 0.02, np.abs(v - np.round(v)))
    )
    ink = mix(ink, line, lat * 0.85)

    # the printed field: rounded rect inside the margin (print slightly off-centre, as real)
    mx, my = 0.068 * W + 1.5, 0.05 * H - 1.0
    field_sd = rounded_rect_sd(mx, my, W - mx + 1.5, H - my - 1.0, 0.032 * W)
    field = smooth(0.8, -0.8, field_sd)

    # brass double rule inside the field
    r1 = smooth(1.5, 0.4, np.abs(rounded_rect_sd(mx + 11, my + 11, W - mx - 9, H - my - 13, 0.02 * W)))
    r2 = smooth(0.9, 0.2, np.abs(rounded_rect_sd(mx + 17, my + 17, W - mx - 15, H - my - 19, 0.016 * W)))
    flake = smooth(0.80, 0.87, noise(rng, 2.5, power=1.3))  # ink skipped on rough stock
    ink = mix(ink, brass, np.maximum(r1, r2 * 0.8) * (1 - flake * 0.7))

    # centre medallion: a plain darker oval where the inline SVG motif sits
    med = smooth(1.2, -1.2, np.hypot((xx - W / 2) / (0.27 * W), (yy - H / 2) / (0.27 * W)) * 0.27 * W - 0.27 * W)
    ink = mix(ink, lac_dark * 0.85, med * 0.9)
    med_ring = smooth(1.4, 0.3, np.abs(np.hypot(xx - W / 2, yy - H / 2) - 0.27 * W - 4))
    ink = mix(ink, brass, med_ring * 0.75 * (1 - flake * 0.7))

    ink = ink * (0.94 + grain[..., None] * 0.10)
    return np.clip(mix(stock, ink, field), 0, 1)


stock = make_stock()
save("stock.webp", stock, quality=70)

VARIANTS = {
    "wear-1.webp": (31, [(0.86, 0.12, 0.20), (0.12, 0.93, 0.12)]),
    "wear-2.webp": (47, [(0.08, 0.30, 0.16), (0.78, 0.88, 0.22)]),
    "wear-3.webp": (63, [(0.55, 0.06, 0.15), (0.95, 0.62, 0.13), (0.06, 0.82, 0.09)]),
}
worst = None
for name, (seed, stains) in VARIANTS.items():
    rgb, a = make_wear(seed, stains)
    save(name, rgb, a, quality=60)
    comp = mix(stock, rgb, a)
    L = lum(comp)[D > 18]  # where print sits (the outer margin carries no text)
    # 2nd percentile of the stock luminance, i.e. the darkest stained paper behind text
    p = float(np.percentile(L, 2))
    worst = p if worst is None else min(worst, p)

back = make_back(stock)
save("back.webp", back, quality=70)

# Inks used on the face (PlayingCard): contrast vs the darkest 2% of the aged stock
INKS = {"ink": "#1f1b17", "rank red": "#b0141f", "deck red": "#9a1428", "prize": "#654813"}
for k, v in INKS.items():
    li = float(lum(hexrgb(v)))
    print(f"{k} {v}: {(worst + 0.05) / (li + 0.05):.1f}:1 vs darkest stock (L={worst:.3f})")

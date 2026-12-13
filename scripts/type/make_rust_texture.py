"""Generate the rust-and-blood lettering textures for the `display-rust` utility (docs/02).

Original, procedural work (no photos, no franchise artwork). Run with any Python that has
numpy + scipy + Pillow (WebP), e.g. the world pipeline venv:
    world/.venv/Scripts/python scripts/type/make_rust_texture.py
Writes public/images/type/rust-blood.webp and rust-iron.webp.

How the textures are used: `background-clip: text` paints them inside the glyphs, one tile
per line (`background-size: auto 1lh`, repeated). So
  - the tile is **seamless left-right** (spectral noise is periodic by construction);
  - its **vertical profile is the line box**: caps of the display face (Anton at
    line-height 0.92-1.0) run from ~3% to ~95% of the tile height, so the darker blood
    "pooling" is baked into the lower third and lands at the letter bottoms on every line;
  - **alpha holes are the wear**: transparent pits and scratches show the page through
    the letters (no mask-image, no SVG filter, nothing computed in the browser).
Deterministic (fixed seed). Keep each file to a few tens of KB.
"""
import pathlib
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

OUT = pathlib.Path(__file__).resolve().parents[2] / "public" / "images" / "type"
OUT.mkdir(parents=True, exist_ok=True)

W, H = 1280, 240  # aspect 5.33: one tile spans ~5 em of Anton caps per line
QUALITY = 62  # grunge hides WebP artefacts; keeps each file well under 50 KB
RNG = np.random.default_rng(2027)

fy = np.fft.fftfreq(H)[:, None] * H  # cycles per tile height
fx = np.fft.fftfreq(W)[None, :] * W  # cycles per tile width


def noise(scale_x, scale_y=None, power=2.0, seed=None):
    """Periodic fBm-like noise in [0,1]. scale = feature size in px (bigger = smoother).
    Anisotropic when scale_y != scale_x (vertical streaks: scale_y >> scale_x)."""
    rng = RNG if seed is None else np.random.default_rng(seed)
    scale_y = scale_x if scale_y is None else scale_y
    k = np.sqrt((fx / (W / scale_x)) ** 2 + (fy / (H / scale_y)) ** 2)
    amp = 1.0 / (1.0 + k**power)
    amp[0, 0] = 0
    spec = (rng.standard_normal((H, W)) + 1j * rng.standard_normal((H, W))) * amp
    n = np.real(np.fft.ifft2(spec))
    n = (n - n.mean()) / (n.std() + 1e-9)
    return np.clip(0.5 + n * 0.18, 0, 1)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def hexrgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


def mix(a, b, t):
    t = t[..., None] if np.ndim(t) == 2 else t
    return a * (1 - t) + b * t



def warp(n, dx, dy):
    """Sample n at (x + dx, y + dy), wrapping so the tile stays seamless."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    return map_coordinates(n, [yy + dy, xx + dx], order=1, mode="grid-wrap")


y = (np.arange(H)[:, None] / (H - 1)) * np.ones((1, W))

# Shared structure: both tones share the same metal so they read as one family.
wx = (noise(90, 70, seed=21) - 0.5) * 160  # domain warp: makes rust organic, not spotty
wy = (noise(90, 70, seed=22) - 0.5) * 90
broad = noise(300, 180, seed=11)  # large oxide clouds
blotch = warp(noise(120, 70, seed=12), wx, wy)  # rust continents with ragged coasts
fleck = noise(6, 6, power=1.5, seed=18)  # breaks the coasts up into flaking
streak = noise(7, 260, power=1.6, seed=13)  # vertical weeping streaks
grain = noise(1.4, 1.4, power=1.2, seed=14)  # fine grit
pit_n = warp(noise(3.0, 3.0, power=1.6, seed=15), wx * 0.04, wy * 0.04)  # paint chips
pit_mod = noise(140, 90, seed=16)  # where pitting clusters
edge_n = warp(noise(26, 20, seed=17), wx * 0.3, wy * 0.2)  # ragged edge of the pool

region = smooth(0.42, 0.68, noise(520, 240, seed=19))  # rust gathers in a few places
rust_m = smooth(0.56, 0.63, blotch + (fleck - 0.5) * 0.25) * region  # rust coverage 0..1
rust_core = smooth(0.63, 0.70, blotch + (fleck - 0.5) * 0.2) * region  # thick, dark rust
wick = smooth(0.60, 0.78, noise(16, 90, power=1.8, seed=20))  # blood creeping up
weep = smooth(0.58, 0.80, streak)  # streaks running down

# Blood pooling at the letter bottoms: a ragged tide line around 70% of the line box that
# wicks higher along the streaks, solid from ~88% down.
tide = 0.78 + (edge_n - 0.5) * 0.14 - wick * 0.10
pool = smooth(tide - 0.015, tide + 0.05, y)
pool = np.clip(pool * (0.75 + 0.25 * smooth(0.80, 0.95, y)), 0, 1)

# Wear: alpha holes. Chips cluster in a few worn zones (pit_mod) and stay sparse (~3% of
# the area), more of them in the thick rust; a few thin scratches.
pits = smooth(0.84, 0.89, pit_n + smooth(0.45, 0.75, pit_mod) * 0.16 + rust_core * 0.05)
xx = np.arange(W)[None, :] * np.ones((H, 1))
scratch = np.zeros((H, W), np.float32)
for _ in range(6):
    x0, slope = RNG.uniform(0, W), RNG.uniform(-0.35, 0.35)
    y0, y1 = sorted(RNG.uniform(0.05, 0.95, 2) * H)
    rows = np.arange(H)[:, None]
    line_x = (x0 + slope * rows) % W
    d = np.minimum(np.abs(xx - line_x), W - np.abs(xx - line_x))
    inside = (rows >= y0) & (rows <= y1)
    scratch = np.maximum(scratch, (d < 1.0) * inside * RNG.uniform(0.5, 0.85))
wear = np.clip(pits + scratch, 0, 1)
alpha_base = 1 - wear * 0.95


def blood():
    """Blood-red enamel over rusting steel; darker, wetter red pooled at the bottom."""
    deep = hexrgb("#b5162b")  # oxide red (kept bright enough for 3:1 on black)
    red = hexrgb("#dc1f36")  # a shade above blood-500 so the ink keeps 3:1
    hot = hexrgb("#f04a50")  # lit top of fresh paint
    rust = hexrgb("#c45a26")  # rust orange
    brown = hexrgb("#8f3d1c")  # thick, dried rust
    pool_c = hexrgb("#a00d25")  # blood-700, pooled
    c = mix(deep, red, smooth(0.30, 0.70, broad))
    c = mix(c, hot, smooth(0.55, 0.85, broad) * 0.5 * smooth(0.6, 0.0, y))
    c = mix(c, rust, rust_m * 0.6)
    c = mix(c, brown, rust_core * 0.5)
    c = mix(c, brown, weep * 0.35 * (1 - y * 0.5))
    c = mix(c, pool_c, pool * 0.85)
    c = c * (0.88 + grain[..., None] * 0.24)
    return c


def iron():
    """Worn bone-white enamel, rust blooming through and weeping down, blood at the base."""
    bone = hexrgb("#ece7df")  # worn enamel, near paper-100
    ash = hexrgb("#cdc5ba")  # dulled enamel
    stain = hexrgb("#c58a5c")  # light rust bloom
    rust = hexrgb("#a64b22")  # rust weeping
    wet = hexrgb("#b0142c")  # pooled blood: deep and saturated, never a pastel pink
    dry = hexrgb("#8e1022")
    c = mix(ash, bone, smooth(0.30, 0.72, broad))
    c = mix(c, stain, rust_m * 0.5)
    c = mix(c, rust, rust_core * 0.55)
    c = mix(c, rust, weep * (0.45 - 0.35 * y) * 0.7)
    # wet and bright at the tide line, darker and drier where it has settled
    blood_c = mix(wet, dry, smooth(0.30, 0.70, broad) * 0.6 + smooth(0.84, 1.0, y) * 0.4)
    c = mix(c, blood_c, pool * 0.92)
    c = c * (0.94 + grain[..., None] * 0.10)
    return c


def lum(rgb):
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    return lin @ np.array([0.2126, 0.7152, 0.0722], np.float32)


for name, fn in (("rust-blood", blood), ("rust-iron", iron)):
    rgb = np.clip(fn(), 0, 1)
    a = alpha_base
    img = np.dstack([rgb, a[..., None]])
    out = OUT / f"{name}.webp"
    Image.fromarray((img * 255 + 0.5).astype(np.uint8), "RGBA").save(
        out, "WEBP", quality=QUALITY, alpha_quality=50, method=6
    )
    # contrast against true black over the opaque area (WCAG: large text needs 3:1)
    L = lum(rgb)
    ratio = (L + 0.05) / 0.05
    opaque = a > 0.5
    print(
        f"{name}: {out.stat().st_size / 1024:.1f} KB, "
        f"median {np.median(ratio[opaque]):.1f}:1 vs #000, "
        f"{(ratio[opaque] < 3).mean() * 100:.1f}% of ink under 3:1, "
        f"holes {(a < 0.5).mean() * 100:.1f}%"
    )

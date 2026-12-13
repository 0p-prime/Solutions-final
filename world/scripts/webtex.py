"""Web-chunk textures: per-map WebP settings for crossing.glb (build_city.py --chunk).

The source PNGs in data/tex/ stay as they are (the full city build uses them). For the web
chunk each map gets the cheapest encoding that still looks the same from the intro camera:
  * flat procedural maps (facade ORM and normal, the sign albedo) compress far better
    lossless than lossy, and come out exact;
  * the ground, pavement and asphalt tiles are seen at grazing angles where mipmaps average
    them, so they ship at half size;
  * Ground and Pavement keep only their roughness (the ORM's G): AO is ~1 and metal is 0 in
    the source, so those become plain factors (gltfw Mat ao=False). Asphalt drops its map:
    the site renders it with one even wet roughness (components/three/City.tsx).
Output: data/tex/web/<name>.<settings>.webp, rebuilt when the source PNG is newer.
"""
from PIL import Image
from common import PROC

TEX = PROC.parent / "tex"; WEB = TEX / "web"
# name: (source png, channel or None, max size or None, "lossless" or webp quality)
SPEC = {
    "facade_base": ("facade_base", None, None, 80),
    "facade_emissive": ("facade_emissive", None, None, 80),
    "facade_orm": ("facade_orm", None, None, "lossless"),
    "facade_normal": ("facade_normal", None, None, "lossless"),
    "sign_base": ("sign_base", None, None, "lossless"),
    "sign_emissive": ("sign_emissive", None, None, 80),
    "screen_base": ("screen_base", None, None, 80),
    "screen_emissive": ("screen_emissive", None, None, 80),
    "ground_base": ("ground_base", None, 512, 80),
    "ground_rough": ("ground_orm", "G", 256, 80),
    "pavement_base": ("pavement_base", None, 512, 80),
    "pavement_rough": ("pavement_orm", "G", 256, 80),
    "asphalt_base": ("asphalt_base", None, 512, 80),
}


def web_tex(name):
    src, ch, size, q = SPEC[name]
    tag = f"{ch or 'rgb'}-{size or 'full'}-{q}"                    # the settings are part of the cache name
    s = TEX / f"{src}.png"; d = WEB / f"{name}.{tag}.webp"
    if d.exists() and d.stat().st_mtime >= s.stat().st_mtime: return str(d)
    WEB.mkdir(exist_ok=True)
    im = Image.open(s).convert("RGB")
    if ch:                                  # roughness-only: G in every channel (glTF reads G)
        g = im.getchannel(ch); im = Image.merge("RGB", (g, g, g))
    if size and max(im.size) > size:
        k = size / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    if q == "lossless": im.save(d, "WEBP", lossless=True, quality=100, method=6)
    else: im.save(d, "WEBP", quality=q, method=6)
    return str(d)

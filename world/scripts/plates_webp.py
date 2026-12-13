"""assets-src/plates/plate-*/keyart-* PNG -> public/images/intro/*.webp with tuned quality and lossy alpha (lite plates <= 1.5 MB total)."""
import sys
from pathlib import Path
from PIL import Image
root = Path(__file__).resolve().parents[2]; src = root / "assets-src/plates"; dst = root / "public/images/intro"
Q = {"far": (75, 70), "mid": (78, 75), "near": (78, 75), "keyart": (82, 80)}
tot = 0
for f in sorted(src.glob("*.png")):
    n = f.stem
    if not (n.startswith("plate-") or n.startswith("keyart-")): continue
    k = n.split("-")[1] if n.startswith("plate-") else "keyart"; q, aq = Q[k]
    im = Image.open(f); im.save(dst / (n + ".webp"), "WEBP", quality=q, alpha_quality=aq, method=6)
    s = (dst / (n + ".webp")).stat().st_size; tot += s; print(n, s)
print("plates+keyart total", tot)

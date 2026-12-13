"""Cinematic post: bloom + vignette + grain. usage: post.py in.png out.png [bloom]"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
src, dst = sys.argv[1], sys.argv[2]; k = float(sys.argv[3]) if len(sys.argv) > 3 else 0.9
im = np.asarray(Image.open(src).convert("RGB"), np.float32) / 255.0; h, w, _ = im.shape
lin = im ** 2.2; lum = lin.max(2, keepdims=True); bright = lin * np.clip((lum - 0.35) / 0.65, 0, 1)
bl = sum(gaussian_filter(bright, (s * w / 1920, s * w / 1920, 0)) * wt for s, wt in ((3, .5), (9, .35), (28, .25), (70, .15)))
out = lin + bl * k * 0.9
yy, xx = np.mgrid[0:h, 0:w]; v = 1 - 0.38 * (((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2) / 2
out = out * v[..., None]
out = np.clip(out, 0, 1.6); out = out / (1 + 0.12 * np.maximum(out - 0.8, 0))
out = out ** (1 / 2.2) + np.random.default_rng(1).normal(0, 0.006, im.shape)
Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(dst)

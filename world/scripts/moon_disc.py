"""NASA SVS/LRO moon map (public domain) -> orthographic near-side disc, grayscale albedo for the moon shader."""
import numpy as np
from PIL import Image
from common import *
src = Image.open(PROC.parent / "moon" / "lroc_color_poles_1k.jpg").convert("L"); a = np.asarray(src, np.float32) / 255.0; H, W = a.shape
N = 1536; y, x = np.mgrid[0:N, 0:N]; u = (x + .5) / N * 2 - 1; v = 1 - (y + .5) / N * 2; r2 = u * u + v * v; m = r2 < 1
z = np.sqrt(np.clip(1 - r2, 0, 1)); lat = np.arcsin(np.clip(v, -1, 1)); lon = np.arctan2(u, z)
px = ((lon / (2 * np.pi) + 0.5) * W) % W; py = (0.5 - lat / np.pi) * H
from scipy.ndimage import map_coordinates
d = map_coordinates(a, [py, px], order=3, mode="wrap")
d = np.clip((d - d.min()) / (np.percentile(d, 99.5) - d.min()), 0, 1) ** 0.9
rng = np.random.default_rng(3); from scipy.ndimage import gaussian_filter
d = np.clip(d + 0.05 * (gaussian_filter(rng.standard_normal((N, N)), 1.5) * 6), 0, 1)
out = np.where(m, d, 0.0); Image.fromarray((out * 255).astype(np.uint8)).save(PROC.parent / "tex" / "moon_disc.png"); print("moon disc ok", H, W)

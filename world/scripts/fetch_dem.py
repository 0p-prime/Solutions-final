"""Stage 3a: SRTM30m grid from OpenTopoData (cached), filtered toward bare earth."""
import json, time, requests, numpy as np
from scipy.ndimage import percentile_filter, gaussian_filter
from common import *
g = CFG["elevation"]["grid_m"]
n = int(round(CFG["box_m"] / g)) + 1
xs = np.linspace(-HALF, HALF, n); ys = np.linspace(-HALF, HALF, n)
cache = RAW / "srtm_points.json"
store = json.load(open(cache)) if cache.exists() else {}
pts = [(i, j) for j in range(n) for i in range(n)]
def key(i, j): return f"{i},{j}"
todo = [p for p in pts if key(*p) not in store]
B = CFG["elevation"]["batch"]
for k in range(0, len(todo), B):
    batch = todo[k:k+B]
    locs = []
    for i, j in batch:
        lon, lat = to_lonlat(xs[i], ys[j]); locs.append(f"{lat:.6f},{lon:.6f}")
    for attempt in range(6):
        r = requests.post(CFG["elevation"]["url"], json={"locations": "|".join(locs), "interpolation": "bilinear"},
                          headers={"User-Agent": CFG["overpass"]["user_agent"]}, timeout=60)
        if r.status_code == 200: break
        print("dem", r.status_code); time.sleep(5 * (attempt + 1))
    else: raise SystemExit("dem failed")
    for (i, j), res in zip(batch, r.json()["results"]):
        store[key(i, j)] = res["elevation"]
    json.dump(store, open(cache, "w")); print(k + len(batch), "/", len(todo)); time.sleep(CFG["elevation"]["delay_s"])
raw = np.array([[store[key(i, j)] if store[key(i, j)] is not None else np.nan for i in range(n)] for j in range(n)], float)
if np.isnan(raw).any(): raw[np.isnan(raw)] = np.nanmedian(raw)
w = CFG["elevation"]["filter_window_cells"]
low = percentile_filter(raw, CFG["elevation"]["filter_percentile"], size=w, mode="nearest")
ground = np.minimum(gaussian_filter(low, 1.0), raw)
np.savez(PROC / "dem.npz", xs=xs, ys=ys, raw=raw, ground=ground)
print("raw range", raw.min(), raw.max(), "ground range", ground.min(), ground.max(), "grid", raw.shape)

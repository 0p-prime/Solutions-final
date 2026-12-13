"""Stage 5: preview.png (top-down) and preview_3d.png (extruded clay view). Optional argv: azim elev name."""
import json, sys, shutil, numpy as np, matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
from shapely.geometry import shape
from common import *
def load(n):
    f = RAW / f"{n}.geojson"
    return json.load(open(f))["features"] if f.exists() else []
B = json.load(open(PROC / "buildings_height.geojson"))["features"]
def polys(feats):
    out = []
    for f in feats:
        g = shape(f["geometry"])
        for p in ([g] if g.geom_type == "Polygon" else list(getattr(g, "geoms", []))):
            if p.geom_type == "Polygon": out.append(p)
    return out
def lines(feats):
    out = []
    for f in feats:
        g = f["geometry"]
        if g["type"] == "LineString": out.append(g["coordinates"])
    return out
ROADW = {"motorway": 14, "trunk": 14, "primary": 12, "secondary": 9, "tertiary": 7, "residential": 5, "service": 3}
def road_w(p):
    try: return float(str(p.get("width", "")).split()[0])
    except: pass
    if p.get("lanes"):
        try: return float(p["lanes"]) * 3.5
        except: pass
    return ROADW.get(p.get("highway"), 2 if p.get("highway") in ("footway", "path", "pedestrian", "steps", "cycleway") else 4)
roads = [f for f in load("roads") if f["geometry"]["type"] == "LineString"]
rails = [f for f in load("railways") if f["geometry"]["type"] == "LineString"]
water = load("water"); parks = load("parks"); trees = [f["geometry"]["coordinates"] for f in load("trees")]
# ---- top-down
fig, ax = plt.subplots(figsize=(14, 14), dpi=110); ax.set_facecolor("#14161c")
ax.add_collection(PolyCollection([np.array(p.exterior.coords) for p in polys(parks)], fc="#2c5a34", ec="none"))
ax.add_collection(PolyCollection([np.array(p.exterior.coords) for p in polys(water)], fc="#2a5f9a", ec="none"))
for f in water:
    if f["geometry"]["type"] == "LineString": ax.plot(*zip(*f["geometry"]["coordinates"]), c="#2a5f9a", lw=2)
for f in roads:
    xs, ys = zip(*f["geometry"]["coordinates"]); ax.plot(xs, ys, c="#9aa0aa", lw=max(0.4, road_w(f["properties"]) * 0.18), solid_capstyle="butt", zorder=2)
for f in rails:
    xs, ys = zip(*f["geometry"]["coordinates"]); ax.plot(xs, ys, c="#e8c040" if f["properties"].get("tunnel") != "yes" else "#6a5a20", lw=1.4, ls="-" if f["properties"].get("tunnel") != "yes" else ":", zorder=3)
hp = [(p, f["properties"]["height"]) for f in B for p in polys([f])]
pc = PolyCollection([np.array(p.exterior.coords) for p, _ in hp], array=np.array([h for _, h in hp]), cmap="inferno", ec="none", zorder=4)
pc.set_clim(3, 100); ax.add_collection(pc); fig.colorbar(pc, ax=ax, shrink=0.6, label="building height (m)")
if trees: ax.scatter(*zip(*trees), s=3, c="#6fdc6f", zorder=5)
ax.plot(0, 0, "c+", ms=18, zorder=9); ax.set_xlim(-HALF, HALF); ax.set_ylim(-HALF, HALF); ax.set_aspect("equal")
ax.set_title("Shibuya 1.6 km box: footprints by height, roads (grey), rail (yellow), water, parks. + = Scramble Crossing. North up")
fig.savefig(PROC / "preview.png", bbox_inches="tight"); plt.close(fig)
# ---- 3D clay view
def view3d(azim, elev, name, half=700):
    d = np.load(PROC / "dem.npz"); from scipy.interpolate import RegularGridInterpolator
    fig = plt.figure(figsize=(16, 9), dpi=110, facecolor="#0b0b12"); ax = fig.add_subplot(111, projection="3d", facecolor="#0b0b12")
    gx, gy = np.meshgrid(d["xs"], d["ys"])
    faces, cols = [], []
    gz = d["ground"]; m = (abs(gx) <= half + 30) & (abs(gy) <= half + 30)
    for j in range(gz.shape[0] - 1):
        for i in range(gz.shape[1] - 1):
            if not m[j, i]: continue
            faces.append([(gx[j, i], gy[j, i], gz[j, i] - 0.5), (gx[j, i+1], gy[j, i+1], gz[j, i+1] - 0.5), (gx[j+1, i+1], gy[j+1, i+1], gz[j+1, i+1] - 0.5), (gx[j+1, i], gy[j+1, i], gz[j+1, i] - 0.5)])
            cols.append("#1c1e24")
    L = np.array([0.4, -0.5, 0.75]); L /= np.linalg.norm(L)
    cm = plt.get_cmap("bone")
    for f in B:
        pr = f["properties"]; z0 = pr["base_z"] + pr["min_height"]; z1 = pr["base_z"] + pr["height"]
        if z1 <= z0: continue
        shade = 0.35 + 0.5 * min(pr["height"], 120) / 120
        for p in polys([f]):
            c = np.array(p.exterior.coords)
            if abs(c[:, 0]).max() > half or abs(c[:, 1]).max() > half: continue
            for a, b in zip(c[:-1], c[1:]):
                faces.append([(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)])
                nx, ny = b[1] - a[1], -(b[0] - a[0]); n = np.hypot(nx, ny) or 1
                lam = 0.55 + 0.45 * abs((nx * L[0] + ny * L[1]) / n)
                cols.append(cm(min(0.95, shade * lam)))
            faces.append([(x, y, z1) for x, y in c]); cols.append(cm(min(0.97, shade + 0.12)))
    ax.add_collection3d(Poly3DCollection(faces, facecolors=cols, edgecolors="none", zsort="average"))
    for f in roads:
        xs, ys = zip(*f["geometry"]["coordinates"]); ax.plot(xs, ys, np.interp(0, [0, 1], [0, 0]) + 0.0 * np.array(xs) + 38, c="#6a6f7a", lw=0.5) if False else None
    ax.view_init(elev=elev, azim=azim); ax.set_xlim(-half, half); ax.set_ylim(-half, half); ax.set_zlim(0, 300); ax.set_box_aspect((1, 1, 300 / (2 * half) * 1.8))
    ax.set_axis_off(); ax.set_title(f"clay view azim={azim} elev={elev}", color="w")
    fig.savefig(PROC / name, bbox_inches="tight", facecolor=fig.get_facecolor()); plt.close(fig)
if len(sys.argv) > 3: view3d(float(sys.argv[1]), float(sys.argv[2]), sys.argv[3])
else:
    view3d(-45, 30, "preview_3d.png")
print("done")

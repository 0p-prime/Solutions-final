"""Stages 3b+4: ground under footprints, building heights with source tracking."""
import json, re, zlib, numpy as np
from collections import Counter
from shapely.geometry import shape, Point
from shapely.strtree import STRtree
from scipy.interpolate import RegularGridInterpolator
from common import *
H = CFG["heights"]
d = np.load(PROC / "dem.npz")
interp = RegularGridInterpolator((d["ys"], d["xs"]), d["ground"], bounds_error=False, fill_value=None)
def ground_at(x, y): return float(interp([[y, x]])[0])
def num(v):
    if v is None: return None
    m = re.match(r"\s*([0-9]+(?:\.[0-9]+)?)", str(v).replace(",", "."))
    return float(m.group(1)) if m else None
fc = json.load(open(RAW / "buildings.geojson"))
items = []
for f in fc["features"]:
    g = shape(f["geometry"])
    if g.is_empty or g.geom_type not in ("Polygon", "MultiPolygon"): continue
    if not g.is_valid: g = g.buffer(0)
    items.append((f["properties"], g))
print("footprints", len(items))
recs = []
for p, g in items:
    h = num(p.get("height")); lv = num(p.get("building:levels")); rl = num(p.get("roof:levels")) or 0
    src = None; height = None
    if h and h > 0: height, src = h, "tag_height"
    elif lv and lv > 0: height, src = (lv + rl) * H["level_m"], "tag_levels"
    recs.append(dict(p=p, g=g, h=height, src=src, area=g.area))
# small buildings
for r in recs:
    if r["src"] is None and r["area"] < H["small_area_m2"]:
        rng = np.random.default_rng(CFG["seed"] + zlib.crc32(r["p"]["osm_id"].encode()))
        r["h"], r["src"] = float(rng.uniform(*H["small_height_range"])), "small"
known = [(r["g"].centroid, r["h"]) for r in recs if r["src"] in ("tag_height", "tag_levels")]
kc = np.array([[c.x, c.y] for c, _ in known]); kh = np.array([h for _, h in known])
global_med = float(np.median(kh)) if len(kh) else 15.0
for r in recs:
    if r["src"] is None:
        c = r["g"].centroid; dist = np.hypot(kc[:, 0] - c.x, kc[:, 1] - c.y)
        near = kh[dist <= H["neighbour_radius_m"]]
        base = float(np.median(near)) if len(near) >= H["neighbour_min_count"] else global_med
        rng = np.random.default_rng(CFG["seed"] + zlib.crc32(r["p"]["osm_id"].encode()))
        r["h"] = base * float(rng.uniform(0.75, 1.35)); r["src"] = "estimated"
out = []
for r in recs:
    p, g = r["p"], r["g"]
    polys = [g] if g.geom_type == "Polygon" else list(g.geoms)
    zs = []
    for pg in polys:
        pts = list(pg.exterior.coords)[::1] + [(pg.centroid.x, pg.centroid.y)]
        zs += [ground_at(x, y) for x, y in pts]
    base = min(zs)
    mn = num(p.get("min_height")) or ((num(p.get("building:min_level")) or 0) * H["level_m"])
    part = "building:part" in p and "building" not in p
    out.append({"type": "Feature", "geometry": json.loads(json.dumps(r["g"].__geo_interface__)),
                "properties": {"id": p["osm_id"], "name": p.get("name"), "height": round(r["h"], 2), "min_height": round(mn, 2),
                               "base_z": round(base, 2), "area": round(r["area"], 1), "source": r["src"], "part": part,
                               "roof_shape": p.get("roof:shape"), "colour": p.get("building:colour") or p.get("colour")}})
json.dump({"type": "FeatureCollection", "features": out}, open(PROC / "buildings_height.geojson", "w"))
cnt = Counter(o["properties"]["source"] for o in out)
hs = np.array([o["properties"]["height"] for o in out])
lines = ["Height-source report", f"total footprints: {len(out)}",
         f"  OSM height tag:        {cnt['tag_height']}", f"  building:levels x {H['level_m']}: {cnt['tag_levels']}",
         f"  small (<{H['small_area_m2']} m2):   {cnt['small']}", f"  estimated from neighbours/median: {cnt['estimated']}",
         f"  building:part features: {sum(o['properties']['part'] for o in out)}",
         f"  with min_height>0: {sum(o['properties']['min_height']>0 for o in out)}",
         f"known-height median (all): {global_med:.1f} m", f"height min/median/p95/max: {hs.min():.1f} / {np.median(hs):.1f} / {np.percentile(hs,95):.1f} / {hs.max():.1f} m"]
tall = sorted(out, key=lambda o: -o["properties"]["height"])[:10]
lines.append("tallest: " + "; ".join(f"{t['properties']['name'] or t['properties']['id']} {t['properties']['height']:.0f}m ({t['properties']['source']})" for t in tall))
open(PROC / "height_report.txt", "w", encoding="utf-8").write("\n".join(lines)); print("\n".join(lines))

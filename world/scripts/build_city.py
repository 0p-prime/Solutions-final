"""Stage 6+8a: build the realistic Shibuya as GLB files (inner zone + 400 m outer tiles). Output: data/glb/*.glb (unoptimised)."""
import json, zlib, math, sys, numpy as np, shapely
from shapely.geometry import shape, Point, LineString, Polygon, MultiPolygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from scipy.interpolate import RectBivariateSpline
from geo import *
from gltfw import Mat, Buf, write_glb
from chunk import Chunk
TEX = PROC.parent / "tex"; GLB = PROC.parent / "glb"; GLB.mkdir(exist_ok=True)
SEED = CFG["seed"]
dem = np.load(PROC / "dem.npz"); spl = RectBivariateSpline(dem["ys"], dem["xs"], dem["ground"], kx=3, ky=3)
def gz(x, y): return spl.ev(np.clip(y, -HALF, HALF), np.clip(x, -HALF, HALF))
G0 = float(gz(0.0, 0.0))
def Z(x, y): return gz(x, y) - G0
def rngf(key): return np.random.default_rng(SEED ^ zlib.crc32(str(key).encode()))
W = Scene()
def load(n): return json.load(open(RAW / f"{n}.geojson"))["features"]
bfeats = json.load(open(PROC / "buildings_height.geojson"))["features"]
roads, rails, waters, parks, trees_osm = load("roads"), load("railways"), load("water"), load("parks"), load("trees")
ROWS_ATLAS = 24
INNER_R, TALL_H, TALL_R = 300, 75, 480

# ---------------------------------------------------------------- orientation: tower cluster direction -> -Z
tw = [(shape(f["geometry"]).centroid, f["properties"]["height"]) for f in bfeats if f["properties"]["height"] >= 100 and f["properties"]["source"] == "tag_height"]
vx = sum(c.x * h ** 2 for c, h in tw) / sum(h ** 2 for _, h in tw); vy = sum(c.y * h ** 2 for c, h in tw) / sum(h ** 2 for _, h in tw)
ALPHA = math.pi / 2 - math.atan2(vy, vx)
print(f"tower cluster centre E{vx:.0f} N{vy:.0f} bearing {math.degrees(math.atan2(vx, vy)) % 360:.0f} deg; rotate {math.degrees(ALPHA):.0f} deg")
CA, SA = math.cos(ALPHA), math.sin(ALPHA)
CH = Chunk(CFG["web_chunk"], CA, SA) if "--chunk" in sys.argv else None   # web chunk mode (see chunk.py)
def to_site(P):
    P = np.asarray(P, np.float32); e = P[:, 0] * CA - P[:, 1] * SA; n = P[:, 0] * SA + P[:, 1] * CA
    return np.column_stack([e, P[:, 2], -n]).astype(np.float32)
def to_site_dir(N):
    N = np.asarray(N, np.float32); e = N[:, 0] * CA - N[:, 1] * SA; n = N[:, 0] * SA + N[:, 1] * CA
    return np.column_stack([e, N[:, 2], -n]).astype(np.float32)

# ---------------------------------------------------------------- materials
def T(n): return str(TEX / n)
MATS = {
 "Facade": Mat("Facade", base=T("facade_base.png"), orm=T("facade_orm.png"), normal=T("facade_normal.png"), emis=T("facade_emissive.png"), emissive=(1, 1, 1), estrength=1.2),
 "Roof": Mat("Roof", color=(0.20, 0.20, 0.22, 1), rough=0.92), "RoofProps": Mat("RoofProps", color=(0.55, 0.55, 0.57, 1), rough=0.6, metal=0.3),
 "Concrete": Mat("Concrete", color=(0.34, 0.34, 0.35, 1), rough=0.9),
 "Ground": Mat("Ground", base=T("ground_base.png"), orm=T("ground_orm.png")),
 "Asphalt": Mat("Asphalt", base=T("asphalt_base.png"), orm=T("asphalt_orm.png")),
 "Pavement": Mat("Pavement", base=T("pavement_base.png"), orm=T("pavement_orm.png")),
 "Paint": Mat("Paint", color=(0.88, 0.88, 0.85, 1), rough=0.5),
 "Sign": Mat("Sign", base=T("sign_base.png"), emis=T("sign_emissive.png"), emissive=(1, 1, 1), estrength=3.0, rough=0.5),
 "Screen": Mat("Screen", base=T("screen_base.png"), emis=T("screen_emissive.png"), emissive=(1, 1, 1), estrength=0.9, rough=0.3),
 "Lamp": Mat("Lamp", color=(1, 0.85, 0.6, 1), emissive=(1, 0.78, 0.45), estrength=6.0),
 "SignalRed": Mat("SignalRed", color=(1, 0.1, 0.05, 1), emissive=(1, 0.05, 0.02), estrength=6.0),
 "SignalGreen": Mat("SignalGreen", color=(0.1, 1, 0.5, 1), emissive=(0.05, 1, 0.4), estrength=6.0),
 "Metal": Mat("Metal", color=(0.12, 0.12, 0.13, 1), metal=0.8, rough=0.45),
 "RailMetal": Mat("RailMetal", color=(0.5, 0.5, 0.52, 1), metal=0.9, rough=0.35),
 "Ballast": Mat("Ballast", color=(0.16, 0.15, 0.15, 1), rough=0.95),
 "Foliage": Mat("Foliage", color=(1, 1, 1, 1), rough=0.9), "Water": Mat("Water", color=(0.02, 0.05, 0.09, 1), rough=0.05),
 "Beacon": Mat("Beacon", color=(1, 0.1, 0.05, 1), emissive=(1, 0.05, 0.03), estrength=8.0),
 # outer tiles: untextured in the GLB; the site assigns the shared atlas (see manifest.json)
 "OuterFacade": Mat("OuterFacade", color=(1, 1, 1, 1), rough=0.55), "OuterRoof": Mat("OuterRoof", color=(0.16, 0.16, 0.18, 1), rough=0.9),
 "OuterGround": Mat("OuterGround", color=(0.17, 0.17, 0.18, 1), rough=0.85), "OuterRoad": Mat("OuterRoad", color=(0.07, 0.07, 0.08, 1), rough=0.4),
}
if CH:   # web chunk: WebP chosen per map, dead maps dropped (webtex.py); names and looks as above
    from webtex import web_tex as wt
    MATS.update({
     "Facade": Mat("Facade", base=wt("facade_base"), orm=wt("facade_orm"), normal=wt("facade_normal"), emis=wt("facade_emissive"), emissive=(1, 1, 1), estrength=1.2),
     "Ground": Mat("Ground", base=wt("ground_base"), orm=wt("ground_rough"), ao=False),
     "Asphalt": Mat("Asphalt", base=wt("asphalt_base"), rough=0.3),        # the site's even wet sheen (City.tsx)
     "Pavement": Mat("Pavement", base=wt("pavement_base"), orm=wt("pavement_rough"), ao=False),
     "Sign": Mat("Sign", base=wt("sign_base"), emis=wt("sign_emissive"), emissive=(1, 1, 1), estrength=3.0, rough=0.5),
     "Screen": Mat("Screen", base=wt("screen_base"), emis=wt("screen_emissive"), emissive=(1, 1, 1), estrength=0.9, rough=0.3),
    })

# ---------------------------------------------------------------- terrain
park_u = unary_union([shape(f["geometry"]) for f in parks if f["geometry"]["type"] in ("Polygon", "MultiPolygon")])
water_u = unary_union([shape(f["geometry"]) for f in waters if f["geometry"]["type"] in ("Polygon", "MultiPolygon")])
def ground_cells(x0, x1, y0, y1, step, skip_inside=None, zoff=0.0, skip_outside=None):
    xs = np.arange(x0, x1 + step, step); ys = np.arange(y0, y1 + step, step); X, Y = np.meshgrid(xs, ys)
    Zg = Z(X, Y) + zoff; col = np.full(X.shape + (3,), 0.95, np.float32)
    if not park_u.is_empty: col[shapely.contains_xy(park_u, X, Y)] = (0.30, 0.55, 0.26)
    if not water_u.is_empty: col[shapely.contains_xy(water_u, X, Y)] = (0.05, 0.1, 0.18)
    gy, gx = np.gradient(Zg, step); Nn = np.stack([-gx, -gy, np.ones_like(gx)], -1); Nn /= np.linalg.norm(Nn, axis=-1, keepdims=True)
    ny, nx = X.shape; P = np.stack([X, Y, Zg], -1).reshape(-1, 3); idx = np.arange(ny * nx).reshape(ny, nx)
    cx = X[:-1, :-1] + step / 2; cy = Y[:-1, :-1] + step / 2; r = np.hypot(cx, cy); keep = np.ones(r.shape, bool)
    if skip_inside is not None: keep &= r >= skip_inside
    if skip_outside is not None: keep &= r < skip_outside
    a, b, c, d = idx[:-1, :-1][keep], idx[:-1, 1:][keep], idx[1:, 1:][keep], idx[1:, :-1][keep]
    return P, Nn.reshape(-1, 3), P[:, :2] / 8.0, col.reshape(-1, 3), np.stack([a, b, c, a, c, d], -1).ravel()
def add_ground():
    P, N, UV, C, I = ground_cells(-340, 340, -340, 340, 4.0, skip_outside=340)
    W.B("inner", "Ground", "Ground").add(P, N, UV, C, I)
    for i in range(NT):
        for j in range(NT):
            x0, y0 = -HALF + i * TILE, -HALF + j * TILE
            P, N, UV, C, I = ground_cells(x0, x0 + TILE, y0, y0 + TILE, 10.0, skip_inside=R_IN - 5, zoff=-0.4)
            if len(I): W.B(f"o_{i}_{j}", "Ground", "OuterGround").add(P, N, None, C * 0.5, I)

# ---------------------------------------------------------------- ribbons (roads, sidewalks, rails)
def qidx(n): return (np.arange(n)[:, None] * 4 + np.array([0, 1, 2, 0, 2, 3])[None]).ravel()
def add_quads(buf, Q, col):
    """Q: (n,4,3) quads, normals from geometry."""
    n = len(Q); Qf = Q.reshape(-1, 3); nn = np.cross(Q[:, 1] - Q[:, 0], Q[:, 3] - Q[:, 0]); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
    buf.add(Qf, np.repeat(nn, 4, 0), None, col, qidx(n))
def ribbon(pts, width, zoff, node, mat_in, mat_out, col=(1, 1, 1), step=8.0, uv=8.0, thick=0.0, inner_only=False, side_mat=None):
    ra = ribbon_arrays(pts, width, step)
    if ra is None: return None
    c, nrm, s = ra; hw = width / 2
    zo = zoff(c[:, 0], c[:, 1]) if callable(zoff) else np.full(len(c), zoff)
    zc = Z(c[:, 0], c[:, 1]) + zo
    L = np.column_stack([c + nrm * hw, zc]); R_ = np.column_stack([c - nrm * hw, zc])
    mid = (c[:-1] + c[1:]) / 2; zones = zones_of(mid[:, 0], mid[:, 1])
    P = np.stack([R_[:-1], R_[1:], L[1:], L[:-1]], 1)                  # (m,4,3) CCW from above
    for z in set(zones):
        k = zones == z
        if inner_only and z != "inner": continue
        mat = mat_in if z == "inner" else mat_out
        if mat is None: continue
        Pk = P[k].reshape(-1, 3)
        W.B(z, node, mat).add(Pk, np.tile([0, 0, 1], (len(Pk), 1)), (Pk[:, :2] / uv) if z == "inner" else None, col, qidx(len(Pk) // 4))
        if thick > 0:
            Pt = P[k]; Ri, Ri1, Li1, Li = Pt[:, 0], Pt[:, 1], Pt[:, 2], Pt[:, 3]; dn = np.array([0, 0, thick])
            sb = W.B(z, "Structures", (side_mat or mat) if z == "inner" else "OuterRoad")
            add_quads(sb, np.stack([Li, Li1, Li1 - dn, Li - dn], 1), (0.5, 0.5, 0.5))
            add_quads(sb, np.stack([Ri - dn, Ri1 - dn, Ri1, Ri], 1), (0.5, 0.5, 0.5))
            add_quads(sb, np.stack([Li - dn, Li1 - dn, Ri1 - dn, Ri - dn], 1), (0.35, 0.35, 0.35))
    return c, zc

def pillars(pts, every, dz, thick):
    ra = ribbon_arrays(pts, 1, every)
    if ra is None: return
    for x, y in ra[0][1:-1]:
        zt = float(Z(x, y)) + dz - thick; zb = float(Z(x, y)) - 0.5
        if zt - zb > 1.5:
            z = zone_of(x, y); add_box(W.B(z, "Structures", "Concrete" if z == "inner" else "OuterRoad"), x, y, zb, 1.6, 1.6, zt - zb, 0, (0.55, 0.55, 0.55))

def road_w(p):
    try: return float(str(p.get("width", "")).split()[0])
    except Exception: pass
    if p.get("lanes"):
        try: return float(p["lanes"]) * 3.4 + 0.6
        except Exception: pass
    return {"motorway": 14, "motorway_link": 7, "trunk": 14, "trunk_link": 7, "primary": 12, "secondary": 9, "tertiary": 7.5, "tertiary_link": 6, "residential": 5.5, "unclassified": 5.5, "service": 3.8}.get(p.get("highway"), 4)
def layer_of(p):
    s = str(p.get("layer", "0")).strip(); return int(s) if s.lstrip("-").isdigit() else 0
VEH = {"motorway": .09, "motorway_link": .085, "trunk": .08, "trunk_link": .075, "primary": .07, "secondary": .065, "tertiary": .06, "tertiary_link": .055, "residential": .05, "unclassified": .05, "service": .04}
road_polys = []
def add_roads():
    side_pts = []
    for f in roads:
        p = f["properties"]; g = f["geometry"]
        if g["type"] != "LineString": continue
        hw = p.get("highway")
        if p.get("tunnel") in ("yes", "culvert", "building_passage"): continue
        pts = g["coordinates"]; layer = layer_of(p); elev = 0.0
        if p.get("bridge") in ("yes", "viaduct") and layer >= 1: elev = 6.5 * layer
        if hw in ("motorway", "motorway_link") and elev == 0: elev = 9.0
        if hw in VEH:
            w = road_w(p); zo = VEH[hw] + elev
            if elev > 0:
                r = ribbon(pts, w + 1.0, zo, "Roads", "Asphalt", "OuterRoad", (0.9, 0.9, 0.9), 8.0, 8.0, thick=1.2, side_mat="Concrete")
                if r is not None: pillars(pts, 20.0, elev, 1.2)
            else:
                ribbon(pts, w, zo, "Roads", "Asphalt", "OuterRoad", (1, 1, 1) if hw in ("primary", "trunk", "secondary", "tertiary") else (0.9, 0.9, 0.92), 8.0, 8.0)
                road_polys.append(LineString(pts).buffer(w / 2 + 0.5))
                if hw in ("primary", "trunk", "secondary", "tertiary") and w >= 6.5:      # dashed centre line (inner only)
                    ra = ribbon_arrays(pts, 0.15, 7.5)
                    if ra is not None and np.hypot(*ra[0][len(ra[0]) // 2]) < R_IN:
                        c = ra[0]
                        for i in range(0, len(c) - 1, 2):
                            a, b = c[i], c[i + 1]; d = b - a; L = np.hypot(*d)
                            if L < 1: continue
                            d = d / L; nn = np.array([-d[1], d[0]]) * 0.08; b2 = a + d * min(L, 3.0)
                            za = float(Z(*a)) + zo + 0.03; zb = float(Z(*b2)) + zo + 0.03
                            add_quad(W.B("inner", "Crossings", "Paint"), (*(a - nn), za), (*(b2 - nn), zb), (*(b2 + nn), zb), (*(a + nn), za), None, (0.85, 0.8, 0.6))
        elif hw in ("footway", "pedestrian", "path", "cycleway"):
            fw = p.get("footway")
            if fw == "crossing": continue
            w = 2.2 if fw == "sidewalk" else (6.0 if hw == "pedestrian" else 2.4)
            elev = 5.5 * layer if (p.get("bridge") == "yes" and layer >= 1) else 0
            ribbon(pts, w, 0.15 + elev, "Sidewalks", "Pavement", None, (1, 1, 1), 6.0, 6.0, thick=0.9 if elev else 0.12, side_mat="Concrete")
            if elev: pillars(pts, 14.0, elev + 0.15, 0.9)
            if fw == "sidewalk": side_pts.append(pts)
    return side_pts

def add_water():
    for f in waters:
        g = f["geometry"]
        if g["type"] == "LineString" and f["properties"].get("tunnel") not in ("yes", "culvert"):
            ribbon(g["coordinates"], 3.0, 0.12, "Water", "Water", "OuterRoad", (1, 1, 1), 8.0)

# ---------------------------------------------------------------- crossings (zebra) + plaza patch
def add_crossings():
    cr = [f for f in roads if f["properties"].get("footway") == "crossing" and f["geometry"]["type"] == "LineString"]
    buf = W.B("inner", "Crossings", "Paint"); n_st = 0; ends = []; near = []
    for f in cr:
        pts = np.array(f["geometry"]["coordinates"]); mc = pts.mean(0)
        if np.hypot(*mc) > R_IN: continue
        near.append(pts); scr = np.hypot(*mc) < 45
        w = float(str(f["properties"].get("width", "")).split()[0]) if f["properties"].get("width") else (6.0 if scr else 4.0)
        for a, b in zip(pts[:-1], pts[1:]):
            d = b - a; L = np.hypot(*d)
            if L < 3: continue
            d = d / L; nn = np.array([-d[1], d[0]]) * w / 2
            if scr: ends.append((a, d)); ends.append((b, -d))
            s = 0.5
            while s + 0.5 <= L - 0.3:
                p0 = a + d * s; p1 = a + d * (s + 0.5)
                zs = [float(Z(*q)) + 0.12 for q in (p0 - nn, p1 - nn, p1 + nn, p0 + nn)]
                add_quad(buf, (*(p0 - nn), zs[0]), (*(p1 - nn), zs[1]), (*(p1 + nn), zs[2]), (*(p0 + nn), zs[3]), None, (0.92, 0.92, 0.9)); s += 1.0; n_st += 1
    sc = [p for p in near if np.hypot(*p.mean(0)) < 45]
    if sc:
        hull = shapely.geometry.MultiPoint([tuple(q) for p in sc for q in p]).convex_hull.buffer(5.0); step = 3.0
        minx, miny, maxx, maxy = hull.bounds
        for x in np.arange(minx, maxx, step):
            for y in np.arange(miny, maxy, step):
                pc = hull.intersection(box(x, y, x + step, y + step))
                if pc.is_empty or pc.geom_type != "Polygon": continue
                co = np.array(pc.exterior.coords[:-1])
                if len(co) < 3: continue
                P = np.column_stack([co, Z(co[:, 0], co[:, 1]) + 0.045]).astype(np.float32); k = len(P)
                I = np.concatenate([[0, i, i + 1] for i in range(1, k - 1)])
                W.B("inner", "Roads", "Asphalt").add(P, np.tile([0, 0, 1], (k, 1)), P[:, :2] / 8.0, (0.95, 0.95, 0.95), I)
    print("zebra stripes", n_st)
    return ends

# ---------------------------------------------------------------- buildings
STYLES_BY_H = [(70, [0, 0, 0, 5, 6, 1, 7]), (30, [1, 1, 6, 5, 2, 0, 7, 1]), (12, [2, 2, 3, 4, 1, 7, 6, 3]), (0, [3, 3, 4, 2, 7, 3])]
TINTS = [(1, 1, 1), (1, .95, .88), (.9, .95, 1), (.95, .85, .8), (.85, .9, .85), (.8, .8, .85)]
STATE_R = {"dark": (0, 6), "amber": (8, 16), "cool": (16, 22), "white": (22, 26), "curtain": (26, 32)}
SHOP_W = [8, 8, 9, 9, 10, 11]
sign_cands = []; BEACONS = []; LAMPS = []; SOLIDS = []; WALL_ID = [0]
def wall_tags(nq, nb):
    """Per-vertex tag of a wall_grid wall (quads floor-major): wall << 20 | floor << 10 | bay (occlusion.grow_walls)."""
    WALL_ID[0] += 1; q = np.arange(nq); f, b = q // nb, q % nb
    return np.repeat((WALL_ID[0] << 20) | (np.minimum(f, 1023) << 10) | np.minimum(b, 1023), 4)
def style_for(h, rng):
    for hh, lst in STYLES_BY_H:
        if h >= hh: return int(rng.choice(lst))
def choose_cells(rng, g, lit_floor, tone, nb, shop_group, lit_p=0.2):
    nf = len(lit_floor); cells = np.zeros((nf, nb), int)
    for f in range(nf):
        if f == 0 and shop_group is not None:
            on = rng.random(nb) < 0.62
            for b in range(nb):
                st = rng.choice(["amber", "amber", "white", "amber", "cool", "curtain"]) if on[b] else "dark"
                lo, hi = STATE_R[st]; cells[f, b] = shop_group * 32 + int(rng.integers(lo, hi))
            continue
        on = rng.random(nb) < (min(0.9, lit_p * 1.9) if lit_floor[f] else lit_p * 0.12)
        for b in range(nb):
            st = ("curtain" if rng.random() < 0.15 else tone[f]) if on[b] else "dark"
            lo, hi = STATE_R[st]; cells[f, b] = g * 32 + int(rng.integers(lo, hi))
    return cells

def add_building(f, inner):
    pr = f["properties"]; rng = rngf(pr["id"]); g = shape(f["geometry"])
    if CH and not CH.keep_local(g.centroid.x, g.centroid.y): return
    polys = [g] if g.geom_type == "Polygon" else [q for q in g.geoms if q.geom_type == "Polygon"]
    for poly in polys:
        poly = poly.simplify(0.25)
        if poly.is_empty or poly.geom_type != "Polygon": continue
        poly = orient(poly, 1.0)
        if poly.area < 4 or not poly.is_valid:
            poly = poly.buffer(0)
            if poly.is_empty or poly.geom_type != "Polygon": continue
            poly = orient(poly, 1.0)
        ext = np.array(poly.exterior.coords)
        base = float(min(Z(ext[:, 0], ext[:, 1]).min(), Z(poly.centroid.x, poly.centroid.y)))
        h = pr["height"]; mh = pr["min_height"] if pr["min_height"] < h - 3 else 0
        z0 = base + mh - (1.0 if mh == 0 else 0); top = base + h
        zone = "inner" if inner else tile_of(poly.centroid.x, poly.centroid.y)
        hh = top - (base + mh)
        if hh < 2.0: continue
        gstyle = style_for(h, rng); tint = np.array(TINTS[int(rng.integers(0, len(TINTS)))]) * rng.uniform(0.78, 1.0)
        fb = W.B(zone, "Buildings", "Facade" if inner else "OuterFacade"); rb = W.B(zone, "Buildings", "Roof" if inner else "OuterRoof")
        rings = [ext] + [np.array(r.coords) for r in poly.interiors]
        if inner:
            fh = 3.9 if h >= 60 else 3.4; nf = max(1, int(round(hh / fh)))
            shop = SHOP_W[int(rng.integers(0, len(SHOP_W)))] if (h >= 6.5 and mh == 0) else None
            lit_p = float(np.clip(rng.beta(1.3, 6.0) * (0.8 if gstyle in (0, 5, 7) else 1.1), 0.02, 0.5))
            lit_floor = rng.random(nf) < 0.55; tone = rng.choice(["amber"] * 7 + ["white", "cool", "cool"], nf)
        else:
            nf_m = max(1, int(round(hh / 13.6))); fl = float(np.clip(rng.beta(1.3, 6.0) * (0.8 if h > 40 else 1.1), 0.02, 0.5))
        if CH:                                                          # solid volume for the occlusion cull
            sp = [to_site(np.column_stack([r, np.zeros(len(r))]))[:, [0, 2]] for r in rings]
            SOLIDS.append((Polygon(sp[0], sp[1:]), z0, top))
        for ring in rings:
            for a, b in zip(ring[:-1], ring[1:]):
                L = float(np.hypot(*(b - a)))
                if L < 0.05: continue
                if inner:
                    nb = max(1, int(round(L / ((2.4 if gstyle == 0 else 3.2) * (2.0 if (gstyle in (0, 1, 5, 6, 7) and h >= 30) else 1.0))))); cells = choose_cells(rng, gstyle, lit_floor, tone, nb, shop, lit_p)
                    P, N, UV, C, I = wall_grid(a, b, z0, top, nb, nf, cells, 16, ROWS_ATLAS, 1.5 / 128, tint)
                else:
                    nb = max(1, int(round(L / 12.0))); v = np.clip((fl * 31 + rng.integers(-5, 6, (nf_m, nb))).astype(int), 0, 31)
                    P, N, UV, C, I = wall_grid(a, b, z0, top, nb, nf_m, gstyle * 32 + v, 16, 16, 0.5 / 128, tint * 0.5)
                if CH and not CH.wall_visible(a, b): continue           # back wall: no camera ever sees it
                fb.add(P, N, UV, C, I, wall_tags(len(P) // 4, nb))
        poly_flat(rb, poly, top, True, np.array([0.13, 0.13, 0.15]) * rng.uniform(0.8, 1.6))
        if h >= 90:
            for x, y in ext[:-1:max(1, len(ext) // 4)][:4]: BEACONS.append((x, y, top, zone))
        if inner and h >= 8: roof_extras(poly, top, h, rng, zone)
        if inner and h >= 8 and np.hypot(poly.centroid.x, poly.centroid.y) < 280:
            for a, b in zip(ext[:-1], ext[1:]):
                d = b - a; L = np.hypot(*d)
                if L < 5: continue
                m = (a + b) / 2; n = np.array([d[1], -d[0]]) / L; v = -m / (np.hypot(*m) + 1e-6); fc = float(n @ v)
                if fc > 0.3 and (CH is None or CH.wall_visible(a, b)): sign_cands.append(dict(a=a, b=b, L=L, n=n, fc=fc, base=base, top=top, h=h, id=pr["id"], mh=mh, rng=int(rng.integers(0, 1 << 30)), dist=float(np.hypot(*m))))

def roof_extras(poly, top, h, rng, zone):
    pb = W.B(zone, "Props", "RoofProps"); rb = W.B(zone, "Buildings", "Roof")
    ext = np.array(poly.exterior.coords); ar = poly.area
    for a, b in zip(ext[:-1], ext[1:]):                                       # parapet
        d = b - a; L = np.hypot(*d)
        if L < 0.5: continue
        n = np.array([d[1], -d[0]]) / L; a2, b2 = a - n * 0.3, b - n * 0.3; zt = top + 0.9
        add_quad(rb, (*a, top), (*b, top), (*b, zt), (*a, zt), None, (0.2, 0.2, 0.22))
        add_quad(rb, (*a, zt), (*b, zt), (*b2, zt), (*a2, zt), None, (0.3, 0.3, 0.32))
        add_quad(rb, (*b2, top), (*a2, top), (*a2, zt), (*b2, zt), None, (0.18, 0.18, 0.2))
    inn = poly.buffer(-1.6)
    if inn.is_empty or inn.geom_type != "Polygon": return
    minx, miny, maxx, maxy = inn.bounds
    def pt():
        for _ in range(25):
            x, y = rng.uniform(minx, maxx), rng.uniform(miny, maxy)
            if inn.contains(Point(x, y)): return x, y
        return None
    for _ in range(int(min(14, ar / 55)) + 1):
        p = pt()
        if p: add_box(pb, p[0], p[1], top, rng.uniform(.8, 1.4), rng.uniform(.6, 1.0), rng.uniform(.8, 1.3), rng.uniform(0, 3.14), (0.6 + 0.2 * rng.random(),) * 3)
    if ar > 90 and rng.random() < 0.45:
        p = pt()
        if p:
            for dx, dy in ((-.8, -.8), (.8, -.8), (.8, .8), (-.8, .8)): add_box(pb, p[0] + dx, p[1] + dy, top, .12, .12, 1.2, 0, (0.3, 0.3, 0.3))
            add_cyl(pb, p[0], p[1], top + 1.2, top + 3.6, 1.15, 10, (0.55, 0.5, 0.45))
    if rng.random() < 0.3 or h >= 45:
        p = pt()
        if p:
            mh = rng.uniform(5, 12) if h < 60 else rng.uniform(14, 34); add_cyl(pb, p[0], p[1], top, top + mh, 0.07, 5, (0.3, 0.3, 0.3))
            for k in range(2): add_box(pb, p[0], p[1], top + mh * (0.55 + 0.2 * k), 1.6 - 0.5 * k, 0.08, 0.08, rng.uniform(0, 3), (0.35, 0.35, 0.35))
    if h >= 60 and ar > 300:
        p = pt()
        if p: add_box(pb, p[0], p[1], top, min(9, math.sqrt(ar) * .3), min(6, math.sqrt(ar) * .25), 4.0, rng.uniform(0, 3), (0.42, 0.42, 0.44))

def place_signs():
    """Glowing signboards on facade edges that face the crossing + big Screen_* panels."""
    sb = W.B("inner", "Signs", "Sign"); used = set(); n_h = n_v = 0
    def uvrect(vert, i, j):
        x0, y0, w, h = (i * 128, 1024 + j * 512, 128, 512) if vert else (i * 256, j * 128, 256, 128)
        e = 3; return (x0 + e) / 2048, (y0 + e) / 2048, (x0 + w - e) / 2048, (y0 + h - e) / 2048
    for c in sorted(sign_cands, key=lambda c: c["dist"]):
        r = np.random.default_rng(c["rng"]); a, b, L, n = c["a"], c["b"], c["L"], c["n"]; e = (b - a) / L
        avail = c["top"] - c["base"]
        k = int(np.clip(r.poisson(0.9 + (c["h"] / 25) * c["fc"] * (1.4 if c["dist"] < 160 else 0.7)), 0, 6))
        for _ in range(k):
            vert = r.random() < 0.38
            zl = max(float(Z(*((a + b) / 2))), c["base"]) + 3.0 + 3.4 * int(r.integers(0, max(1, int(avail / 3.4) - 1)))
            if vert:
                w = r.uniform(1.1, 1.7); h = w * 4.0 * r.uniform(0.7, 1.0)
                if L < w + 1: continue
                s = 0.7 if r.random() < 0.5 else L - 0.7 - w; zl -= 2.0
            else:
                w = min(r.uniform(2.8, 9.0), L * 0.8); h = w / 2
                if w < 2.2: continue
                s = r.uniform(0.4, max(0.45, L - w - 0.4))
            if zl + h > c["top"] - 0.4: continue
            key = (c["id"], round(a[0]), round(a[1]), int(zl // 3), int(s // 3))
            if key in used: continue
            used.add(key)
            off = 0.3 + 0.04 * (len(used) % 4)                  # overlapping signs on one wall: no z-fighting
            p0 = a + e * s + n * off; p1 = a + e * (s + w) + n * off
            u0, v0, u1, v1 = uvrect(vert, int(r.integers(0, 16 if vert else 8)), int(r.integers(0, 2 if vert else 8)))
            Pn, Nn = quad_arrays((*p0, zl), (*p1, zl), (*p1, zl + h), (*p0, zl + h)); sb.add(Pn, Nn, [(u0, v1), (u1, v1), (u1, v0), (u0, v0)], (1, 1, 1), QI)
            n_v += vert; n_h += (not vert)
    scored = [c for c in sign_cands if c["h"] >= 24 and c["fc"] > 0.72 and c["L"] >= 12 and 45 < c["dist"] < 230]
    scored.sort(key=lambda c: -(c["fc"] * min(c["h"], 90) / (1 + c["dist"] / 150)))
    chosen = []
    for c in scored:
        m = (c["a"] + c["b"]) / 2
        if not all(np.hypot(*(m - q)) > 45 for q in chosen): continue
        a, b, L, n = c["a"], c["b"], c["L"], c["n"]; e = (b - a) / L; portrait = ((len(chosen) + 1) % 3 == 0)
        w = min(L * 0.8, 6.0 if portrait else 15.0); h = w * (16 / 9 if portrait else 9 / 16)
        if h > c["top"] - c["base"] - 8: h = c["top"] - c["base"] - 8; w = h * (9 / 16 if portrait else 16 / 9)
        if h < 3: continue
        chosen.append(m); k = len(chosen)
        zl = max(float(Z(*m)), c["base"]) + 7.0 + (c["top"] - c["base"] - 8 - h) * 0.25
        s = (L - w) / 2; p0 = a + e * s + n * 0.45; p1 = a + e * (s + w) + n * 0.45
        Pn, Nn = quad_arrays((*p0, zl), (*p1, zl), (*p1, zl + h), (*p0, zl + h))
        W.B("inner", f"Screen_{k:02d}", "Screen").add(Pn, Nn, [(0, 1), (1, 1), (1, 0), (0, 0)], (1, 1, 1), QI)
        add_box(W.B("inner", "Props", "Metal"), *((p0 + p1) / 2 - n * 0.12), zl - 0.3, w + 0.6, 0.3, h + 0.6, math.atan2(e[1], e[0]), (0.12, 0.12, 0.13)) if False else None
        if len(chosen) >= 8: break
    print(f"signs: {n_h} horizontal, {n_v} vertical, {len(chosen)} screens")

# ---------------------------------------------------------------- rail
STATION = np.array([90.0, -120.0])
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def add_rail():
    canopy = []
    for f in rails:
        p = f["properties"]; g = f["geometry"]
        if g["type"] != "LineString" or p.get("tunnel") in ("yes", "building_passage"): continue
        pts = g["coordinates"]; kind = p.get("railway"); layer = layer_of(p)
        fixed = 6.5 * max(1, layer) if p.get("bridge") in ("yes", "viaduct") else None
        def zo(x, y, fixed=fixed, kind=kind):
            if fixed is not None: return np.full(np.shape(x), fixed, dtype=float)
            if kind == "rail": return 7.0 * (1 - smooth(260, 430, np.hypot(x - STATION[0], y - STATION[1])))
            return np.zeros(np.shape(x), dtype=float)
        r = ribbon(pts, 7.5, zo, "Rail", "Concrete", "OuterRoad", (0.5, 0.5, 0.5), 6.0, 6.0, thick=1.3, side_mat="Concrete")
        if r is None: continue
        c, zc = r
        ribbon(pts, 3.4, lambda x, y: zo(x, y) + 0.2, "Rail", "Ballast", "OuterRoad", (1, 1, 1), 6.0, 6.0)
        ra = ribbon_arrays(pts, 1, 6.0)
        if ra is not None:
            cc, nn, _ = ra
            for off in (-0.72, 0.72): ribbon(cc + nn * off, 0.14, lambda x, y: zo(x, y) + 0.32, "Rail", "RailMetal", None, (1, 1, 1), 6.0, 6.0, inner_only=True)
        el = float(np.mean(zo(c[:, 0], c[:, 1])))
        if el > 2: pillars(pts, 14.0, el + 0.2, 1.3)
        if kind == "rail" and np.hypot(*(np.mean(pts, 0) - STATION)) < 230 and el > 4: canopy.append(LineString(pts))
    if canopy:
        cu = unary_union([l.buffer(9.0, cap_style=2) for l in canopy]).buffer(-1.0)
        zc = float(Z(*STATION)) + 7.0 + 6.5
        for pg in ([cu] if cu.geom_type == "Polygon" else list(cu.geoms)):
            if pg.area < 300: continue
            pg = pg.simplify(1.0)
            if pg.geom_type != "Polygon": continue
            b = W.B("inner", "Structures", "Concrete")
            poly_flat(b, pg, zc, True, (0.55, 0.56, 0.58)); poly_flat(b, pg, zc - 0.5, False, (0.4, 0.4, 0.42))
            ext = np.array(orient(pg, 1).exterior.coords)
            for a, bb in zip(ext[:-1], ext[1:]):
                Pn, Nn = quad_arrays((*a, zc - 0.5), (*bb, zc - 0.5), (*bb, zc), (*a, zc)); b.add(Pn, Nn, None, (0.5, 0.5, 0.5), QI)
            minx, miny, maxx, maxy = pg.bounds
            lb = W.B("inner", "Props", "Lamp")
            for x in np.arange(minx + 6, maxx, 16):
                for y in np.arange(miny + 6, maxy, 16):
                    if pg.contains(Point(x, y)):
                        zb = float(Z(x, y)) + 7.0; add_box(b, x, y, zb, 0.7, 0.7, zc - zb, 0, (0.6, 0.6, 0.6)); add_box(lb, x + 8, y + 8, zc - 0.55, 6.0, 0.25, 0.08, 0, (1, 0.9, 0.7))

# ---------------------------------------------------------------- street furniture + trees
def add_furniture(side_pts, ends):
    rng = np.random.default_rng(SEED + 7); mb = W.B("inner", "StreetFurniture", "Metal"); lb = W.B("inner", "StreetFurniture", "Lamp"); n = 0
    for pts in side_pts:
        ra = ribbon_arrays(pts, 1, 32.0)
        if ra is None: continue
        for x, y in ra[0][1:-1]:
            if np.hypot(x, y) > 290 or n > 260 or rng.random() > 0.55: continue
            z = float(Z(x, y)) + 0.15; add_cyl(mb, x, y, z, z + 6.5, 0.09, 6, (0.35, 0.35, 0.37))
            ang = rng.uniform(0, 6.28); dx, dy = math.cos(ang) * 0.9, math.sin(ang) * 0.9
            add_box(mb, x + dx / 2, y + dy / 2, z + 6.4, 0.9, 0.08, 0.08, ang, (0.3, 0.3, 0.3)); add_box(lb, x + dx, y + dy, z + 6.3, 0.7, 0.3, 0.1, ang, (1, 0.9, 0.7)); LAMPS.append((x + dx, y + dy, z + 6.2)); n += 1
    sr, sg = W.B("inner", "StreetFurniture", "SignalRed"), W.B("inner", "StreetFurniture", "SignalGreen")
    for k, (p, d) in enumerate(ends):
        nn = np.array([-d[1], d[0]]); q = p - d * 1.0 + nn * 3.2; z = float(Z(*q)) + 0.15
        add_cyl(mb, q[0], q[1], z, z + 3.4, 0.07, 6, (0.4, 0.4, 0.42)); ang = math.atan2(d[1], d[0])
        add_box(mb, q[0], q[1], z + 2.5, 0.35, 0.3, 1.0, ang, (0.1, 0.1, 0.1))
        red = (k * 7 + int(abs(d[0]) * 3)) % 2 == 0; fp = q + d * 0.2
        for (bf, dzz, on) in ((sr, 0.85, red), (sg, 0.35, not red)):
            if on: add_box(bf, fp[0], fp[1], z + 2.5 + dzz, 0.06, 0.2, 0.2, ang, (1, 1, 1))
def add_trees(side_pts):
    rng = np.random.default_rng(SEED + 13)
    bun = unary_union([shape(f["geometry"]).buffer(0) for f in bfeats]); rd = unary_union(road_polys)
    pts = [tuple(f["geometry"]["coordinates"]) for f in trees_osm]
    for sp in side_pts:
        ra = ribbon_arrays(sp, 1, 22.0)
        if ra is None: continue
        for (x, y), nn in zip(ra[0][1:-1], ra[1][1:-1]):
            if rng.random() < 0.35: pts.append((x + nn[0] * 1.6, y + nn[1] * 1.6))
    for g in ([park_u] if park_u.geom_type == "Polygon" else list(getattr(park_u, "geoms", []))):
        minx, miny, maxx, maxy = g.bounds
        for _ in range(int(g.area / 140)): pts.append((rng.uniform(minx, maxx), rng.uniform(miny, maxy)))
    P = np.array(pts); ok = ~shapely.contains_xy(bun, P[:, 0], P[:, 1]) & ~shapely.contains_xy(rd, P[:, 0], P[:, 1]) & (np.abs(P) < HALF - 5).all(1)
    cnt = 0
    cx_, cy_ = -15 * CA + (-30) * SA, 15 * SA + (-30) * CA        # keep the street-level camera spot clear (site x=-15, z=30)
    for x, y in P[ok]:
        if np.hypot(x - cx_, y - cy_) < 20: continue
        z = float(Z(x, y)); b = W.B(zone_of(x, y), "Trees", "Foliage"); h = rng.uniform(4.5, 9.0)
        add_cyl(b, x, y, z, z + h * 0.45, 0.14, 5, (0.16, 0.11, 0.08), False)
        gcol = np.array([rng.uniform(.02, .05), rng.uniform(.045, .09), rng.uniform(.02, .035)])
        for k in range(5): add_blob(b, x + rng.uniform(-1.4, 1.4), y + rng.uniform(-1.4, 1.4), z + h * (0.5 + .1 * k), h * rng.uniform(.2, .32), gcol, rng, 1 if np.hypot(x, y) < 170 else 0)
        cnt += 1
    print("trees", cnt)

def add_beacons():
    for x, y, top, zone in BEACONS: add_box(W.B(zone, "Beacons", "Beacon"), x, y, top + 0.3, 0.6, 0.6, 0.6, 0, (1, 1, 1))

# ---------------------------------------------------------------- export
def export():
    groups = {}
    for (zone, node, mat), buf in sorted(W.bufs.items()):
        if zone == "inner": print("  TRIS", node, mat, buf.tris())
    for (zone, node, mat), buf in W.bufs.items():
        if buf.n: groups.setdefault(zone, {}).setdefault(node, {})[mat] = buf
    manifest = {"tiles": []}
    for zone, nodes in sorted(groups.items()):
        out_nodes, mats = [], {}; tris = 0; lo = np.full(3, 1e9); hi = np.full(3, -1e9)
        for node in sorted(nodes):
            prims = {}
            for mat, buf in nodes[node].items():
                nb = Buf(); P, N, UV, C, I = buf.cat()
                P2 = to_site(P); nb.add(P2, to_site_dir(N), UV, C, I); prims[mat] = nb; mats[mat] = MATS[mat]; tris += len(I) // 3
                lo = np.minimum(lo, P2.min(0)); hi = np.maximum(hi, P2.max(0))
            out_nodes.append((node, prims))
        name = "inner" if zone == "inner" else "outer_" + zone[2:]
        size = write_glb(GLB / f"{name}.glb", out_nodes, mats)
        print(f"{name}: {size/1e6:.2f} MB raw, {tris} tris, nodes {len(out_nodes)}")
        manifest["tiles"].append({"file": f"{name}.glb", "zone": "inner" if zone == "inner" else "outer", "tris": tris,
                                  "boundsMin": [round(float(v), 1) for v in lo], "boundsMax": [round(float(v), 1) for v in hi]})
    manifest["orientation"] = {"rotationDegAboutY": round(math.degrees(ALPHA), 2), "towerBearingDeg": round(math.degrees(math.atan2(vx, vy)) % 360, 1), "groundOffsetM": round(G0, 2)}
    json.dump(manifest, open(GLB / "manifest.raw.json", "w"), indent=1)
    L = to_site(np.array(LAMPS)); json.dump([[round(float(a), 1) for a in p] for p in L], open(GLB.parent / "lamps.json", "w"))

def occlusion_cull(out):
    """Drop triangles no intro camera position can see (occlusion.py). Screen_* panels stay."""
    import occlusion as OC
    cfg = CFG["web_chunk"]
    items = [(name, node, mat, b) for name, nodes in out.items() for node, mats in nodes.items() for mat, b in mats.items()]
    data = [b.cat() + (b.tags(),) for *_, b in items]
    vis = OC.visible_triangles([(d[0], d[4]) for d in data], OC.camera_samples(cfg), SOLIDS, cfg)
    for (name, node, mat, b), (P, N, UV, C, I, Tg), v in zip(items, data, vis):
        if node.startswith("Screen_"): continue
        keep = OC.grow_ring(P, I, v)
        if (Tg >= 0).any(): keep |= OC.grow_walls(Tg, I, v)
        T = I.reshape(-1, 3)[keep]; before = len(I) // 3
        print(f"  cull {name}/{node}/{mat}: {len(T)} / {before} tris kept")
        if not len(T): del out[name][node][mat]; continue
        used = np.unique(T); remap = np.full(len(P), -1, np.int64); remap[used] = np.arange(len(used))
        nb = Buf(); nb.add(P[used], N[used], UV[used], C[used], remap[T].ravel(), Tg[used]); out[name][node][mat] = nb
    for name in out:
        for node in [n for n, m in out[name].items() if not m]: del out[name][node]

WHOLE = ("Buildings", "Signs", "Beacons", "Screen_")          # already filtered per building
def export_chunk():
    """crossing.glb (inner detail) + crossing_far.glb (outer detail in view), cropped to the camera area."""
    out = {}
    for (zone, node, mat), buf in sorted(W.bufs.items()):
        if not buf.n: continue
        name = "crossing" if zone == "inner" else "crossing_far"
        P, N, UV, C, I = buf.cat(); P2 = to_site(P); N2 = to_site_dir(N); Tg = buf.tags()
        if not node.startswith(WHOLE):
            used, I = CH.crop_tris(P2, I)
            if used is None: continue
            P2, N2, UV, C, Tg = P2[used], N2[used], UV[used], C[used], Tg[used]
        out.setdefault(name, {}).setdefault(node, {}).setdefault(mat, Buf()).add(P2, N2, UV, C, I, Tg)
    if CFG["web_chunk"].get("occlusion"): occlusion_cull(out)
    man = {"tiles": []}
    for name, nodes in sorted(out.items()):
        tris = 0; lo = np.full(3, 1e9); hi = np.full(3, -1e9); out_nodes = []; mats = {}
        for node in sorted(nodes):
            for mat, b in nodes[node].items():
                P = b.cat()[0]; tris += b.tris(); mats[mat] = MATS[mat]; lo = np.minimum(lo, P.min(0)); hi = np.maximum(hi, P.max(0))
            out_nodes.append((node, nodes[node]))
        size = write_glb(GLB / f"{name}.glb", out_nodes, mats)
        print(f"{name}: {size/1e6:.2f} MB raw, {tris} tris, nodes {len(out_nodes)}")
        man["tiles"].append({"file": f"{name}.glb", "zone": "inner" if name == "crossing" else "outer", "tris": tris,
                             "boundsMin": [round(float(v), 1) for v in lo], "boundsMax": [round(float(v), 1) for v in hi]})
    L = to_site(np.array(LAMPS)); keep = shapely.contains_xy(CH.area, L[:, 0], L[:, 2])
    man["lamps"] = [[round(float(a), 1) for a in p] for p in L[keep]]
    man["orientation"] = {"rotationDegAboutY": round(math.degrees(ALPHA), 2), "towerBearingDeg": round(math.degrees(math.atan2(vx, vy)) % 360, 1), "groundOffsetM": round(G0, 2)}
    man["area"] = [[round(x, 1), round(z, 1)] for x, z in CH.area.simplify(5).exterior.coords]
    json.dump(man, open(GLB / "manifest.chunk.raw.json", "w"), indent=1)

if __name__ == "__main__":
    add_ground(); side = add_roads(); add_water(); ends = add_crossings(); add_rail()
    parts = [f for f in bfeats if f["properties"]["part"]]
    pu = unary_union([shape(f["geometry"]).buffer(0) for f in parts]) if parts else None
    nb = skipped = 0
    for f in bfeats:
        pr = f["properties"]; g = shape(f["geometry"])
        if not pr["part"] and pu is not None and g.area > 0 and g.buffer(0).intersection(pu).area / g.area > 0.45: skipped += 1; continue
        c = g.centroid; inner = np.hypot(c.x, c.y) < INNER_R or (pr["height"] >= TALL_H and np.hypot(c.x, c.y) < TALL_R)
        add_building(f, inner); nb += 1
    print("buildings", nb, "skipped (covered by parts)", skipped)
    place_signs(); add_furniture(side, ends); add_trees(side); add_beacons(); export_chunk() if CH else export()

"""Geometry helpers shared by the city builder. Local frame: x east, y north, z up (metres)."""
import numpy as np, mapbox_earcut as earcut
from shapely.geometry.polygon import orient
from common import *
from gltfw import Buf

R_IN = 330.0; TILE = 400.0; NT = int(CFG["box_m"] // TILE)

class Scene:
    def __init__(s): s.bufs = {}
    def B(s, zone, node, mat):
        k = (zone, node, mat)
        if k not in s.bufs: s.bufs[k] = Buf()
        return s.bufs[k]
def zone_of(x, y):
    if np.hypot(x, y) < R_IN: return "inner"
    i = int(np.clip((x + HALF) // TILE, 0, NT - 1)); j = int(np.clip((y + HALF) // TILE, 0, NT - 1)); return f"o_{i}_{j}"
def zones_of(xs, ys):
    xs, ys = np.asarray(xs), np.asarray(ys)
    i = np.clip((xs + HALF) // TILE, 0, NT - 1).astype(int); j = np.clip((ys + HALF) // TILE, 0, NT - 1).astype(int)
    z = np.array([f"o_{a}_{b}" for a, b in zip(i, j)], dtype=object); z[np.hypot(xs, ys) < R_IN] = "inner"; return z

def quad_arrays(p0, p1, p2, p3):
    P = np.array([p0, p1, p2, p3], np.float32); n = np.cross(P[1] - P[0], P[2] - P[0]); L = np.linalg.norm(n)
    n = n / L if L > 0 else np.array([0, 0, 1.0]); return P, np.tile(n, (4, 1)).astype(np.float32)
QI = np.array([0, 1, 2, 0, 2, 3])
def add_quad(buf, p0, p1, p2, p3, uv=None, col=(1, 1, 1)):
    P, N = quad_arrays(p0, p1, p2, p3); buf.add(P, N, uv, col, QI)
def add_box(buf, cx, cy, z0, sx, sy, sz, ang=0.0, col=(1, 1, 1)):
    c, s_ = np.cos(ang), np.sin(ang); hx, hy = sx / 2, sy / 2
    pts = [(cx + c * x - s_ * y, cy + s_ * x + c * y) for x, y in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy))]; z1 = z0 + sz
    for i in range(4):
        a, b = pts[i], pts[(i + 1) % 4]; add_quad(buf, (*a, z0), (*b, z0), (*b, z1), (*a, z1), None, col)
    add_quad(buf, *[(*p, z1) for p in pts], None, col)
def add_cyl(buf, cx, cy, z0, z1, r, seg=6, col=(1, 1, 1), cap=True, r1=None):
    r1 = r if r1 is None else r1; a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    for i in range(seg):
        a0, a1 = a[i], a[(i + 1) % seg]
        add_quad(buf, (cx + r * np.cos(a0), cy + r * np.sin(a0), z0), (cx + r * np.cos(a1), cy + r * np.sin(a1), z0),
                 (cx + r1 * np.cos(a1), cy + r1 * np.sin(a1), z1), (cx + r1 * np.cos(a0), cy + r1 * np.sin(a0), z1), None, col)
    if cap:
        for i in range(seg):
            a0, a1 = a[i], a[(i + 1) % seg]
            P = np.array([(cx, cy, z1), (cx + r1 * np.cos(a0), cy + r1 * np.sin(a0), z1), (cx + r1 * np.cos(a1), cy + r1 * np.sin(a1), z1)], np.float32)
            buf.add(P, np.tile([0, 0, 1], (3, 1)), None, col, [0, 1, 2])
ICO = {}
def add_blob(buf, cx, cy, cz, r, col, rng, sub=0):
    if sub not in ICO:
        import trimesh; m = trimesh.creation.icosphere(subdivisions=sub); ICO[sub] = (np.array(m.vertices, np.float32), np.array(m.faces))
    v, f = ICO[sub]; P = v * r * np.array([1, 1, 0.85], np.float32) * (1 + rng.uniform(-.12 if sub == 0 else -.28, .12 if sub == 0 else .22, (len(v), 1))) + np.array([cx, cy, cz], np.float32)
    N = v / np.linalg.norm(v, axis=1, keepdims=True); col = np.asarray(col, np.float32) * rng.uniform(0.6, 1.4, (len(v), 1)).astype(np.float32); buf.add(P, N, None, col, f.ravel())
def poly_flat(buf, poly, z, up=True, col=(1, 1, 1), uvs=None):
    """Flat earcut face of shapely Polygon at height z (scalar)."""
    poly = orient(poly, 1.0); rings = [np.array(poly.exterior.coords[:-1])] + [np.array(r.coords[:-1]) for r in poly.interiors]
    V = np.concatenate(rings).astype(np.float32); ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
    idx = earcut.triangulate_float32(V, ends).reshape(-1, 3)
    if not up: idx = idx[:, ::-1]
    P = np.column_stack([V, np.full(len(V), z, np.float32)]); N = np.tile([0, 0, 1 if up else -1], (len(V), 1))
    UV = (V / uvs).astype(np.float32) if uvs else None
    buf.add(P, N, UV, col, idx.ravel())
def wall_grid(a, b, z0, z1, nb, nf, cells, C, R, ins, tint, flip=False, shade=True):
    """Window grid on the wall a->b (CCW ring, outward = right of travel). cells: (nf,nb) atlas indices."""
    a, b = np.asarray(a, float), np.asarray(b, float); t = np.linspace(0, 1, nb + 1); zs = np.linspace(z0, z1, nf + 1)
    pb = a[None, :] + (b - a)[None, :] * t[:, None]                       # (nb+1,2)
    f, i = np.meshgrid(np.arange(nf), np.arange(nb), indexing="ij")
    cx, cy = cells % C, cells // C
    u0, u1 = (cx + ins) / C, (cx + 1 - ins) / C; vt, vb = (cy + ins) / R, (cy + 1 - ins) / R
    P = np.zeros((nf, nb, 4, 3), np.float32); UV = np.zeros((nf, nb, 4, 2), np.float32)
    for k, (di, dz) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        P[:, :, k, 0] = pb[i + di, 0]; P[:, :, k, 1] = pb[i + di, 1]; P[:, :, k, 2] = zs[f + dz]
        UV[:, :, k, 0] = u0 if di == 0 else u1; UV[:, :, k, 1] = vb if dz == 0 else vt
    d = b - a; L = np.hypot(*d) or 1; n = np.array([d[1] / L, -d[0] / L, 0], np.float32)
    N = np.broadcast_to(n, (nf * nb * 4, 3))
    sh = (0.78 + 0.22 * (f + 0.5) / max(nf, 1)) if shade else np.ones((nf, nb))
    col = np.asarray(tint, np.float32)[None, None, :] * sh[..., None]
    C4 = np.repeat(col[:, :, None, :], 4, 2).reshape(-1, 3)
    base = (np.arange(nf * nb) * 4)[:, None] + np.array([0, 1, 2, 0, 2, 3])[None, :]
    return P.reshape(-1, 3), N, UV.reshape(-1, 2), C4, base.ravel()

def ribbon_arrays(pts, width, step):
    """Resample polyline; return centre (m,2), left/right offsets, cumulative length."""
    pts = np.asarray(pts, float)
    seg = np.hypot(*np.diff(pts, axis=0).T); L = np.concatenate([[0], np.cumsum(seg)])
    if L[-1] < 0.5: return None
    n = max(1, int(np.ceil(L[-1] / step))); s = np.linspace(0, L[-1], n + 1)
    c = np.column_stack([np.interp(s, L, pts[:, 0]), np.interp(s, L, pts[:, 1])])
    t = np.gradient(c, axis=0); t /= (np.linalg.norm(t, axis=1, keepdims=True) + 1e-9); nrm = np.column_stack([-t[:, 1], t[:, 0]])
    return c, nrm, s

def tile_of(x, y):
    i = int(np.clip((x + HALF) // TILE, 0, NT - 1)); j = int(np.clip((y + HALF) // TILE, 0, NT - 1)); return f"o_{i}_{j}"

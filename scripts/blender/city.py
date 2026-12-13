"""City -> city.glb. Empty Tokyo at night, procedural with a fixed seed.
Nodes: CityFar, CityMid, CityNear, Landmark, Neon, Road. See docs/reference/asset-contract.md.
Scramble crossing at the origin; avenue along Z (moon side is -Z); buildings merged per layer."""
import sys, os, math, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import *

SEED = 2027
rng = random.Random(SEED)
clear_scene()
os.makedirs(SRC_DIR, exist_ok=True)


# ============================================================ window-grid textures (8 cols x 16 rows, 64 px cells)
def make_window_textures():
    nr = np.random.RandomState(SEED)
    COLS, ROWS, C = 8, 16, 64
    W, H = COLS * C, ROWS * C
    base = np.zeros((H, W, 4), np.float32)
    emit = np.zeros((H, W, 4), np.float32)
    base[..., :3] = (0.085, 0.09, 0.105)
    base[..., 3] = 1
    emit[..., 3] = 1
    row_p = nr.choice([0.01, 0.04, 0.10, 0.40], size=ROWS, p=[0.30, 0.30, 0.25, 0.15])
    palette = np.array([(1.0, 0.76, 0.42), (1.0, 0.90, 0.72), (0.58, 0.82, 1.0)])
    pal_p = [0.55, 0.15, 0.30]
    for r in range(ROWS):
        for c in range(COLS):
            y0, y1 = r * C + 12, r * C + 54
            x0, x1 = c * C + 11, c * C + 53
            pane = np.array((0.035, 0.05, 0.075)) * (0.8 + 0.5 * nr.rand())
            # faint sky reflection toward the top of each pane
            grad = np.linspace(1.4, 0.8, y1 - y0)[:, None, None]
            base[y0:y1, x0:x1, :3] = pane[None, None, :] * grad
            if nr.rand() < row_p[r]:
                col = palette[nr.choice(3, p=pal_p)] * (0.55 + 0.45 * nr.rand())
                emit[y0:y1, x0:x1, :3] = col
                base[y0:y1, x0:x1, :3] = col * 0.25
            elif nr.rand() < 0.10:
                emit[y0:y1, x0:x1, :3] = (0.02, 0.035, 0.06)       # faint blue standby glow
    imgs = []
    for name, arr in (("WindowsBase", base), ("WindowsEmit", emit)):
        im = bpy.data.images.new(name, W, H, alpha=False)
        im.pixels.foreach_set(np.flipud(arr).ravel())      # Blender origin is bottom-left
        im.filepath_raw = os.path.join(SRC_DIR, name + ".png")
        im.file_format = "PNG"
        im.save()
        imgs.append(im)
    return imgs


img_base, img_emit = make_window_textures()
CONC = material("Concrete", "#23262e", metallic=0.0, rough=0.9)
CONC.use_backface_culling = True
WIN = material("Windows", "#ffffff", metallic=0.0, rough=0.45, base_image=img_base, emit_image=img_emit, emit_strength=1.6)
WIN.use_backface_culling = True
NCY = material("NeonCyan", "#3EE6F0", emit="#3EE6F0", emit_strength=4.0, rough=0.5)
NMG = material("NeonMagenta", "#FF3D7F", emit="#FF3D7F", emit_strength=4.0, rough=0.5)
NRD = material("NeonRed", "#C8102E", emit="#ff1a33", emit_strength=4.0, rough=0.5)
ROAD = material("RoadWet", "#0c0e13", metallic=0.2, rough=0.3)
PAINT = material("RoadPaint", "#d9dbe0", metallic=0.0, rough=0.6)
TRED = material("TowerRed", "#C8102E", metallic=0.1, rough=0.6)
TWHT = material("TowerWhite", "#e6e3dc", metallic=0.1, rough=0.6)
for m in (TRED, TWHT):
    m.use_backface_culling = True

MBS = {"CityFar": MB(), "CityMid": MB(), "CityNear": MB()}
NEON = MB()
ROADMB = MB()
TOWER = MB()
NEONS = [NCY, NCY, NMG, NMG, NRD]

# ============================================================ street grid
PITCH = 96.0
XS = [(0.0, 28.0)] + [(k * PITCH, 12.0) for k in range(-8, 9) if k != 0]
ZS = [(0.0, 24.0)] + [(k * PITCH, 12.0) for k in range(-8, 9) if k != 0]
XS.sort()
ZS.sort()
TOWER_POS = (-180.0, -650.0)
MOON_XZ = (0.0, -1800.0)
CAM3 = (0.0, 6.0, 40.0)
FLIGHT = [(380.0, 60.0, 90.0), (140.0, 20.0, 30.0), (40.0, 0.0, 6.0)]   # (z, x, y) of camera 2 path


def layer_of(cx, cz):
    d = math.hypot(cx, cz)
    return "CityNear" if d < 190 else ("CityMid" if d < 500 else "CityFar")


def in_moon_cone(cx, cz):
    return abs(cx) < 0.24 * (CAM3[2] - cz) and cz < 0


def height_for(cx, cz, layer):
    d = math.hypot(cx, cz)
    north = min(1.0, max(0.0, (-cz - 100) / 700))
    h = 14 + 52 * rng.random() ** 1.5
    h *= 1 + 1.7 * north
    if cz > 150:
        h *= 0.65
    if layer == "CityNear" and d < 90:
        h = 22 + 40 * rng.random()
    if cz < -180 and abs(cx) > 120 and rng.random() < 0.10 + 0.12 * north:
        h = 140 + 110 * rng.random()                    # framing towers
    if layer == "CityNear" and cz < -14 and abs(cx) < 150:
        h = min(h, 22 + 16 * rng.random())              # open vista beyond the crossing
    if in_moon_cone(cx, cz):
        h = min(h, 7 + 0.050 * math.hypot(cx - CAM3[0], cz - CAM3[2]))
    # keep camera path 2 clear
    for (z0, x0, y0), (z1, x1, y1) in zip(FLIGHT[:-1], FLIGHT[1:]):
        if z1 - 25 <= cz <= z0 + 25:
            t = min(1, max(0, (z0 - cz) / (z0 - z1)))
            px, py = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            if abs(cx - px) < 60:
                h = min(h, max(10.0, py - 16))
    return max(10.0, min(h, 250.0))


# ============================================================ box helpers
def tile_uv(w, h, y_off=0.0):
    ncol = max(1, round(w / 3.4))
    nrow = max(1, round(h / 3.8))
    u0 = rng.randrange(8) / 8.0
    v0 = rng.randrange(16) / 16.0
    return u0, u0 + ncol / 8.0, v0, v0 + nrow / 16.0


def tier_box(mb, x0, x1, z0, z1, y0, y1, windows=True):
    """Axis-aligned solid without bottom. Walls -> Windows (gridded UV), roof -> Concrete."""
    walls = [
        # corners bl, br, tr, tl seen from outside
        ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), x1 - x0),   # +Z
        ((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0), x1 - x0),   # -Z
        ((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1), z1 - z0),   # +X
        ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0), z1 - z0),   # -X
    ]
    for a, b, c, d, w in walls:
        u0, u1, v0, v1 = tile_uv(w, y1 - y0)
        mb.add([a, b, c, d], [(0, 1, 2, 3)], WIN, False, [[(u0, v0), (u1, v0), (u1, v1), (u0, v1)]])
    mb.add([(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], [(0, 1, 2, 3)], CONC, False)


def solid_box(mb, c, size, mat):
    mb.box(c, size, mat, bottom=False)


def clutter(mb, x0, x1, z0, z1, y, layer):
    """Rooftop details on a roof rectangle."""
    w, d = x1 - x0, z1 - z0
    if min(w, d) < 5:
        return
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    near = layer == "CityNear"
    # stair/machine penthouse
    if rng.random() < 0.7:
        sx, sz = rng.uniform(3, min(7, w * 0.4)), rng.uniform(3, min(7, d * 0.4))
        px, pz = rng.uniform(x0 + sx / 2 + 0.5, x1 - sx / 2 - 0.5), rng.uniform(z0 + sz / 2 + 0.5, z1 - sz / 2 - 0.5)
        solid_box(mb, (px, y + 1.4, pz), (sx, 2.8, sz), CONC)
    # water tank on a stand
    if rng.random() < (0.6 if near else 0.3) and min(w, d) > 8:
        px, pz = rng.uniform(x0 + 3, x1 - 3), rng.uniform(z0 + 3, z1 - 3)
        solid_box(mb, (px, y + 0.8, pz), (2.4, 1.6, 2.4), CONC)
        mb.cyl((px, y + 1.6, pz), 1.5, 2.8, 8, CONC, smooth=False)
        mb.cyl((px, y + 4.4, pz), 1.5, 0.8, 8, CONC, r2=0.3, smooth=False, caps=False)
    # antenna mast with cross arms
    if rng.random() < 0.55:
        px, pz = rng.uniform(x0 + 1, x1 - 1), rng.uniform(z0 + 1, z1 - 1)
        hh = rng.uniform(8, 26)
        solid_box(mb, (px, y + hh / 2, pz), (0.35, hh, 0.35), CONC)
        for k in range(rng.randrange(1, 4)):
            yy = y + hh * (0.55 + 0.15 * k)
            solid_box(mb, (px, yy, pz), (rng.uniform(1.6, 3.2), 0.18, 0.18), CONC)
    # AC units
    for _ in range(rng.randrange(0, 4)):
        px, pz = rng.uniform(x0 + 1, x1 - 1), rng.uniform(z0 + 1, z1 - 1)
        solid_box(mb, (px, y + 0.5, pz), (1.8, 1.0, 1.2), CONC)


def billboard_frame(mb, x, z, y, width, height, facing):
    """Steel frame on a roof. facing: '+z','-z','+x','-x'. returns (origin, uvec, yvec, n) for the panel face."""
    n = {"+z": (0, 0, 1), "-z": (0, 0, -1), "+x": (1, 0, 0), "-x": (-1, 0, 0)}[facing]
    u = {"+z": (1, 0, 0), "-z": (-1, 0, 0), "+x": (0, 0, -1), "-x": (0, 0, 1)}[facing]
    t = 0.35
    # posts
    for s in (-1, 1):
        px, pz = x + u[0] * s * (width / 2 - 0.3), z + u[2] * s * (width / 2 - 0.3)
        solid_box(mb, (px, y + 1.5, pz), (0.35, 3.0, 0.35), CONC)
    # panel frame (dark back box)
    solid_box(mb, (x - n[0] * 0.3, y + 3.0 + height / 2, z - n[2] * 0.3),
              (abs(u[0]) * width + abs(n[0]) * 0.5, height, abs(u[2]) * width + abs(n[2]) * 0.5), CONC)
    org = (x - u[0] * width / 2 + n[0] * 0.0, y + 3.0, z - u[2] * width / 2 + n[2] * 0.0)
    return org, u, (0, 1, 0), n


# ============================================================ neon signs (flat emissive quads)
def nquad(mat, p0, p1, p2, p3):
    NEON.add([p0, p1, p2, p3], [(0, 1, 2, 3)], mat, False)


def frame_pt(org, u, v, n, a, b, off):
    return (org[0] + u[0] * a + v[0] * b + n[0] * off, org[1] + u[1] * a + v[1] * b + n[1] * off, org[2] + u[2] * a + v[2] * b + n[2] * off)


def bar(mat, org, u, v, n, a0, b0, a1, b1, off):
    nquad(mat, frame_pt(org, u, v, n, a0, b0, off), frame_pt(org, u, v, n, a1, b0, off),
          frame_pt(org, u, v, n, a1, b1, off), frame_pt(org, u, v, n, a0, b1, off))


def glyph(mat, org, u, v, n, a, b, s, off, t):
    """Kana-like abstract glyph in an s x s cell with lower-left corner (a,b)."""
    strokes = [
        (0.1, 0.8, 0.9, 0.8 + t / s), (0.1, 0.45, 0.9, 0.45 + t / s), (0.1, 0.1, 0.9, 0.1 + t / s),
        (0.1, 0.1, 0.1 + t / s, 0.9), (0.9 - t / s, 0.1, 0.9, 0.9), (0.5 - t / (2 * s), 0.1, 0.5 + t / (2 * s), 0.9),
        (0.1, 0.1, 0.5, 0.1 + t / s),
    ]
    for k in rng.sample(range(len(strokes)), rng.randrange(2, 5)):
        x0_, y0_, x1_, y1_ = strokes[k]
        bar(mat, org, u, v, n, a + x0_ * s, b + y0_ * s, a + x1_ * s, b + y1_ * s, off)


def neon_sign(org, u, v, n, cols, rows, cell=1.6, off=0.5, mat=None):
    """Framed grid of glyph cells with origin at the sign's lower-left."""
    mat = mat or rng.choice(NEONS)
    wdt, hgt = cols * cell, rows * cell
    t = max(0.14, cell * 0.11)
    pad = 0.3
    bar(mat, org, u, v, n, -pad, -pad, wdt + pad, -pad + t, off)
    bar(mat, org, u, v, n, -pad, hgt + pad - t, wdt + pad, hgt + pad, off)
    bar(mat, org, u, v, n, -pad, -pad, -pad + t, hgt + pad, off)
    bar(mat, org, u, v, n, wdt + pad - t, -pad, wdt + pad, hgt + pad, off)
    mat2 = mat if rng.random() < 0.75 else rng.choice(NEONS)
    for r in range(rows):
        for c in range(cols):
            if rng.random() < 0.88:
                glyph(mat2, org, u, v, n, c * cell, r * cell, cell, off, t)


FACE = {  # normal -> (u vector along facade as seen from outside)
    "+z": ((0, 0, 1), (1, 0, 0)), "-z": ((0, 0, -1), (-1, 0, 0)),
    "+x": ((1, 0, 0), (0, 0, -1)), "-x": ((-1, 0, 0), (0, 0, 1)),
}


def sign_on_wall(face, x0, x1, z0, z1, y_lo, y_hi, big=False):
    n, u = FACE[face]
    if face == "+z":
        px, pz, wl = x0, z1, x1 - x0
    elif face == "-z":
        px, pz, wl = x1, z0, x1 - x0
    elif face == "+x":
        px, pz, wl = x1, z1, z1 - z0
    else:
        px, pz, wl = x0, z0, z1 - z0
    if big:
        cols, rows, cell = 5, 3, 2.6
    else:
        cols = rng.choice([1, 1, 2])
        rows = rng.randrange(3, 8)
        cell = rng.choice([1.5, 1.8])
    sw = cols * cell + 0.6
    if sw > wl - 2 or y_hi - y_lo < rows * cell + 3:
        return
    a0 = rng.uniform(1.0, wl - sw - 1.0)
    y = rng.uniform(y_lo, y_hi - rows * cell - 1.5)
    org = (px + u[0] * (a0 + 0.3), y, pz + u[2] * (a0 + 0.3))
    neon_sign(org, u, (0, 1, 0), n, cols, rows, cell, 0.45)


# ============================================================ buildings
lots_info = []


def make_building(layer, x0, x1, z0, z1, street_faces, near_crossing=False):
    mb = MBS[layer]
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    H = height_for(cx, cz, layer)
    if layer == "CityFar":
        ntier = 1 if H < 60 else rng.choice([1, 2])
    else:
        ntier = 1 if H < 28 else (rng.choice([1, 2]) if H < 70 else (rng.choice([2, 3]) if H < 140 else rng.choice([3, 4])))
    fracs = sorted(rng.uniform(0.25, 0.8) for _ in range(ntier - 1))
    ys = [0.0] + [H * f for f in fracs] + [H]
    bx0, bx1, bz0, bz1 = x0, x1, z0, z1
    top_rect = None
    for t in range(ntier):
        tier_box(mb, bx0, bx1, bz0, bz1, ys[t], ys[t + 1])
        top_rect = (bx0, bx1, bz0, bz1, ys[t + 1])
        # next tier: shrink footprint, random offset
        w, d = bx1 - bx0, bz1 - bz0
        sw, sd = rng.uniform(0.62, 0.86), rng.uniform(0.62, 0.86)
        nw, nd = w * sw, d * sd
        if nw < 6 or nd < 6:
            ntier = t + 1
            break
        ox = rng.uniform(0, w - nw)
        oz = rng.uniform(0, d - nd)
        bx0, bx1, bz0, bz1 = bx0 + ox, bx0 + ox + nw, bz0 + oz, bz0 + oz + nd
    if layer != "CityFar" and top_rect:
        clutter(mb, top_rect[0], top_rect[1], top_rect[2], top_rect[3], top_rect[4], layer)
    # neon + billboards (near/mid only)
    if layer != "CityFar" and H > 18:
        prob = 0.55 if layer == "CityNear" else 0.30
        for face in street_faces:
            p = prob * (1.4 if face in ("+z", "+x", "-x") else 0.6)
            if near_crossing and face == "+z":
                sign_on_wall(face, x0, x1, z0, z1, 7.0, min(H, 36.0), big=True)
            elif rng.random() < p:
                sign_on_wall(face, x0, x1, z0, z1, 5.0, min(H, 40.0))
        if H > 40 and rng.random() < (0.30 if layer == "CityNear" else 0.18) and top_rect:
            rx0, rx1, rz0, rz1, ry = top_rect
            face = rng.choice(["+z", "+z", "+x", "-x"])
            bw = min(rng.uniform(8, 14), (rx1 - rx0) - 2 if face in ("+z", "-z") else (rz1 - rz0) - 2)
            if bw > 4:
                bxm = (rx0 + rx1) / 2
                bzm = (rz0 + rz1) / 2
                if face == "+z":
                    bzm = rz1 - 1.0
                elif face == "+x":
                    bxm = rx1 - 1.0
                else:
                    bxm = rx0 + 1.0
                org, u, v, n = billboard_frame(mb, bxm, bzm, ry, bw, 5.0, face)
                cell = 1.6
                cols = max(1, int(bw // cell))
                neon_sign(frame_pt(org, u, v, n, (bw - cols * cell) / 2, 0.8, 0), u, v, n, cols, 2, cell, 0.05)


def split(a, b, n, jit=0.25):
    cuts = [a] + sorted(a + (b - a) * (i / n + rng.uniform(-jit, jit) / n) for i in range(1, n)) + [b]
    return cuts


def build_city():
    count = 0
    for i in range(len(XS) - 1):
        for j in range(len(ZS) - 1):
            bx0 = XS[i][0] + XS[i][1] / 2
            bx1 = XS[i + 1][0] - XS[i + 1][1] / 2
            bz0 = ZS[j][0] + ZS[j][1] / 2
            bz1 = ZS[j + 1][0] - ZS[j + 1][1] / 2
            cx, cz = (bx0 + bx1) / 2, (bz0 + bz1) / 2
            layer = layer_of(cx, cz)
            # thin out the +Z far outskirts a little (empty city)
            if cz > 300 and rng.random() < 0.2:
                continue
            if layer == "CityNear":
                lw, rows = rng.uniform(15, 24), 2
            elif layer == "CityMid":
                lw, rows = rng.uniform(22, 32), 2
            else:
                lw, rows = rng.uniform(34, 50), rng.choice([1, 2])
            cols = max(1, round((bx1 - bx0) / lw))
            xcuts = split(bx0, bx1, cols)
            zcuts = split(bz0, bz1, rows, 0.15)
            for a in range(cols):
                for b in range(rows):
                    x0, x1 = xcuts[a] + 0.7, xcuts[a + 1] - 0.7
                    z0, z1 = zcuts[b] + 0.7, zcuts[b + 1] - 0.7
                    if x1 - x0 < 8 or z1 - z0 < 8:
                        continue
                    if math.hypot((x0 + x1) / 2 - TOWER_POS[0], (z0 + z1) / 2 - TOWER_POS[1]) < 60:
                        continue
                    faces = []
                    if b == 0:
                        faces.append("-z")
                    if b == rows - 1:
                        faces.append("+z")
                    if a == 0:
                        faces.append("-x")
                    if a == cols - 1:
                        faces.append("+x")
                    nc = (abs(cx) < 120 and -150 < cz < -10 and b == rows - 1 and abs(cx) > 14)
                    make_building(layer, x0, x1, z0, z1, faces, near_crossing=nc and rng.random() < 0.7)
                    count += 1
    print("LOTS", count)


build_city()


# ============================================================ landmark: generic lattice broadcast tower
def strut(mb, A, B, t, mat):
    d = np.array(B) - np.array(A)
    L = np.linalg.norm(d)
    d = d / L
    ref = np.array((0, 1, 0)) if abs(d[1]) < 0.9 else np.array((1, 0, 0))
    u = np.cross(d, ref)
    u /= np.linalg.norm(u)
    w = np.cross(d, u)
    rings = []
    for P in (A, B):
        P = np.array(P)
        rings.append([tuple(P + t * (math.cos(a) * u + math.sin(a) * w)) for a in (math.pi / 4, 3 * math.pi / 4, 5 * math.pi / 4, 7 * math.pi / 4)])
    # rings are CCW seen from +d
    mb.loft(rings, mat, smooth=False, cap_start=False, cap_end=False)


def build_tower():
    tx, tz = TOWER_POS
    levels = [0, 28, 58, 90, 124, 160, 198, 236, 266]
    def half(y):
        return 24.0 * (1 - y / 280.0) ** 1.6 + 2.2
    mats = [TRED, TWHT, TRED, TWHT, TRED, TWHT, TRED, TWHT]
    for k in range(len(levels) - 1):
        ya, yb = levels[k], levels[k + 1]
        ha, hb = half(ya), half(yb)
        m = mats[k]
        corners = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
        for ci, (sx, sz) in enumerate(corners):
            strut(TOWER, (tx + sx * ha, ya, tz + sz * ha), (tx + sx * hb, yb, tz + sz * hb), 0.7 + 0.5 * (1 - ya / 280), m)
        # horizontal ring at top of the bay
        for ci in range(4):
            (sx0, sz0), (sx1, sz1) = corners[ci], corners[(ci + 1) % 4]
            strut(TOWER, (tx + sx0 * hb, yb, tz + sz0 * hb), (tx + sx1 * hb, yb, tz + sz1 * hb), 0.35, m)
        # diagonals on each face (X bracing)
        for ci in range(4):
            (sx0, sz0), (sx1, sz1) = corners[ci], corners[(ci + 1) % 4]
            strut(TOWER, (tx + sx0 * ha, ya, tz + sz0 * ha), (tx + sx1 * hb, yb, tz + sz1 * hb), 0.28, m)
            strut(TOWER, (tx + sx1 * ha, ya, tz + sz1 * ha), (tx + sx0 * hb, yb, tz + sz0 * hb), 0.28, m)
    # observation decks and mast
    for yd, wd, hd in ((150.0, 15.0, 7.0), (226.0, 9.0, 5.0)):
        TOWER.cyl((tx, yd, tz), wd, hd, 12, TWHT, smooth=False)
        TOWER.cyl((tx, yd + hd, tz), wd, 1.2, 12, TRED, r2=wd * 0.55, smooth=False)
    TOWER.cyl((tx, 266, tz), 2.4, 20, 6, TRED, r2=1.4, smooth=False)
    TOWER.cyl((tx, 286, tz), 1.2, 14, 6, TWHT, r2=0.4, smooth=False)
    TOWER.cyl((tx, 300, tz), 0.4, 6, 6, TRED, r2=0.1, smooth=False)


build_tower()


# ============================================================ road: ground, crosswalks, scramble diagonals, lane marks
def rquad(mb, mat, p0, p1, p2, p3):
    mb.add([p0, p1, p2, p3], [(0, 1, 2, 3)], mat, False)


def flat_rect(mat, x0, z0, x1, z1, y=0.03):
    # normal +Y: CCW seen from above (x right, -z up on screen)
    rquad(ROADMB, mat, (x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0))


def build_road():
    G = 1500.0
    rquad(ROADMB, ROAD, (-G, 0.0, G), (G, 0.0, G), (G, 0.0, -G), (-G, 0.0, -G))
    # zebra crossings on the 4 arms
    p = 0.75
    n = int(28 / (2 * p))
    for i in range(n):
        x = -14 + 0.5 * p + i * 2 * p
        for z0 in (14.0, -20.0):   # beyond the intersection on the avenue arms
            flat_rect(PAINT, x, z0, x + p, z0 + 6)
    m = int(24 / (2 * p))
    for i in range(m):
        z = -12 + 0.5 * p + i * 2 * p
        for x0 in (16.0, -22.0):
            flat_rect(PAINT, x0, z, x0 + 6, z + p)
    # diagonal scramble bands (zebra stripes perpendicular to the travel line)
    for (ax, az, bx, bz) in ((-14.0, 12.0, 14.0, -12.0), (14.0, 12.0, -14.0, -12.0)):
        dx, dz = bx - ax, bz - az
        L = math.hypot(dx, dz)
        dx, dz = dx / L, dz / L
        px, pz = -dz, dx
        k = 0.0
        while k < L - 2.5:
            for s in (-1,):
                bw = 3.2
                c = (ax + dx * (k + 1.5), az + dz * (k + 1.5))
                q = [(c[0] - px * bw / 2, c[1] - pz * bw / 2), (c[0] + px * bw / 2, c[1] + pz * bw / 2),
                     (c[0] + px * bw / 2 + dx * 0.7, c[1] + pz * bw / 2 + dz * 0.7),
                     (c[0] - px * bw / 2 + dx * 0.7, c[1] - pz * bw / 2 + dz * 0.7)]
                pts = [(x, 0.035, z) for x, z in q]
                # make sure the quad faces up
                a, b, c2 = [np.array(v) for v in pts[:3]]
                if np.cross(b - a, c2 - b)[1] < 0:
                    pts = pts[::-1]
                rquad(ROADMB, PAINT, *pts)
            k += 1.5
    # stop lines
    flat_rect(PAINT, -14, 20.5, 14, 21.3)
    flat_rect(PAINT, -14, -21.3, 14, -20.5)
    # lane dashes: avenue (x=0 +-3.5, edges) and streets
    def dashes_z(x, z_from, z_to, w=0.3, dash=3.0, gap=5.0):
        z = z_from
        while z < z_to:
            flat_rect(PAINT, x - w / 2, z, x + w / 2, min(z + dash, z_to))
            z += dash + gap
    def dashes_x(z, x_from, x_to, w=0.3, dash=3.0, gap=5.0):
        x = x_from
        while x < x_to:
            flat_rect(PAINT, x, z - w / 2, min(x + dash, x_to), z + w / 2)
            x += dash + gap
    for x in (-7.0, 0.0, 7.0):
        dashes_z(x, 26, 780)
        dashes_z(x, -780, -26)
    for z in (-6.0, 0.0, 6.0):
        dashes_x(z, 26, 780)
        dashes_x(z, -780, -26)
    for k in range(-8, 9):
        if k == 0:
            continue
        pos = k * PITCH
        if abs(pos) <= 600:
            dashes_z(pos, -600, 600, dash=4.0, gap=8.0)
            dashes_x(pos, -600, 600, dash=4.0, gap=8.0)


build_road()

# ============================================================ build objects
objs = []
for name in ("CityFar", "CityMid", "CityNear"):
    objs.append(MBS[name].build(name))
objs.append(TOWER.build("Landmark"))
objs.append(NEON.build("Neon"))
objs.append(ROADMB.build("Road"))
for o in objs:
    print(o.name, tri_count(o))
report(objs)
export_glb("city", objs)

if "--no-review" not in sys.argv:
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "city_review.py")).read())

"""Katana -> public/models/katana.glb (raw export to assets-src, optimised later).
Origin at tsuba centre, blade +Y, edge faces +X. See docs/reference/asset-contract.md."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import *

clear_scene()
STEEL = material("KatanaSteel", "#2a2f38", metallic=1.0, rough=0.25)
EDGE = material("KatanaEdge", "#e9f1ff", metallic=0.6, rough=0.15, emit="#cfe3ff", emit_strength=0.6)
GOLD = material("KatanaGold", "#C9A45C", metallic=1.0, rough=0.3)
WRAP = material("KatanaWrap", "#C8102E", metallic=0.0, rough=0.7)
LAC = material("KatanaLacquer", "#07080B", metallic=0.1, rough=0.2, coat=1.0)

L = 0.70          # blade length
SORI = 0.030      # curvature: tip displaced to -X (edge side is the concave side)


def dx(y):
    t = y / L
    return -SORI * (0.55 * t * t + 0.45 * t ** 3)


def blade_profile(w, th, ridge_x=0.1, s=0.55):
    """7-point cross-section (x,z) from spine to edge, front and back."""
    sx, ex = -w / 2, w / 2
    shx = ridge_x * w
    hfx = ex + s * (shx - ex)
    hfz = s * th / 2
    return [(sx, th / 2), (shx, th / 2), (hfx, hfz), (ex, 0), (hfx, -hfz), (shx, -th / 2), (sx, -th / 2)]


# ------------------------------------------------------------------ blade
mb = MB()
ts = [0.0, 0.04, 0.2, 0.4, 0.6, 0.8, 0.9, 0.955]
rings = []
for t in ts:
    y = L * t
    k = 1.0 - 0.18 * t
    if t > 0.85:
        k *= 1.0 - 4.0 * (t - 0.85) ** 1.0 * 0.9
    w = 0.032 * k
    th = 0.0072 * (1.0 - 0.4 * t)
    rings.append([(dx(y) + px, y, pz) for px, pz in blade_profile(w, th)])
tip = (dx(L) + 0.003, L, 0.0)
n = 7
mat_of_edge = [STEEL, STEEL, EDGE, EDGE, STEEL, STEEL, STEEL]   # edge i = point i -> i+1
verts = [p for r in rings for p in r] + [tip]
tipi = len(verts) - 1
for mat in (STEEL, EDGE):
    faces = []
    for k in range(len(rings) - 1):
        for i in range(n):
            if mat_of_edge[i] is not mat:
                continue
            j = (i + 1) % n
            faces.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    last = (len(rings) - 1) * n
    for i in range(n):
        if mat_of_edge[i] is mat:
            faces.append((last + i, last + (i + 1) % n, tipi))
    if mat is STEEL:
        faces.append(tuple(reversed(range(n))))    # base cap
    mb.add(verts if mat is STEEL else verts, faces, mat, smooth=False)
# NOTE: add() appended verts twice (once per material); weld below
blade = mb.build("Blade")
bm = bmesh.new(); bm.from_mesh(blade.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(blade.data); bm.free()

# ------------------------------------------------------------------ habaki
mb = MB()
def ell_ring(cx, y, rx, rz, n=14):
    return [(cx + rx * math.sin(2 * math.pi * i / n), y, rz * math.cos(2 * math.pi * i / n)) for i in range(n)]
hy = [0.004, 0.012, 0.030, 0.040]
hr = [(0.0185, 0.0075), (0.0195, 0.0085), (0.0185, 0.0080), (0.0165, 0.0068)]
mb.loft([ell_ring(dx(y), y, rx, rz) for y, (rx, rz) in zip(hy, hr)], GOLD, smooth=True)
habaki = mb.build("Habaki")
recalc_normals(habaki)

# ------------------------------------------------------------------ tsuba (round-oval plate, 4 cut-outs) + collar
mb = MB()
radii = [0.006, 0.017, 0.037, 0.050]
NS = 32
T = 0.0055
ZS = 0.94
def pt(ri, sj, y):
    a = 2 * math.pi * sj / NS
    return (radii[ri] * math.sin(a), y, radii[ri] * math.cos(a) * ZS)
cells = set()
for ri in range(3):
    for sj in range(NS):
        if ri == 1 and (sj % 8) in (2, 3, 4, 5, 6):        # window cut-outs between 4 spokes
            continue
        cells.add((ri, sj))
vidx = {}
def vid(ri, sj, y):
    key = (ri, sj % NS, y)
    if key not in vidx:
        vidx[key] = len(mb.v)
        mb.v.append(pt(ri, sj % NS, y))
    return vidx[key]
for (ri, sj) in cells:
    top = (vid(ri, sj, T / 2), vid(ri, sj + 1, T / 2), vid(ri + 1, sj + 1, T / 2), vid(ri + 1, sj, T / 2))
    bot = (vid(ri, sj, -T / 2), vid(ri + 1, sj, -T / 2), vid(ri + 1, sj + 1, -T / 2), vid(ri, sj + 1, -T / 2))
    for f in (top, bot):
        mb.f.append(f); mb.m.append(mb.slot(GOLD)); mb.s.append(False); mb.uv.append(None)
    # walls where neighbour absent
    nbrs = [((ri - 1, sj), 0, "in"), ((ri + 1, sj), 1, "out"), ((ri, sj - 1), 2, "prev"), ((ri, sj + 1), 3, "next")]
    for (nb, _, kind) in nbrs:
        if nb in cells:
            continue
        if kind == "in":
            q = (vid(ri, sj + 1, T / 2), vid(ri, sj, T / 2), vid(ri, sj, -T / 2), vid(ri, sj + 1, -T / 2))
        elif kind == "out":
            q = (vid(ri + 1, sj, T / 2), vid(ri + 1, sj + 1, T / 2), vid(ri + 1, sj + 1, -T / 2), vid(ri + 1, sj, -T / 2))
        elif kind == "prev":
            q = (vid(ri, sj, T / 2), vid(ri + 1, sj, T / 2), vid(ri + 1, sj, -T / 2), vid(ri, sj, -T / 2))
        else:
            q = (vid(ri + 1, sj + 1, T / 2), vid(ri, sj + 1, T / 2), vid(ri, sj + 1, -T / 2), vid(ri + 1, sj + 1, -T / 2))
        mb.f.append(q); mb.m.append(mb.slot(GOLD)); mb.s.append(False); mb.uv.append(None)
# raised rim ring and collar (fuchi) under the guard
mb.loft([ell_ring(0, -0.0025, 0.0215, 0.0105), ell_ring(0, -0.022, 0.0205, 0.0098)], GOLD, smooth=False)
tsuba = mb.build("Tsuba")
bm = bmesh.new(); bm.from_mesh(tsuba.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(tsuba.data); bm.free()

# ------------------------------------------------------------------ handle (tsuka) with diamond wrap
mb = MB()
H0, H1 = -0.020, -0.262
def hr_at(y):          # slight belly in the middle
    u = (y - H0) / (H1 - H0)
    b = 1.0 + 0.08 * math.sin(math.pi * u)
    return 0.0145 * b, 0.0120 * b
ys = [H0 + (H1 - H0) * i / 12 for i in range(13)]
rings_h = [ell_ring(0, y, *hr_at(y), n=20) for y in ys]
mb.loft(rings_h, WRAP, smooth=True)
# two crossing helical ribbons that follow the oval surface
TURNS = 5.5
SEG = 28
def surf(a, y, lift):
    rx, rz = hr_at(y)
    px, pz = rx * math.sin(a), rz * math.cos(a)
    nx, nz = px / rx ** 2, pz / rz ** 2
    nl = math.hypot(nx, nz)
    return (px + nx / nl * lift, y, pz + nz / nl * lift)
for hand in (1, -1):
    secs = []
    for i in range(int(TURNS * SEG) + 1):
        u = i / (TURNS * SEG)
        y = H0 + (H1 - H0) * u
        a = hand * 2 * math.pi * TURNS * u + (0.0 if hand == 1 else math.pi / 2)
        da = 0.62
        hgt = 0.0016 + (0.0003 if hand == -1 else 0)
        sec = [surf(a + da * k / 3.0, y, -0.0008 if abs(k) == 3 else hgt) for k in range(-3, 4)]
        secs.append(sec)
    mb.loft(secs, WRAP, smooth=True)
# black diamond gaps (hishigami) showing through the red wrap
for k in range(0, int(2 * TURNS)):
    u = (k + 0.25) / (2 * TURNS)
    if not 0.03 < u < 0.97:
        continue
    y = H0 + (H1 - H0) * u
    th = math.pi * (k + 1.25)
    dth, dy = 0.40, 0.0105
    c = surf(th, y, 0.0009)
    pts = [surf(th, y + dy, 0.0006), surf(th + dth, y, 0.0006), surf(th, y - dy, 0.0006), surf(th - dth, y, 0.0006)]
    mb.add([c] + pts, [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1)], LAC, False)
handle = mb.build("Handle")
recalc_normals(handle)

# ------------------------------------------------------------------ pommel (kashira)
mb = MB()
py = [-0.258, -0.262, -0.270, -0.277, -0.281]
pr = [(0.0152, 0.0128), (0.0165, 0.0138), (0.0150, 0.0125), (0.0100, 0.0085), (0.0040, 0.0035)]
mb.loft([ell_ring(0, y, rx, rz, n=18) for y, (rx, rz) in zip(py, pr)], GOLD, smooth=True)
pommel = mb.build("Pommel")
recalc_normals(pommel)

# ------------------------------------------------------------------ sheath (saya) over the blade
mb = MB()
S0, S1 = 0.046, 0.718
def sy(t_y):
    return t_y
sheath_ys = [S0 + (S1 - S0) * i / 13 for i in range(14)]
def sheath_r(y):
    t = y / L
    return 0.0255 * (1 - 0.12 * t), 0.0140 * (1 - 0.12 * t)
ringsS = []
for y in sheath_ys:
    rx, rz = sheath_r(y)
    ringsS.append(ell_ring(dx(y) - 0.0015, y, rx, rz, n=18))
# rounded closed tip
rx, rz = sheath_r(S1)
ringsS.append(ell_ring(dx(S1) - 0.0015, S1 + 0.004, rx * 0.7, rz * 0.7, 18))
ringsS.append(ell_ring(dx(S1) - 0.0015, S1 + 0.007, rx * 0.35, rz * 0.35, 18))
mb.loft(ringsS, LAC, smooth=True)
# gold mouth ring (koiguchi) and end cap (kojiri)
mouth = [(0.046, 1.06), (0.050, 1.10), (0.066, 1.10), (0.070, 1.06)]
mb.loft([ell_ring(dx(y) - 0.0015, y, sheath_r(y)[0] * k, sheath_r(y)[1] * k, 18) for y, k in mouth], GOLD, smooth=False)
cap = [(0.668, 1.06), (0.672, 1.09), (0.712, 1.09), (0.719, 0.95), (0.724, 0.60), (0.726, 0.25)]
mb.loft([ell_ring(dx(y) - 0.0015, y, sheath_r(y)[0] * k, sheath_r(y)[1] * k, 18) for y, k in cap], GOLD, smooth=False)
# small knob (kurikata) on the back
mb.box((dx(0.12) - 0.0015 - 0.0255, 0.12, 0.0), (0.008, 0.026, 0.012), GOLD, smooth=False)
sheath = mb.build("Sheath")
recalc_normals(sheath)

report()
for ob in bpy.data.objects:
    if ob.type == "MESH":
        for p in ob.data.polygons:
            pass
export_glb("katana")

if "--no-review" not in sys.argv:
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.rotation_euler.y = math.radians(-50)      # lay it diagonally for the 16:9 sheet
    review_sheet("katana", (0.35, 0.3, 2.3), (-0.12, 0.12, 0.0), lens=50, key_energy=1500)
    sheath.hide_render = True
    review_sheet("katana_blade", (0.35, 0.3, 2.3), (-0.12, 0.12, 0.0), lens=50, key_energy=1500)
    review_sheet("katana_detail", (0.15, -0.02, 0.45), (0.0, -0.04, 0.0), lens=50, key_energy=400)

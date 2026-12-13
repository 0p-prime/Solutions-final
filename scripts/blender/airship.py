"""Airship -> airship.glb. ~80 m long along +X, origin at the envelope centre.
Nodes: Envelope, Fins, Gondola, Panel (UV 0-1, +Z side), Lights."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import *

clear_scene()
SKIN = material("AirshipSkin", "#2A3140", metallic=0.1, rough=0.55)
TRIM = material("AirshipTrim", "#8c7440", metallic=0.6, rough=0.5)
PANEL = material("AirshipPanel", "#1a1208", metallic=0.0, rough=0.6, emit="#b8925a", emit_strength=0.35)
LIGHT = material("AirshipLights", "#ff2030", metallic=0.0, rough=0.4, emit="#ff1020", emit_strength=6.0)

HL, R = 40.0, 10.5          # half length, max radius
SEG = 20


def prof(x):
    u = max(-1.0, min(1.0, x / HL))
    k = 0.55 if u > 0 else 0.62          # blunter nose, finer tail
    return R * max(1e-3, (1 - u * u)) ** k


def ring_at(x, k=1.0, seg=SEG, yoff=0.0):
    r = prof(x) * k
    return [(x, yoff + r * math.sin(2 * math.pi * i / seg), r * math.cos(2 * math.pi * i / seg)) for i in range(seg)]


# ---- envelope with subtle rib bands + gold bands
mb = MB()
xs = []
N = 34
for i in range(N + 1):
    u = -0.995 + 1.99 * i / N
    xs.append(HL * u)
rings = []
ribs = {i for i in range(4, N - 2, 3)}
for i, x in enumerate(xs):
    rings.append(ring_at(x))
    if i in ribs:
        h = 0.5 * (xs[1] - xs[0])
        rings.append(ring_at(x + h * 0.6, 1.012))
        rings.append(ring_at(x + h * 1.0, 1.012))
        rings.append(ring_at(x + h * 1.4, 1.0))
# rings must be ordered by x: rib rings sit between xs[i] and xs[i+1]; fine as h<=gap
mb.loft(rings, SKIN, smooth=True)
for xb in (24.0, -26.0):
    mb.loft([ring_at(xb - 0.5, 1.0), ring_at(xb - 0.3, 1.035), ring_at(xb + 0.3, 1.035), ring_at(xb + 0.5, 1.0)], TRIM, smooth=False, cap_start=False, cap_end=False)
env = mb.build("Envelope")
recalc_normals(env)

# ---- tail fins (+ shaped): flat tapered plates
mb = MB()
FT = 0.7
def fin(angle):
    ca, sa = math.cos(angle), math.sin(angle)
    # polygon in (x, radial) plane: root inside the hull, swept tip
    poly = [(-20.0, 5.0), (-39.5, 3.0), (-42.5, 17.0), (-36.0, 17.0)]
    # outward-facing in thickness direction t (tangential)
    verts = []
    for side_t in (FT / 2, -FT / 2):
        for (x, rr) in poly:
            # radial dir (0, sa, ca) ; tangential (0, ca, -sa)
            verts.append((x, rr * sa + side_t * ca, rr * ca - side_t * sa))
    n = 4
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    for i in range(n):
        faces.append((i, n + i, n + (i + 1) % n, (i + 1) % n))
    mb.add(verts, faces, SKIN, False)
for a in (0.0, math.pi / 2, math.pi, 3 * math.pi / 2):
    fin(a)
fins = mb.build("Fins")
recalc_normals(fins)

# ---- gondola
mb = MB()
GX, GY = 4.0, -(R + 4.6)
def rrect(x, y, w, h, n=8):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n + math.pi / 8
        pts.append((x, y + math.sin(a) * h / 2 * 1.08, math.cos(a) * w / 2 * 1.08))
    return pts
gx = [(-8.5, 0.15), (-7.0, 0.8), (-3.0, 1.0), (4.0, 1.0), (7.5, 0.85), (9.0, 0.45), (9.8, 0.15)]
mb.loft([rrect(GX + x, GY, 5.6 * k, 4.0 * k) for x, k in gx], SKIN, smooth=False)
# roof rail + keel in gold
mb.box((GX, GY + 2.1, 0), (14.0, 0.25, 1.4), TRIM, smooth=False)
mb.box((GX, GY - 2.1, 0), (13.0, 0.25, 0.9), TRIM, smooth=False)
# struts to the envelope
for dx_ in (-4.5, 3.0, 8.5):
    for sz in (-1.3, 1.3):
        xx = GX + dx_
        ytop = -prof(xx) * math.sqrt(max(0.0, 1 - (sz / max(prof(xx), 1e-3)) ** 2)) + 0.4
        ybot = GY + 2.0
        mb.box((xx, (ytop + ybot) / 2, sz), (0.35, ytop - ybot, 0.35), TRIM, smooth=False)
gond = mb.build("Gondola")
recalc_normals(gond)

# ---- panel: curved grid hugging the +Z flank, UV 0-1
mb = MB()
NX, NY = 14, 4
X0, X1 = -23.0, 17.0
TH = math.radians(26)
verts, uvs, faces = [], [], []
for j in range(NY + 1):
    for i in range(NX + 1):
        x = X0 + (X1 - X0) * i / NX
        th = -TH + 2 * TH * j / NY
        r = prof(x) * 1.02 + 0.06
        verts.append((x, r * math.sin(th), r * math.cos(th)))
        uvs.append((i / NX, j / NY))
for j in range(NY):
    for i in range(NX):
        a, b, c, d = j * (NX + 1) + i, j * (NX + 1) + i + 1, (j + 1) * (NX + 1) + i + 1, (j + 1) * (NX + 1) + i
        faces.append((a, b, c, d))
fuv = [[uvs[k] for k in f] for f in faces]
mb.add(verts, faces, PANEL, True, fuv)
panel = mb.build("Panel")
recalc_normals(panel)

# ---- nav lights (tiny low-poly beads)
mb = MB()
def bead(c, r=0.42):
    rings_ = []
    for (dy, k) in ((-1, 0.0), (-0.5, 0.87), (0.5, 0.87), (1, 0.0)):
        rings_.append(None)
    pts = []
    n = 6
    vs = [(c[0], c[1] - r, c[2]), (c[0], c[1] + r, c[2])]
    mid = []
    for lv, kk, yy in ((0, 0.9, -0.45), (1, 1.0, 0.0), (2, 0.9, 0.45)):
        mid.append([(c[0] + math.cos(2 * math.pi * i / n) * r * kk, c[1] + yy * r, c[2] + math.sin(2 * math.pi * i / n) * r * kk) for i in range(n)])
    verts_ = vs + [p for ring_ in mid for p in ring_]
    fcs = []
    for i in range(n):
        j = (i + 1) % n
        fcs.append((0, 2 + j, 2 + i))
        for l in range(2):
            fcs.append((2 + l * n + i, 2 + l * n + j, 2 + (l + 1) * n + j, 2 + (l + 1) * n + i))
        fcs.append((1, 2 + 2 * n + i, 2 + 2 * n + j))
    mb.add(verts_, fcs, LIGHT, False)
tip = 17.2
for c in [(-39.0, tip + 0.6, 0.0), (-39.0, -tip - 0.6, 0.0), (-39.0, 0.0, tip + 0.6), (-39.0, 0.0, -tip - 0.6),
          (HL - 1.2, 0.5, 0.0), (GX + 9.6, GY - 0.2, 0.0), (GX - 8.2, GY - 0.2, 0.0)]:
    bead(c)
lights = mb.build("Lights")
recalc_normals(lights)

report()
export_glb("airship")
bb = [Vector(c) for o in (env,) for c in o.bound_box]
print("ENVELOPE LENGTH", max(v.x for v in bb) - min(v.x for v in bb))

if "--no-review" not in sys.argv:
    review_sheet("airship", (70, 20, 150), (-2, -5, 0), lens=45, key_energy=3000, light_scale=14)

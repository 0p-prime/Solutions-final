"""Samurai -> samurai.glb. Faceless stylised low-poly figure, ~1.8 m, facing +Z, feet at y=0.
Calm ready stance: left hand (viewer's right, +X) on the hilt of the sheathed katana at the left hip."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import *

clear_scene()
CLOTH = material("SamuraiCloth", "#16181e", metallic=0.0, rough=0.9)
mb = MB()
add = lambda *a, **k: mb.loft(*a, **k)


def norm(v):
    l = math.sqrt(sum(c * c for c in v))
    return tuple(c / l for c in v)


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def ring_dir(c, d, r1, r2, n=8, ref=(0, 0, 1), phase=0.0):
    d = norm(d)
    u = norm(cross(d, ref))
    w = cross(d, u)
    out = []
    for i in range(n):
        a = phase + 2 * math.pi * i / n
        out.append(tuple(c[k] + r1 * math.cos(a) * u[k] + r2 * math.sin(a) * w[k] for k in range(3)))
    return out


def limb(path, radii, mat=CLOTH, n=8, ref=(0, 0, 1), smooth=True):
    rings = []
    for i, p in enumerate(path):
        a = path[max(i - 1, 0)]
        b = path[min(i + 1, len(path) - 1)]
        d = (b[0] - a[0], b[1] - a[1], b[2] - a[2])
        r1, r2 = radii[i] if isinstance(radii[i], tuple) else (radii[i], radii[i])
        rings.append(ring_dir(p, d, r1, r2, n, ref))
    mb.loft(rings, mat, smooth=smooth)


def ey(y, rx, rz, cx=0.0, cz=0.0, n=12, pleat=0.0):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        k = 1 + pleat * (1 if i % 2 else -1)
        pts.append((cx + rx * k * math.sin(a), y, cz + rz * k * math.cos(a)))
    return pts


def blob(c, rx, ry, rz, n=10, rings=6, smooth=True):
    rs = []
    for j in range(1, rings):
        t = math.pi * j / rings
        y = c[1] - ry * math.cos(t)
        k = math.sin(t)
        rs.append(ey(y, rx * k, rz * k, c[0], c[2], n))
    mb.loft(rs, CLOTH, smooth=smooth)


# ---------------------------------------------------------------- legs / hakama (wide flared trousers)
for sx, fz in ((-1, 0.03), (1, 0.0)):
    cx = sx * 0.125
    rings = [ey(1.03, 0.17, 0.15, cx, 0.0, 12, 0.0),
             ey(0.80, 0.19, 0.17, cx, 0.0, 12, 0.05),
             ey(0.45, 0.185, 0.165, cx, 0.012, 12, 0.07),
             ey(0.10, 0.155, 0.14, cx + sx * 0.02, 0.03 + fz, 12, 0.07),
             ey(0.07, 0.14, 0.125, cx + sx * 0.02, 0.03 + fz, 12, 0.0)]
    mb.loft(rings, CLOTH, smooth=False)
    mb.box((cx + sx * 0.02, 0.03, 0.12 + fz), (0.10, 0.06, 0.27), CLOTH, smooth=False, taper=(0.9, 0.8))

# ---------------------------------------------------------------- hip layer (haori skirt), obi
mb.loft([ey(1.07, 0.19, 0.14, n=14), ey(0.90, 0.225, 0.17, n=14, pleat=0.03), ey(0.76, 0.25, 0.185, n=14, pleat=0.05), ey(0.60, 0.27, 0.20, 0.0, -0.035, n=14, pleat=0.06)], CLOTH, smooth=False)
mb.loft([ey(0.98, 0.20, 0.15, n=14), ey(1.10, 0.20, 0.15, n=14)], CLOTH, smooth=True)
mb.box((0.0, 1.03, -0.18), (0.16, 0.10, 0.07), CLOTH, smooth=False)      # obi knot

# ---------------------------------------------------------------- torso + shoulders
mb.loft([ey(1.08, 0.185, 0.135, n=14), ey(1.22, 0.18, 0.13, n=14), ey(1.36, 0.20, 0.13, n=14), ey(1.46, 0.23, 0.115, n=14),
         ey(1.51, 0.13, 0.09, n=14), ey(1.54, 0.06, 0.06, n=14)], CLOTH, smooth=True)
for sx in (-1, 1):
    mb.box((sx * 0.265, 1.46, 0.0), (0.21, 0.05, 0.20), CLOTH, smooth=False, taper=(0.6, 0.8))
mb.box((0.0, 1.38, 0.11), (0.12, 0.20, 0.03), CLOTH, smooth=False, taper=(1.4, 1.0))   # collar overlap

# ---------------------------------------------------------------- neck + head + topknot
limb([(0, 1.52, 0.0), (0, 1.60, 0.01)], [0.05, 0.047], n=8)
blob((0.0, 1.66, 0.012), 0.094, 0.118, 0.106, n=10, rings=6)
limb([(0.0, 1.74, -0.045), (0.0, 1.78, -0.08), (0.0, 1.835, -0.06)], [0.028, 0.022, 0.012], n=6)
mb.box((0.0, 1.705, -0.088), (0.15, 0.035, 0.03), CLOTH, smooth=False)

# ---------------------------------------------------------------- arms
# right arm (character's right, -X): relaxed, wide hanging sleeve
limb([(-0.25, 1.44, 0.0), (-0.30, 1.21, 0.035), (-0.285, 1.0, 0.09)], [0.052, 0.056, 0.040], n=8)
mb.loft([ey(1.22, 0.035, 0.08, -0.325, 0.04, 10), ey(1.02, 0.045, 0.105, -0.335, 0.05, 10), ey(0.84, 0.04, 0.10, -0.335, 0.06, 10)], CLOTH, smooth=False)
blob((-0.28, 0.95, 0.10), 0.03, 0.045, 0.03, n=8, rings=4)
# left arm (+X): out to the elbow, forearm to the hilt
limb([(0.25, 1.44, 0.0), (0.345, 1.22, 0.03), (0.25, 1.15, 0.20), (0.135, 1.125, 0.285)],
     [0.052, 0.054, 0.046, 0.04], n=8)
mb.loft([ey(1.22, 0.035, 0.08, 0.375, 0.05, 10), ey(1.04, 0.045, 0.105, 0.385, 0.06, 10), ey(0.88, 0.04, 0.10, 0.385, 0.07, 10)], CLOTH, smooth=False)
blob((0.12, 1.12, 0.295), 0.04, 0.042, 0.04, n=8, rings=4)

# ---------------------------------------------------------------- sheathed sword at the left hip
K = (0.08, 1.14, 0.42)          # kashira (pommel)
D = norm((0.30, -0.18, -0.94))   # kashira -> kojiri
def P(s):
    return tuple(K[i] + D[i] * s for i in range(3))
up = (0.0, 1.0, 0.0)
limb([P(0.0), P(0.12), P(0.27)], [(0.017, 0.015)] * 3, n=8, ref=up, smooth=True)
mb.loft([ring_dir(P(0.275), D, 0.05, 0.044, 12, up), ring_dir(P(0.292), D, 0.05, 0.044, 12, up)], CLOTH, smooth=False)
limb([P(0.30), P(0.55), P(0.85), P(1.15)], [(0.036, 0.022)] * 3 + [(0.026, 0.017)], n=10, ref=up, smooth=True)

obj = mb.build("Samurai")
recalc_normals(obj)
report()
bb = [c for c in obj.bound_box]
print("BBOX z-up space: Zmin %.3f Zmax %.3f" % (min(v[2] for v in bb), max(v[2] for v in bb)))
export_glb("samurai")

if "--no-review" not in sys.argv:
    review_sheet("samurai", (3.0, 1.6, 4.8), (0.1, 0.9, 0.0), lens=50, key_energy=900)
    # silhouette views
    for nm, loc in (("samurai_side", (5.0, 1.0, 0.0)), ("samurai_front", (0.0, 1.0, 5.0))):
        review_sheet(nm, loc, (0.1, 0.9, 0.0), lens=50, key_energy=900)

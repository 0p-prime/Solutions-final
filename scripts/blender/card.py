"""Card -> card.glb: two pre-split halves (CardLeft above the diagonal, CardRight below).
2.5 x 3.5 m, 0.02 thick, corner radius 0.12, origin at card centre, front faces +Z."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import *

clear_scene()
FRONT = material("CardFront", "#14171f", metallic=0.0, rough=0.5)
BACK = material("CardBack", "#C8102E", metallic=0.0, rough=0.5)
EDGE = material("CardEdge", "#C9A45C", metallic=0.8, rough=0.35)

W, H, T, R = 2.5, 3.5, 0.02, 0.12
SEG = 6
A = (-1.25, -0.9)
B = (1.25, 0.9)


def outline():
    pts = []
    cs = [(W / 2 - R, H / 2 - R, 0), (-W / 2 + R, H / 2 - R, 90), (-W / 2 + R, -H / 2 + R, 180), (W / 2 - R, -H / 2 + R, 270)]
    for cx, cy, a0 in cs:
        for i in range(SEG + 1):
            a = math.radians(a0 + 90 * i / SEG)
            pts.append((cx + R * math.cos(a), cy + R * math.sin(a)))
    return pts   # CCW


def side(p):
    # >0 = upper-left of the line A->B
    return (B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0])


def clip(poly, sign):
    out = []
    n = len(poly)
    for i in range(n):
        p, q = poly[i], poly[(i + 1) % n]
        sp, sq = side(p) * sign, side(q) * sign
        if sp >= 0:
            out.append(p)
        if (sp > 0 and sq < 0) or (sp < 0 and sq > 0):
            t = sp / (sp - sq)
            out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
    return out


def half(name, poly):
    mb = MB()
    n = len(poly)
    z = T / 2
    uvf = [((x + W / 2) / W, (y + H / 2) / H) for x, y in poly]
    uvb = [(1 - u, v) for u, v in uvf]
    # front (CCW from +z), back (reverse)
    mb.add([(x, y, z) for x, y in poly], [tuple(range(n))], FRONT, False, [uvf])
    mb.add([(x, y, -z) for x, y in poly], [tuple(reversed(range(n)))], BACK, False, [list(reversed(uvb))])
    # rim
    vs = [(x, y, z) for x, y in poly] + [(x, y, -z) for x, y in poly]
    faces = [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    # outward: poly is CCW so (i, i+1) edge outward normal is right-hand; order chosen below
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    mb.add(vs, faces, EDGE, False)
    ob = mb.build(name)
    recalc_normals(ob)
    return ob


poly = outline()
half("CardLeft", clip(poly, +1))
half("CardRight", clip(poly, -1))
report()
export_glb("card")

if "--no-review" not in sys.argv:
    # review sheet with a simple 3/4 view, halves nudged apart so the cut is visible
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.location = (V(-0.07, 0.10, 0) if o.name == "CardLeft" else V(0.07, -0.10, 0))
    review_sheet("card", (6.0, 2.0, 11.0), (0, 0, 0), lens=50, key_energy=1200)

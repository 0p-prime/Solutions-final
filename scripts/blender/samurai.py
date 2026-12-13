"""Samurai -> samurai.glb. Faceless stylised figure, ~1.8 m, facing +Z, feet at y=0.
Elegant silhouette: tapered torso, long flowing haori, hanging flared sleeves, bell-shaped hakama,
bowed head with topknot. Left hand (+X side) rests on the sheathed katana at the left hip, sheath angled back."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import *

clear_scene()
CLOTH = material("SamuraiCloth", "#16181e", metallic=0.0, rough=0.9)
mb = MB()
N = 24


def norm(v):
    l = math.sqrt(sum(c * c for c in v))
    return tuple(c / l for c in v)


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def ring_dir(c, d, r1, r2, n=10, ref=(0, 0, 1)):
    d = norm(d)
    u = norm(cross(d, ref))
    w = cross(d, u)
    return [tuple(c[k] + r1 * math.cos(2 * math.pi * i / n) * u[k] + r2 * math.sin(2 * math.pi * i / n) * w[k] for k in range(3)) for i in range(n)]


def limb(path, radii, n=10, ref=(0, 0, 1), smooth=True):
    rings = []
    for i, p in enumerate(path):
        a, b = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
        r1, r2 = radii[i] if isinstance(radii[i], tuple) else (radii[i], radii[i])
        rings.append(ring_dir(p, (b[0] - a[0], b[1] - a[1], b[2] - a[2]), r1, r2, n, ref))
    mb.loft(rings, CLOTH, smooth=smooth)


def ey(y, rx, rz, cx=0.0, cz=0.0, n=N, pleat=0.0):
    return [(cx + rx * (1 + pleat * math.cos(6 * 2 * math.pi * i / n)) * math.sin(2 * math.pi * i / n), y,
             cz + rz * (1 + pleat * math.cos(6 * 2 * math.pi * i / n)) * math.cos(2 * math.pi * i / n)) for i in range(n)]


def blob(c, rx, ry, rz, n=12, rings=7):
    rs = []
    for j in range(1, rings):
        t = math.pi * j / rings
        rs.append(ey(c[1] - ry * math.cos(t), rx * math.sin(t), rz * math.sin(t), c[0], c[2], n))
    mb.loft(rs, CLOTH, smooth=True)


# hakama: bell that spreads toward the ground
mb.loft([ey(1.04, 0.18, 0.13), ey(0.92, 0.21, 0.15, pleat=0.01), ey(0.72, 0.27, 0.19, 0, -0.005, pleat=0.025),
         ey(0.46, 0.35, 0.25, 0, -0.015, pleat=0.035), ey(0.20, 0.41, 0.30, 0, -0.02, pleat=0.04), ey(0.035, 0.43, 0.32, 0, -0.02, pleat=0.04)], CLOTH, smooth=True)
# tiny toes peeking out at the hem
for sx in (-1, 1):
    blob((sx * 0.11, 0.028, 0.30), 0.045, 0.028, 0.08, n=8, rings=4)

# haori: tapered torso + long flowing skirt (longer and fuller at the back)
mb.loft([ey(1.43, 0.20, 0.115, 0, 0.0), ey(1.30, 0.175, 0.12, 0, 0.0), ey(1.16, 0.175, 0.13, 0, 0.0), ey(1.04, 0.205, 0.15, 0, -0.005),
         ey(0.88, 0.26, 0.185, 0, -0.03, pleat=0.02), ey(0.72, 0.30, 0.215, 0, -0.055, pleat=0.035), ey(0.58, 0.335, 0.245, 0, -0.085, pleat=0.04)], CLOTH, smooth=True)
# shoulders / neck base
mb.loft([ey(1.43, 0.20, 0.115), ey(1.47, 0.15, 0.10), ey(1.51, 0.085, 0.075), ey(1.53, 0.055, 0.055)], CLOTH, smooth=True)
# obi bump at the waist (shows through the open haori)
mb.loft([ey(1.0, 0.205, 0.155, 0, 0.012), ey(1.08, 0.205, 0.155, 0, 0.012)], CLOTH, smooth=True)

# neck + bowed head + topknot
limb([(0, 1.50, 0.0), (0, 1.58, 0.02), (0, 1.62, 0.04)], [0.048, 0.044, 0.044], ref=(1, 0, 0))
blob((0.0, 1.665, 0.05), 0.088, 0.112, 0.10, n=14, rings=8)
limb([(0.0, 1.735, -0.01), (0.0, 1.77, -0.07), (0.0, 1.80, -0.125), (0.0, 1.80, -0.15)], [0.032, 0.026, 0.02, 0.012], n=8, ref=(1, 0, 0))

# right arm (-X): relaxed; wide sleeve hanging and flaring
limb([(-0.19, 1.42, 0.0), (-0.235, 1.20, 0.02), (-0.255, 0.99, 0.07)], [0.05, 0.05, 0.04])
mb.loft([ey(1.31, 0.042, 0.085, -0.25, 0.03, 16), ey(1.12, 0.055, 0.115, -0.275, 0.04, 16), ey(0.94, 0.085, 0.14, -0.32, 0.055, 16),
         ey(0.80, 0.115, 0.165, -0.355, 0.075, 16), ey(0.74, 0.12, 0.17, -0.36, 0.10, 16)], CLOTH, smooth=True)
blob((-0.255, 0.96, 0.10), 0.03, 0.045, 0.03, n=8, rings=5)
# left arm (+X): bent, hand resting on the hilt
limb([(0.19, 1.42, 0.0), (0.29, 1.20, 0.04), (0.21, 1.14, 0.18), (0.14, 1.12, 0.27)], [0.05, 0.05, 0.044, 0.038])
mb.loft([ey(1.25, 0.042, 0.09, 0.31, 0.05, 16), ey(1.07, 0.055, 0.12, 0.335, 0.06, 16), ey(0.90, 0.085, 0.145, 0.375, 0.07, 16),
         ey(0.77, 0.11, 0.165, 0.405, 0.08, 16), ey(0.71, 0.115, 0.17, 0.41, 0.10, 16)], CLOTH, smooth=True)
blob((0.125, 1.12, 0.285), 0.04, 0.042, 0.04, n=8, rings=5)

# sheathed katana: sheath angled back and slightly up behind the hip
K = (0.13, 1.12, 0.36)
D = norm((0.33, 0.06, -0.94))
P = lambda s: tuple(K[i] + D[i] * s for i in range(3))
up = (0.0, 1.0, 0.0)
limb([P(0.0), P(0.13), P(0.27)], [(0.017, 0.015)] * 3, n=10, ref=up)
mb.loft([ring_dir(P(0.275), D, 0.05, 0.043, 14, up), ring_dir(P(0.292), D, 0.05, 0.043, 14, up)], CLOTH, smooth=False)
limb([P(0.30), P(0.6), P(0.95), P(1.28)], [(0.036, 0.022)] * 3 + [(0.026, 0.017)], n=12, ref=up)
limb([P(1.28), P(1.31)], [(0.026, 0.017), (0.012, 0.008)], n=12, ref=up)

obj = mb.build("Samurai")
recalc_normals(obj)
report()
zs = [v[2] for v in obj.bound_box]
print("HEIGHT", max(zs), "MIN", min(zs))
export_glb("samurai")


def silhouette(name, loc, tgt=(0.1, 0.95, 0), moon_pos=(0.0, 1.1, -7.0), r=2.6):
    sc = setup_render(1280, 720, 32)
    set_world("#050507", strength=1.0)
    for o in list(bpy.data.objects):
        if o.type in ("LIGHT", "CAMERA") or o.name == "Moon":
            bpy.data.objects.remove(o)
    add_moon(pos=moon_pos, radius=r)
    black = bpy.data.materials.new("Black")
    black.use_nodes = True
    black.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0, 0, 0, 1)
    obj.data.materials.clear()
    obj.data.materials.append(black)
    add_camera(loc, tgt, 50)
    render_to(os.path.join(SCRATCH, name + ".png"))


if "--no-review" not in sys.argv:
    review_sheet("samurai", (3.0, 1.6, 4.8), (0.05, 0.9, 0.0), lens=50, key_energy=900)
    silhouette("samurai_silhouette", (0.0, 1.1, 6.5), moon_pos=(0.0, 1.1, -7.0))
    silhouette("samurai_34", (3.4, 1.2, 5.2), moon_pos=(-2.0, 1.1, -7.0))
    silhouette("samurai_sidesil", (6.5, 1.1, 0.5), moon_pos=(-7.0, 1.1, 0.0))

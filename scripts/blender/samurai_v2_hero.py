"""Samurai v2 hero build (steps S2-S6): MPFB2 body + rig, procedural kozane armour,
helmet with the Blade-and-Moon maedate, half-mask, hakama (cloth sim), scarf (cloth sim).

  blender -b --python-exit-code 1 -P samurai_v2_hero.py            (needs the MPFB extension enabled)
Writes assets-src/samurai_v2_hero.blend.  Poses / renders / web export live in sibling scripts.
"""
import bpy, bmesh, math, os, sys, random
from math import pi, sin, cos, sqrt, atan2, radians, exp
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import importlib, samurai_v2_lib as L
importlib.reload(L)
from samurai_v2_lib import *

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "assets-src", "samurai_v2_hero.blend")

bpy.ops.wm.read_factory_settings(use_empty=False)
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)

import bl_ext.user_default.mpfb  # noqa  (extension must be installed in the user profile)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService

DZ = 0.835 + 0.026      # MPFB rig sits ~0.835 below the mesh; +0.026 lifts the soles to z=0

# ================================================================= body + rig
md = TargetService.get_default_macro_info_dict()
md.update(gender=1.0, age=0.5, muscle=0.7, weight=0.45, height=0.5, proportions=0.6)
md["race"] = {"asian": 0.6, "caucasian": 0.2, "african": 0.2}
body = HumanService.create_human(mask_helpers=False, detailed_helpers=False, extra_vertex_groups=False,
                                 feet_on_ground=True, scale=0.1, macro_detail_dict=md)
rig = HumanService.add_builtin_rig(body, "game_engine", import_weights=True)
body.name, rig.name = "Body", "Armature"
rig.data.name = "ArmatureData"

# drop helper geometry
bpy.context.view_layer.objects.active = body
if body.data.shape_keys:
    bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
gi = {g.name: g.index for g in body.vertex_groups}
hg = {gi[n] for n in ("HelperGeometry", "JointCubes") if n in gi}
bm = bmesh.new()
bm.from_mesh(body.data)
dl = bm.verts.layers.deform.active
kill = [v for v in bm.verts if any(k in hg and w > 0.01 for k, w in v[dl].items())]
bmesh.ops.delete(bm, geom=kill, context="VERTS")
for v in bm.verts:
    v.co.z += 0.026
bm.to_mesh(body.data)
bm.free()
for n in ("HelperGeometry", "JointCubes", "body"):
    if n in body.vertex_groups:
        body.vertex_groups.remove(body.vertex_groups[n])
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for eb in rig.data.edit_bones:
    eb.head.z += DZ
    eb.tail.z += DZ
bpy.ops.object.mode_set(mode="OBJECT")
bpy.context.view_layer.update()
print("BODY verts", len(body.data.vertices), "tris", sum(len(p.vertices) - 2 for p in body.data.polygons))

dom = {}
names = {g.index: g.name for g in body.vertex_groups}
for v in body.data.vertices:
    gs = [(g.weight, names[g.group]) for g in v.groups]
    dom[v.index] = max(gs)[1] if gs else "pelvis"

# ---- body materials by region
skin_leather = mat_cloth("S_leather_glove", "#241a15", 0.55, 0.3, "#3a2a20")
hood = mat_cloth("S_hood_black", "#0b0b0e", 0.95, 1.0)
kimono = mat_cloth("S_kimono_indigo", "#14161f", 0.9, 1.0, "#1f2330")
tabi = mat_cloth("S_tabi", "#cfc8b4", 0.9, 1.0, "#b9b19a")
for m in (hood, skin_leather, kimono, tabi):
    body.data.materials.append(m)
idx = {"hood": 0, "glove": 1, "kimono": 2, "tabi": 3}
for p in body.data.polygons:
    ds = [dom[i] for i in p.vertices]
    d = max(set(ds), key=ds.count)
    zc = sum(body.data.vertices[i].co.z for i in p.vertices) / len(p.vertices)
    if d in ("head", "neck_01"):
        p.material_index = idx["hood"]
    elif d.startswith(("hand", "index", "middle", "ring", "pinky", "thumb")):
        p.material_index = idx["glove"]
    elif d.startswith(("foot", "ball")) or (d.startswith("calf") and zc < 0.10):
        p.material_index = idx["tabi"]
    else:
        p.material_index = idx["kimono"]

# ================================================================= landmarks
def bone(n):
    b = rig.data.bones[n]
    return rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local

HD, TL = {}, {}
for b in rig.data.bones:
    HD[b.name], TL[b.name] = bone(b.name)

parts = []   # (object, bone)
spec_all = []

def mats4():
    return armour_mats()

def finish(P, name, bonename, bevel=True, smooth=False, extra=None):
    for sp in P.specs:
        spec_all.append(dict(sp, bone=bonename, part=name))
    o = P.to_object(name, mats4(), bevel=bevel, smooth=smooth)
    parts.append((o, bonename))
    return o

LACQ, SILK, GOLD, IRON = 0, 1, 2, 3

# ---------------------------------------------------------------- do (cuirass)
def build_do():
    P = PartBuilder(11)
    zs = [0.93, 1.04, 1.16, 1.29, 1.37]
    rx = [0.205, 0.192, 0.200, 0.214, 0.205]
    ry = [0.150, 0.140, 0.140, 0.148, 0.135]
    S = poly_ring_surf(zs, rx, ry, cx=0.0, cy=-0.05, rot=pi / 2)
    P.rows(S, nrows=11, ncols=38, v0=0.0, v1=1.0, lap=0.30, thick=0.0034, row_off=0.0013, band=0, knots=True,
           band_pos=0.15, band_h=0.0115)
    # gold hem along the bottom + top edge
    P.hband(S, 0, 1, 0.995, 0.010, 0.0035 + 11 * 0.0013 + 0.001, MAT_GOLD, 76)
    P.hband(S, 0, 1, 0.012, 0.010, 0.0035 + 0.0012, MAT_GOLD, 76)
    # munaita-ita: smooth chest plate on the front with gold frame + cords
    chest = Surf(lambda u, v: Vector((0.0 + (u - 0.5) * 0.30, -0.198 + 0.026 * (1 - (2 * u - 1) ** 2) * -1 + 0.0 * v, 1.355 - v * 0.115)), ref=(0, 0, 1.3))
    P.smooth_shell(chest, 14, 6, mat=MAT_IRON, off=0.0125, thick=0.004)
    for (u, v) in ((0.0, 0.0), (1.0, 0.0), (0.0, 1.0), (1.0, 1.0), (0.5, 0.0)):
        P.rivet(chest.p(u, v) + chest.n(u, v) * 0.0178, chest.n(u, v), 0.0045)
    P.hband(chest, 0, 1, 0.0, 0.010, 0.0125 + 0.004, MAT_GOLD, 14)
    P.hband(chest, 0, 1, 1.0, 0.010, 0.0125 + 0.004, MAT_GOLD, 14)
    P.hband(chest, 0, 1, 0.5, 0.012, 0.0125 + 0.004, MAT_SILK, 14)
    return finish(P, "Do_cuirass", "spine_02")

# ---------------------------------------------------------------- shoulder straps (watagami)
def build_straps():
    P = PartBuilder(12)
    for sx in (-1, 1):
        pts = [Vector((sx * 0.085, -0.115, 1.355)), Vector((sx * 0.105, -0.07, 1.455)), Vector((sx * 0.115, 0.0, 1.462)),
               Vector((sx * 0.105, 0.05, 1.44)), Vector((sx * 0.08, 0.085, 1.36))]
        def Pf(u, v, pts=pts, sx=sx):
            t = u * (len(pts) - 1)
            i = min(int(t), len(pts) - 2)
            k = t - i
            c = pts[i].lerp(pts[i + 1], k)
            return c + Vector((sx * (v - 0.5) * 0.05, 0, 0))
        S = Surf(Pf, ref=(sx * 0.1, -0.03, 1.2))
        S.flip = False
        P.smooth_shell(S, 16, 2, mat=MAT_SILK, off=0.01, thick=0.006)
        P.hband(S, 0, 1, 0.0, 0.006, 0.016, MAT_GOLD, 16)
        P.hband(S, 0, 1, 1.0, 0.006, 0.016, MAT_GOLD, 16)
    return finish(P, "Straps", "spine_03", bevel=False, smooth=True)

# ---------------------------------------------------------------- kusazuri
def build_kusazuri():
    n = 8
    wz, rxw, ryw, cy = 0.955, 0.205, 0.150, -0.05
    outs = {"pelvis": PartBuilder(21), "thigh_l": PartBuilder(22), "thigh_r": PartBuilder(23)}
    for k in range(n):
        phi = radians(45 * k)
        B = Vector((rxw * cos(phi), cy + ryw * sin(phi), wz))
        O = Vector((cos(phi) / rxw, sin(phi) / ryw, 0)).normalized()
        T = Vector((-sin(phi), cos(phi), 0))
        stag = 0.012 if k % 2 else 0.0
        def Pf(u, v, B=B, O=O, T=T, stag=stag):
            wv = 0.175 + 0.05 * v
            return B + O * (0.020 + stag + 0.115 * v ** 1.5 - 0.020 * (2 * u - 1) ** 2) + T * ((u - 0.5) * wv) + Vector((0, 0, -0.43 * v))
        S = Surf(Pf, ref=(0, cy, wz - 0.1))
        key = "pelvis"
        if sin(phi) < -0.5:
            key = "thigh_l" if cos(phi) > 0.3 else ("thigh_r" if cos(phi) < -0.3 else "pelvis")
        outs[key].rows(S, nrows=6, ncols=6, lap=0.32, thick=0.0034, row_off=0.0021, band=0, knots=True, band_pos=0.15, band_h=0.0115,
                       gold_hem=(k % 2 == 0))
    for bn, P in outs.items():
        finish(P, "Kusazuri_" + bn, bn)

# ---------------------------------------------------------------- o-sode
def build_sode():
    for sx, bn in ((1, "clavicle_l"), (-1, "clavicle_r")):
        P = PartBuilder(31 if sx > 0 else 32)
        def Pf(u, v, sx=sx):
            x = sx * (0.00 + 0.17 * v - 0.045 * (2 * u - 1) ** 2)
            y = (u - 0.5) * (0.235 + 0.045 * v)
            z = 1.43 - 0.31 * v
            q = Matrix.Rotation(sx * radians(-38), 3, "Z") @ Vector((x, y, 0.0))
            return Vector((sx * 0.262 + q.x, -0.02 + q.y, z))
        S = Surf(Pf, ref=(sx * 0.1, -0.015, 1.2))
        P.rows(S, nrows=6, ncols=8, lap=0.30, thick=0.0036, row_off=0.0022, band=0, knots=True, band_pos=0.15, band_h=0.012, gold_hem=True)
        P.hband(S, 0, 1, 0.01, 0.014, 0.0045, MAT_GOLD, 20)
        # gold rosette + cord loop
        for (u, v) in ((0.5, 0.12),):
            p, nn = S.p(u, v), S.n(u, v)
            for rr, hh in ((0.028, 0.002), (0.018, 0.004)):
                P.rivet(p + nn * (0.0036 + 7 * 0.0022 + hh), nn, rr)
        finish(P, "Sode_" + ("L" if sx > 0 else "R"), bn)

# ---------------------------------------------------------------- limbs
def tube_part(name, bn, a, b, r0, r1, nrows, ncols, bands, seed, ang=(0, 2 * pi), lap=0.18, hem=True, front=Vector((0, -1, 0)), thick=0.0032):
    P = PartBuilder(seed)
    S = tube_surf(a, b, r0, r1, ang[0], ang[1], front)
    P.rows(S, nrows, ncols, lap=lap, thick=thick, row_off=0.0016, band=0, cords=True)
    for vb in bands:
        P.hband(S, 0, 1, vb, 0.0125, 0.0045 + nrows * 0.0016, MAT_SILK, ncols * 2)
    if hem:
        P.hband(S, 0, 1, 0.99, 0.009, 0.0055 + nrows * 0.0016, MAT_GOLD, ncols * 2)
        P.hband(S, 0, 1, 0.01, 0.009, 0.0055, MAT_GOLD, ncols * 2)
    return finish(P, name, bn)

def build_limbs():
    for sx, s in ((1, "l"), (-1, "r")):
        S = "_L" if sx > 0 else "_R"
        sh, el, wr = HD["upperarm_" + s], HD["lowerarm_" + s], HD["hand_" + s]
        # kote: forearm splints (ncols around), upper arm small plates below the sode
        tube_part("Kote_fore" + S, "lowerarm_" + s, el.lerp(wr, 0.02), el.lerp(wr, 0.92), 0.064, 0.050, 1, 13, [0.2, 0.55, 0.88], 41 + sx)
        tube_part("Kote_upper" + S, "upperarm_" + s, sh.lerp(el, 0.40), sh.lerp(el, 0.97), 0.068, 0.060, 3, 13, [0.33, 0.66], 43 + sx)
        # gold elbow cup
        P = PartBuilder(45)
        cup = Surf(lambda u, v, el=el, s=sx: el + Vector((s * 0.0, 0, 0)) + Vector((sin(pi * v * 0.9) * cos(2 * pi * u), sin(pi * v * 0.9) * sin(2 * pi * u), cos(pi * v * 0.9))) * 0.060, ref=el)
        P.smooth_shell(cup, 16, 8, u0=0.0, u1=1.0, v0=0.25, v1=0.75, mat=MAT_GOLD, off=0.004, thick=0.003)
        finish(P, "ElbowCup" + S, "lowerarm_" + s, bevel=False, smooth=True)
        # haidate (thigh) + suneate (shin)
        th, kn, an = HD["thigh_" + s], HD["calf_" + s], HD["foot_" + s]
        tube_part("Haidate" + S, "thigh_" + s, th.lerp(kn, 0.10), th.lerp(kn, 0.78), 0.108, 0.098, 4, 16, [0.25, 0.5, 0.75], 51 + sx, lap=0.25)
        tube_part("Suneate" + S, "calf_" + s, kn.lerp(an, 0.04), kn.lerp(an, 0.93), 0.070, 0.056, 1, 8, [0.2, 0.5, 0.8], 53 + sx,
                  ang=(radians(-118), radians(118)), lap=0.0, thick=0.0042)
        # gold knee cap
        P = PartBuilder(46)
        cap = Surf(lambda u, v, kn=kn: kn + Vector((0, -0.075, 0.015)) + Vector(((u - 0.5) * 0.12, 0.0, (v - 0.5) * 0.1)) + Vector((0, 0.03 * (1 - (2 * u - 1) ** 2) * 0 - 0.012 * (1 - (2 * u - 1) ** 2), 0)), ref=kn)
        P.smooth_shell(cap, 10, 6, mat=MAT_IRON, off=0.0, thick=0.004)
        P.hband(cap, 0, 1, 0.0, 0.008, 0.004, MAT_GOLD, 10)
        P.hband(cap, 0, 1, 1.0, 0.008, 0.004, MAT_GOLD, 10)
        finish(P, "KneeCap" + S, "calf_" + s, bevel=False, smooth=True)
        # waraji sole + straps
        gfoot = [v for v in body.data.vertices if dom[v.index] in ("foot_" + s, "ball_" + s)]
        xs = [v.co.x for v in gfoot]; ys = [v.co.y for v in gfoot]
        cx, cyf = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        P = PartBuilder(47)
        P.box((cx, cyf, 0.0), ((max(xs) - min(xs)) + 0.02, (max(ys) - min(ys)) + 0.03, 0.014), mat=MAT_IRON)
        for yy in (0.0, 0.07):
            P.box((cx, cyf + yy - 0.02, 0.05), ((max(xs) - min(xs)) + 0.022, 0.012, 0.014), mat=MAT_SILK)
        finish(P, "Waraji" + S, "foot_" + s, bevel=False)

# ---------------------------------------------------------------- kabuto, shikoro, menpo, maedate
HEADC = Vector((0.0, -0.045, 1.640))

def build_kabuto():
    P = PartBuilder(61)
    rxyz = Vector((0.128, 0.146, 0.120))
    def bowl(u, v):
        lat = radians(90 - 128 * v)
        az = 2 * pi * u + pi / 2
        return HEADC + Vector((rxyz.x * cos(lat) * cos(az), rxyz.y * cos(lat) * sin(az), rxyz.z * sin(lat)))
    S = Surf(bowl, ref=HEADC)
    # 32 riveted ridge-plates
    P.smooth_shell(S, 64, 14, mat=MAT_LACQUER, off=0.0, thick=0.004)
    for k in range(32):
        u = k / 32
        for i in range(10):
            v = 0.06 + 0.088 * i
            p, n = S.p(u, v), S.n(u, v)
            P.rivet(p + n * 0.0040, n, 0.0036)
    for k in range(32):
        u = k / 32
        for i in range(13):
            va, vb = 0.03 + 0.07 * i, 0.03 + 0.07 * (i + 1)
            P.strip(S, u, u, va, vb, 0.0040, 0.0026, MAT_IRON, w_u=0.007, nseg=1)
    # rim band (koshimaki) in gold, and the top ring (tehen)
    P.hband(S, 0, 1, 0.985, 0.012, 0.0042, MAT_GOLD, 64)
    P.hband(S, 0, 1, 0.965, 0.006, 0.0042, MAT_SILK, 64)
    top = Surf(lambda u, v: HEADC + Vector((0.020 * v * cos(2 * pi * u), 0.020 * v * sin(2 * pi * u), 0.1215 - 0.002 * v)), ref=HEADC)
    P.smooth_shell(top, 16, 2, mat=MAT_GOLD, off=0.002, thick=0.004)
    # visor (mabizashi) - curved front plate
    vis = Surf(lambda u, v: Vector(((u - 0.5) * 0.27, -0.178 - 0.105 * v + 0.030 * (2 * u - 1) ** 2, 1.628 - 0.058 * v * v - 0.010 * (2 * u - 1) ** 2 + 0.015 * (1 - v))), ref=(0, 0, 1.64))
    P.smooth_shell(vis, 18, 6, mat=MAT_LACQUER, off=0.0, thick=0.0048)
    # dark face-void liner so the eyes sit in deep shadow under the brim (hachigane lining)
    def liner(u, v):
        az = radians(270 + (u - 0.5) * 2 * 84)
        return Vector((0.118 * cos(az), -0.045 + 0.150 * sin(az), 1.566 + 0.060 * v))
    LN = Surf(liner, ref=HEADC)
    P.smooth_shell(LN, 16, 3, mat=MAT_IRON, off=0.0, thick=0.004)
    P.hband(vis, 0, 1, 0.99, 0.010, 0.0045, MAT_GOLD, 16)
    for u in (0.1, 0.3, 0.5, 0.7, 0.9):
        p, n = vis.p(u, 0.9), vis.n(u, 0.9)
        P.rivet(p + n * 0.0048, n, 0.0040)
    finish(P, "Kabuto_bowl", "head", bevel=False, smooth=True)

    # shikoro: flared laced neck guard (open at the front)
    P = PartBuilder(62)
    def shik(u, v):
        psi = radians(325 + 250 * u)
        rxv = 0.150 + 0.115 * v ** 1.15
        ryv = 0.165 + 0.075 * v ** 1.15
        return Vector((rxv * cos(psi), -0.045 + ryv * sin(psi) * (1.0), 1.585 - 0.26 * v + 0.012 * sin(pi * v)))
    SS = Surf(shik, ref=(0, -0.045, 1.6))
    P.rows(SS, nrows=5, ncols=28, lap=0.35, thick=0.0034, row_off=0.0024, band=0, knots=True, band_pos=0.12, band_h=0.012, gold_hem=True)
    # fukigaeshi wings (turned-back top rows) at both front corners
    for sx in (-1, 1):
        base = Vector((sx * 0.135, -0.150, 1.585))
        d_out = Vector((sx * 0.55, -0.83, 0.0)).normalized()
        d_up = Vector((0.0, 0.0, 1.0))
        def wing(u, v, base=base, sx=sx, d_out=d_out):
            t = Vector((-d_out.y, d_out.x, 0.0)) * (-sx)
            return base + d_out * (0.020 + 0.05 * u + 0.015 * (1 - (2 * v - 1) ** 2)) + Vector((0, 0, 0.010 - 0.11 * v)) + t * (0.02 * u)
        W = Surf(wing, ref=(0, -0.05, 1.5))
        P.smooth_shell(W, 6, 6, mat=MAT_LACQUER, off=0.0, thick=0.0045)
        P.hband(W, 0, 1, 0.97, 0.010, 0.0045, MAT_GOLD, 6)
        P.hband(W, 0, 1, 0.03, 0.007, 0.0045, MAT_SILK, 6)
        for vv in (0.2, 0.5, 0.8):
            p, n = W.p(0.5, vv), W.n(0.5, vv)
            P.rivet(p + n * 0.005, n, 0.005)
    finish(P, "Kabuto_shikoro", "head")

def build_menpo():
    P = PartBuilder(71)
    C = Vector((0.0, -0.052, 1.565))
    R = Vector((0.112, 0.122, 0.095))
    def face(u, v):
        az = radians(270 + (u - 0.5) * 2 * 88)
        lat = radians(-78 + v * 84)
        return C + Vector((R.x * cos(lat) * cos(az), R.y * cos(lat) * sin(az), R.z * sin(lat)))
    S = Surf(face, ref=C)
    def disp(u, v):
        d = 0.0
        d += 0.030 * exp(-(((u - 0.5) / 0.055) ** 2) - (((v - 0.70) / 0.17) ** 2))               # nose
        d += 0.016 * exp(-(((abs(u - 0.5) - 0.20) / 0.07) ** 2) - (((v - 0.55) / 0.2) ** 2))     # cheek
        d -= 0.009 * exp(-(((v - 0.38) / 0.035) ** 2)) * (1 - (2 * u - 1) ** 4)                   # mouth line
        d += 0.008 * exp(-(((v - 0.30) / 0.05) ** 2) - (((u - 0.5) / 0.25) ** 2))                # lip
        d += 0.012 * exp(-(((v - 0.16) / 0.08) ** 2) - (((u - 0.5) / 0.17) ** 2))                # chin
        # moustache ridges
        for s in (-1, 1):
            d += 0.004 * exp(-(((u - 0.5 - s * 0.14 * (1 + (v - 0.45) * 1.5)) / 0.025) ** 2) - (((v - 0.45) / 0.12) ** 2))
        return d
    P.smooth_shell(S, 48, 28, mat=MAT_IRON, off=0.0, thick=0.003, disp=disp)
    P.hband(S, 0, 1, 0.985, 0.010, -0.0010, MAT_SILK, 40)
    P.hband(S, 0, 0.0 + 1, 0.012, 0.008, -0.0010, MAT_SILK, 40)
    # gold ridge on the nose, red cord at the cheek, gold trim all round
    for k in range(8):
        v = 0.55 + 0.04 * k
        p, n = S.p(0.5, v), S.n(0.5, v)
        P.rivet(p + n * (0.003 + disp(0.5, v)), n, 0.0030, MAT_GOLD)
    P.hband(S, 0, 1, 0.99, 0.006, 0.003, MAT_GOLD, 40)
    for s in (0.04, 0.96):
        P.strip(S, s, s, 0.2, 0.95, 0.003, 0.002, MAT_SILK, w_u=0.006)
    finish(P, "Menpo", "head", bevel=False, smooth=True)

def build_crest():
    P = PartBuilder(81)
    R_, r_, d_ = 0.088, 0.071, 0.028
    zi = (R_ ** 2 - r_ ** 2 + d_ ** 2) / (2 * d_)
    xi = sqrt(R_ ** 2 - zi ** 2)
    al = atan2(zi, xi) - 0.10
    be = atan2(zi - d_, xi) + 0.16
    N = 40
    outer = [(R_ * cos(a), R_ * sin(a)) for a in [al + (-pi - al - al) * i / N for i in range(N + 1)]]
    inner = [(r_ * cos(a), d_ + r_ * sin(a)) for a in [(2 * pi + be) + ((pi - be) - (2 * pi + be)) * i / N for i in range(N + 1)]]
    C = Vector((0.0, -0.215, 1.855))
    th = 0.009
    for i in range(N):
        t = [Vector((C.x + x, C.y - th / 2, C.z + z)) for x, z in (outer[i], outer[i + 1], inner[i + 1], inner[i])]
        b = [Vector((C.x + x, C.y + th / 2, C.z + z)) for x, z in (outer[i], outer[i + 1], inner[i + 1], inner[i])]
        add_slab(P.bm, t, b, MAT_GOLD, 0.5, P.layer)
    # blade (hexagonal section, tapering, kissaki tip)
    prof = [(0.0, 0.0), (0.012, 0.0), (0.0075, 0.0045), (0.0, 0.0075), (-0.0075, 0.0045), (-0.012, 0.0)]
    levels = [(1.77, 1.0), (1.90, 1.0), (2.03, 0.6), (2.095, 0.0)]
    rings = []
    for z, s in levels:
        rings.append([P.bm.verts.new(Vector((C.x + px * s * 1.25, -0.215 + py * s * 1.25, z))) for px, py in
                      [(-0.011, -0.003), (0.0, -0.007), (0.011, -0.003), (0.011, 0.003), (0.0, 0.007), (-0.011, 0.003)]])
    fs = []
    for i in range(len(rings) - 1):
        for k in range(6):
            fs.append(P.bm.faces.new((rings[i][k], rings[i][(k + 1) % 6], rings[i + 1][(k + 1) % 6], rings[i + 1][k])))
    fs.append(P.bm.faces.new(rings[0][::-1]))
    bmesh.ops.recalc_face_normals(P.bm, faces=fs)
    for f in fs:
        f.material_index = MAT_GOLD
    # stem + seat
    P.box((0, -0.205, 1.745), (0.024, 0.022, 0.075), mat=MAT_GOLD)
    P.box((0, -0.200, 1.700), (0.055, 0.040, 0.020), mat=MAT_GOLD)
    for dx in (-0.022, 0.022):
        P.rivet(Vector((dx * 0.6, -0.221, 1.700)), Vector((0, -1, 0)), 0.0045)
    o = finish(P, "Maedate_crest", "head", bevel=True)
    o.modifiers["bevel"].width = 0.0009
    o.modifiers["bevel"].segments = 2

def build_nodowa():
    P = PartBuilder(91)
    S = tube_surf(Vector((0, -0.03, 1.455)), Vector((0, -0.035, 1.53)), 0.080, 0.070)
    P.rows(S, 2, 22, lap=0.2, thick=0.003, row_off=0.0016, band=0, cords=True)
    P.hband(S, 0, 1, 0.5, 0.010, 0.0065, MAT_SILK, 44)
    P.hband(S, 0, 1, 0.99, 0.008, 0.0065, MAT_GOLD, 44)
    finish(P, "Nodowa", "neck_01")

build_do(); build_straps(); build_kusazuri(); build_sode(); build_limbs()
build_kabuto(); build_menpo(); build_crest(); build_nodowa()

# ---- web shells (low-poly LODs with atlas UVs), hidden from renders
dens = pack_shells(spec_all)
print("ATLAS density px/m", round(dens), "shells", len(spec_all))
webcol = bpy.data.collections.new("WEB")
bpy.context.scene.collection.children.link(webcol)
for k, f in enumerate((3.0, 1.5, 0.7)):
    wo, grp = build_web_lod("Web_armour_LOD%d" % k, spec_all, f)
    webcol.objects.link(wo)
    wo.parent = rig
    wo.matrix_parent_inverse = rig.matrix_world.inverted()
    mm = wo.modifiers.new("Armature", "ARMATURE")
    mm.object = rig
    print("WEB LOD", k, "tris", sum(len(p.vertices) - 2 for p in wo.data.polygons))
webcol.hide_render = True
import json
bpy.context.scene["atlas_rects"] = json.dumps([dict(part=s_["part"], bone=s_["bone"], rect=s_["rect"]) for s_ in spec_all])

# parent + bind each armour part to its bone through an Armature modifier
for o, bn in parts:
    vg = o.vertex_groups.new(name=bn)
    vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    o.parent = rig
    o.matrix_parent_inverse = rig.matrix_world.inverted()
    mod = o.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
for o in (body,):
    pass

# bone map for later phases
bpy.context.scene["armour_parts"] = {o.name: bn for o, bn in parts}
print("PARTS", len(parts), "tris", sum(len(o.data.polygons) for o, _ in parts))

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT)
print("SAVED", OUT)

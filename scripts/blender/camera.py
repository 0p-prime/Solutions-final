"""35 mm SLR film camera for the /gallery stage -> public/models/camera.glb.

An original lookalike, no brand, no lettering: black satin body with a pentaprism hump,
dark blood-red leatherette, a 50 mm-style prime with knurled focus ring, aperture ring and
a deep front: dark coated glass, baffled inner barrel and a seven-blade iris, so the final
dolly into the lens has something to fall into.

glTF space (y up), metres, real size (~0.14 m wide). Lens axis along +Z (toward the
viewer at rest), body centre at the origin. One mesh node "SLR" (one primitive per
material) plus "LensGlass" (transparent elements, separate so the site can sort it).

  blender -b --factory-startup -P scripts/blender/camera.py [-- review]
then scripts/blender/optimize.sh camera (or build.sh camera, which does both).
"""
import sys, os, math
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import *

REVIEW = "review" in sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else False
TAU = 2 * math.pi

clear_scene()

# ------------------------------------------------------------------ materials
METAL = material("CamMetal", "#121214", metallic=0.55, rough=0.34)
TRIM = material("CamTrim", "#2a2b2f", metallic=1.0, rough=0.28)
CHROME = material("CamChrome", "#c9cace", metallic=1.0, rough=0.18)
RUBBER = material("CamRubber", "#0b0b0c", metallic=0.0, rough=0.82)
PAINT = material("CamPaint", "#ecebe6", metallic=0.0, rough=0.5)
INDEX = material("CamIndex", "#c8102e", metallic=0.0, rough=0.45)
INNER = material("LensInner", "#020202", metallic=0.0, rough=0.95)
BLADE = material("LensBlade", "#26272b", metallic=0.8, rough=0.38)
GLASS = material("LensGlass", "#0a0e18", metallic=0.0, rough=0.04)
EYE = material("CamEyepiece", "#05070c", metallic=0.0, rough=0.06)

# glass: alpha blend so the iris shows through
_b = GLASS.node_tree.nodes.get("Principled BSDF")
_b.inputs["Alpha"].default_value = 0.42
GLASS.blend_method = "BLEND" if hasattr(GLASS, "blend_method") else None
try:
    GLASS.surface_render_method = "BLENDED"
except Exception:
    pass


def leather_normal_map(path, n=512, seed=7):
    """Tileable pebble grain: band-passed noise -> height -> tangent-space normal PNG."""
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal((n, n))
    f = np.fft.fft2(noise)
    ky = np.fft.fftfreq(n)[:, None]
    kx = np.fft.fftfreq(n)[None, :]
    k = np.sqrt(kx * kx + ky * ky)
    band = np.exp(-((k - 0.055) ** 2) / (2 * 0.02 ** 2)) + 0.35 * np.exp(-((k - 0.16) ** 2) / (2 * 0.05 ** 2))
    h = np.real(np.fft.ifft2(f * band))
    h = (h - h.min()) / (h.max() - h.min())
    h = np.sqrt(h)  # rounded pebbles, sharper creases
    s = 3.2
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    nz = np.ones_like(h)
    ln = np.sqrt(dx * dx + dy * dy + nz * nz)
    nx, ny, nz = -dx / ln, dy / ln, nz / ln
    rgba = np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, nz * 0.5 + 0.5, np.ones_like(h)], -1)
    img = bpy.data.images.new("LeatherNormal", n, n, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba[::-1].astype(np.float32).ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    return img


os.makedirs(SRC_DIR, exist_ok=True)
_limg = leather_normal_map(os.path.join(SRC_DIR, "camera_leather_n.png"))
LEATHER = material("CamLeather", "#3c0710", metallic=0.0, rough=0.72)
_nt = LEATHER.node_tree
_tex = _nt.nodes.new("ShaderNodeTexImage")
_tex.image = _limg
_nm = _nt.nodes.new("ShaderNodeNormalMap")
_nm.inputs["Strength"].default_value = 1.0
_nt.links.new(_tex.outputs["Color"], _nm.inputs["Color"])
_nt.links.new(_nm.outputs["Normal"], _nt.nodes.get("Principled BSDF").inputs["Normal"])

PARTS = []  # objects to join into SLR
GLASS_PARTS = []


def new_obj(name, bm, mat, smooth=False, sharp=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if sharp is not None:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(sharp))
    return ob


def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)


def hull(name, pts, mat, bevel=0.0, seg=2, sharp=35, keep=True):
    """Convex hull of glTF-space points, optional bevelled edges."""
    bm = bmesh.new()
    vs = [bm.verts.new(V(*p)) for p in pts]
    res = bmesh.ops.convex_hull(bm, input=vs)
    for g in res.get("geom_interior", []) + res.get("geom_unused", []):
        if isinstance(g, bmesh.types.BMVert) and g.is_valid:
            bm.verts.remove(g)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.5), verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ob = new_obj(name, bm, mat)
    if bevel:
        m = ob.modifiers.new("bev", "BEVEL")
        m.width = bevel
        m.segments = seg
        m.limit_method = "ANGLE"
        m.angle_limit = math.radians(30)
        apply_mods(ob)
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.set_sharp_from_angle(angle=math.radians(sharp))
    if keep:
        PARTS.append(ob)
    return ob


def box_pts(x0, x1, y0, y1, z0, z1):
    return [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]


def rbox_pts(x0, x1, y0, y1, z0, z1, r, n=6):
    """Box rounded about the Y axis (vertical edges) with radius r: hull points."""
    out = []
    for (cx, sx) in ((x0 + r, -1), (x1 - r, 1)):
        for (cz, sz) in ((z0 + r, -1), (z1 - r, 1)):
            for i in range(n + 1):
                a = (math.pi / 2) * i / n
                x = cx + sx * r * math.cos(a)
                z = cz + sz * r * math.sin(a)
                out += [(x, y0, z), (x, y1, z)]
    return out


# ------------------------------------------------------------------ lathe (surfaces of revolution about +Z)
def ring_pts(r, z, seg, cx=0.0, cy=0.0, knurl=None, phase=0.0):
    """knurl=(teeth, depth): trapezoid ridges (4 verts per tooth)."""
    pts = []
    if knurl:
        teeth, d = knurl
        seg = teeth * 4
        for i in range(seg):
            a = phase + TAU * i / seg
            rr = r + (d if (i % 4) in (1, 2) else 0.0)
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a), z))
        return pts
    for i in range(seg):
        a = phase + TAU * i / seg
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    return pts


def lathe(name, prof, mat, seg=64, cx=0.0, cy=0.0, knurl_rows=(), knurl=None,
          cap_start=False, cap_end=False, smooth=True, keep=True, parts=None):
    """prof: [(r, z)] in order; knurl_rows: indices of rows that get ridges (others plain,
    same vertex count)."""
    rows = []
    n = knurl[0] * 4 if knurl else seg
    for i, (r, z) in enumerate(prof):
        if knurl and i in knurl_rows:
            rows.append(ring_pts(r, z, n, cx, cy, knurl))
        else:
            rows.append(ring_pts(r, z, n, cx, cy))
    mb = MB()
    mb.loft(rows, mat, smooth, cap_start, cap_end)
    ob = mb.build(name)
    if smooth:
        ob.data.set_sharp_from_angle(angle=math.radians(40))
    if keep:
        (parts if parts is not None else PARTS).append(ob)
    return ob


def tick(name, center, size, mat, ang=0.0, axis_r=None):
    """Small box (paint mark). ang rotates about the lens (Z) axis around (0, LY)."""
    ob = hull(name, box_pts(-size[0] / 2, size[0] / 2, -size[1] / 2, size[1] / 2,
                            -size[2] / 2, size[2] / 2), mat, keep=False)
    cx, cy, cz = center
    ob.location = V(cx, cy, cz)
    if ang:
        ob.rotation_euler = (0, 0, -ang)  # about glTF +Y (Blender Z); glTF angle a -> Blender -a
    apply_transform(ob)
    PARTS.append(ob)
    return ob


def apply_transform(ob):
    mw = Matrix.LocRotScale(ob.location, ob.rotation_euler, ob.scale)
    ob.data.transform(mw)
    ob.location = (0, 0, 0)
    ob.rotation_euler = (0, 0, 0)
    ob.scale = (1, 1, 1)


def on_barrel(r, z, ang, h, w, depth, mat, name="tick"):
    """A paint mark lying on a barrel of radius r at angle ang (0 = top), length h along Z."""
    a = math.pi / 2 + ang
    ob = hull(name, box_pts(-w / 2, w / 2, -depth / 2, depth / 2, -h / 2, h / 2), mat, keep=False)
    # local: x across, y radial, z along axis -> place at radius r
    ob.rotation_euler = (0, -(a - math.pi / 2), 0)
    ob.location = V(LX + r * math.cos(a), LY + r * math.sin(a), z)
    apply_transform(ob)
    PARTS.append(ob)


# ------------------------------------------------------------------ dimensions
BX = 0.070            # half width of the body
BY0, BY1 = -0.030, 0.026
BZ0, BZ1 = -0.022, 0.018
LX, LY = 0.0, -0.003  # lens axis
TOP = 0.036           # top plate height

# ------------------------------------------------------------------ body
hull("Body", rbox_pts(-BX, BX, BY0, BY1, BZ0, BZ1, 0.007, 5), METAL, bevel=0.0012, seg=2)
# top shoulders (left = rewind side +X, right = shutter side -X)
for s in (-1, 1):
    xi, xo = 0.024 * s, (BX - 0.001) * s
    x0, x1 = min(xi, xo), max(xi, xo)
    hull("Shoulder", rbox_pts(x0, x1, BY1 - 0.001, TOP, BZ0 + 0.001, BZ1 - 0.002, 0.006, 5),
         METAL, bevel=0.0015, seg=2)
    # chamfered chrome-ish edge line where shoulder meets body
    hull("ShoulderTrim", rbox_pts(x0 + 0.0005, x1 - 0.0005, BY1 - 0.0016, BY1 + 0.0004,
                                  BZ0 + 0.0005, BZ1 - 0.0015, 0.0062, 5), TRIM)

# pentaprism hump: sloped front and sides, flat top, rear block for the eyepiece
prism = [
    (-0.026, BY1, BZ0 + 0.001), (0.026, BY1, BZ0 + 0.001),
    (-0.026, BY1, BZ1 - 0.001), (0.026, BY1, BZ1 - 0.001),
    (-0.024, TOP + 0.004, BZ1 - 0.004), (0.024, TOP + 0.004, BZ1 - 0.004),
    (-0.013, 0.060, 0.000), (0.013, 0.060, 0.000),
    (-0.013, 0.060, -0.013), (0.013, 0.060, -0.013),
    (-0.022, 0.052, BZ0 + 0.001), (0.022, 0.052, BZ0 + 0.001),
]
hull("Prism", prism, METAL, bevel=0.0014, seg=2, sharp=30)
# front name plate (blank, recessed look: a thin trim plate on the prism front)
hull("PrismPlate", [
    (-0.017, TOP + 0.007, 0.0128), (0.017, TOP + 0.007, 0.0128),
    (-0.011, 0.0565, 0.0045), (0.011, 0.0565, 0.0045),
    (-0.017, TOP + 0.007, 0.0118), (0.017, TOP + 0.007, 0.0118),
    (-0.011, 0.0565, 0.0035), (0.011, 0.0565, 0.0035),
], TRIM, bevel=0.0004, seg=1)
# hot shoe
hull("Shoe", box_pts(-0.011, 0.011, 0.0598, 0.0612, -0.013, 0.0005), METAL, bevel=0.0003, seg=1)
for s in (-1, 1):
    hull("ShoeRail", box_pts(s * 0.0105 - 0.0015, s * 0.0105 + 0.0015, 0.0612, 0.0632, -0.012, 0.0), CHROME,
         bevel=0.0003, seg=1)
hull("ShoeContact", box_pts(-0.0025, 0.0025, 0.0612, 0.0616, -0.0085, -0.0035), CHROME)

# eyepiece on the back of the prism
hull("EyeFrame", rbox_pts(-0.012, 0.012, 0.036, 0.051, BZ0 - 0.006, BZ0 + 0.002, 0.003, 3), RUBBER,
     bevel=0.0008, seg=2)
hull("EyeGlass", box_pts(-0.0085, 0.0085, 0.0385, 0.0485, BZ0 - 0.0066, BZ0 - 0.0055), EYE)

# ------------------------------------------------------------------ leatherette
def panel(name, outline, z0, z1, uv_scale=40.0, back=False):
    """Extruded 2D outline (x, y) between z0..z1, planar UVs from x, y."""
    bm = bmesh.new()
    zf = z1 if not back else z0
    zb = z0 if not back else z1
    top = [bm.verts.new(V(x, y, zf)) for x, y in outline]
    bot = [bm.verts.new(V(x, y, zb)) for x, y in outline]
    f_top = bm.faces.new(top)
    f_bot = bm.faces.new(list(reversed(bot)))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co  # blender space: x, -z, y
            l[uv].uv = (co.x * uv_scale, co.z * uv_scale)
    ob = new_obj(name, bm, LEATHER)
    ob.data.set_sharp_from_angle(angle=math.radians(30))
    PARTS.append(ob)
    return ob


MOUNT_R = 0.0300
for s in (-1, 1):
    out = []
    xe = s * (BX - 0.006)
    y0, y1 = BY0 + 0.0035, BY1 - 0.0035
    # outer edge, then the arc cut around the lens mount
    arc = []
    steps = 18
    # angles where the arc meets y0/y1
    a_top = math.asin(max(-1, min(1, (y1 - LY) / MOUNT_R)))
    a_bot = math.asin(max(-1, min(1, (y0 - LY) / MOUNT_R)))
    for i in range(steps + 1):
        a = a_top + (a_bot - a_top) * i / steps
        arc.append((s * MOUNT_R * math.cos(a), LY + MOUNT_R * math.sin(a)))
    if s > 0:
        out = [(xe, y1), arc[0][0:2]] + arc[1:] + [(xe, y0)]
        out = [(xe, y0), (xe, y1)] + arc
    else:
        out = [(xe, y1), (xe, y0)] + list(reversed(arc))
    panel("LeatherFront", out, BZ1 - 0.0004, BZ1 + 0.0009)
# back door
panel("LeatherBack", [(-0.062, BY0 + 0.004), (0.062, BY0 + 0.004), (0.062, BY1 - 0.004), (-0.062, BY1 - 0.004)],
      BZ0 - 0.0009, BZ0 + 0.0004, back=True)
# film reminder window on the back door (dark glass)
hull("BackWindow", rbox_pts(0.024, 0.050, 0.004, 0.016, BZ0 - 0.0016, BZ0 - 0.0006, 0.0015, 3), METAL,
     bevel=0.0003, seg=1)
hull("BackWindowGlass", box_pts(0.026, 0.048, 0.0055, 0.0145, BZ0 - 0.0019, BZ0 - 0.0014), EYE)

# ------------------------------------------------------------------ lens mount + lens
Z = BZ1  # 0.018
lathe("MountRing", [(0.0302, Z - 0.0004), (0.0302, Z + 0.0012), (0.0296, Z + 0.0020), (0.0285, Z + 0.0024),
                    (0.0278, Z + 0.0030)], CHROME, 96, LX, LY)
lathe("LensBase", [(0.0262, Z + 0.0028), (0.0262, Z + 0.0085), (0.0266, Z + 0.0090)], METAL, 96, LX, LY)
# aperture ring (fine knurl at the back, plain band with marks at the front)
lathe("ApertureRing", [(0.0266, Z + 0.0090), (0.0272, Z + 0.0094), (0.0272, Z + 0.0125),
                       (0.0272, Z + 0.0127), (0.0272, Z + 0.0160), (0.0266, Z + 0.0164)],
      METAL, knurl=(72, 0.0006), knurl_rows=(1, 2), cx=LX, cy=LY)
# depth-of-field barrel
lathe("DofBarrel", [(0.0262, Z + 0.0164), (0.0262, Z + 0.0215), (0.0270, Z + 0.0220)], METAL, 96, LX, LY)
# focus ring: rubber grip with deep ridges, chamfered ends
lathe("FocusRing", [(0.0270, Z + 0.0220), (0.0284, Z + 0.0232), (0.0284, Z + 0.0236),
                    (0.0284, Z + 0.0352), (0.0284, Z + 0.0356), (0.0272, Z + 0.0368)],
      RUBBER, knurl=(48, 0.0014), knurl_rows=(2, 3), cx=LX, cy=LY)
# distance scale band, front barrel, filter lip, front face, then into the lens
FZ = Z + 0.0470       # front of the barrel
lathe("FrontBarrel", [(0.0272, Z + 0.0368), (0.0274, Z + 0.0372), (0.0274, Z + 0.0440),
                      (0.0278, Z + 0.0446), (0.0278, FZ - 0.0004), (0.0274, FZ),
                      (0.0262, FZ), (0.0258, FZ - 0.0006), (0.0236, FZ - 0.0010)], METAL, 128, LX, LY)
# lens front: a blank name ring, then the dark inner wall stepping down to the glass
lathe("FrontRing", [(0.0236, FZ - 0.0010), (0.0229, FZ - 0.0016), (0.0229, FZ - 0.0030),
                    (0.0222, FZ - 0.0034)], TRIM, 128, LX, LY)
lathe("InnerBarrel", [(0.0222, FZ - 0.0034), (0.0216, FZ - 0.0040), (0.0216, FZ - 0.0062),
                      (0.0205, FZ - 0.0068), (0.0196, FZ - 0.0090), (0.0188, FZ - 0.0100),
                      (0.0188, FZ - 0.0120), (0.0172, FZ - 0.0128), (0.0170, FZ - 0.0150),
                      (0.0158, FZ - 0.0156), (0.0156, FZ - 0.0190), (0.0140, FZ - 0.0196),
                      (0.0138, FZ - 0.0240)], INNER, 96, LX, LY)
# baffle rings catching a little light (thin, metal) inside the barrel
for zz, rr in ((FZ - 0.0101, 0.0188), (FZ - 0.0129, 0.0172), (FZ - 0.0157, 0.0158)):
    lathe("Baffle", [(rr, zz), (rr - 0.0010, zz - 0.0002), (rr - 0.0010, zz - 0.0006), (rr, zz - 0.0008)],
          BLADE, 96, LX, LY)
# back of the lens: dark disc (rear group)
lathe("RearDisc", [(0.0138, FZ - 0.0240), (0.0, FZ - 0.0240)], INNER, 48, LX, LY)

# iris: seven blades closing to a heptagon
IZ = FZ - 0.0176
OPEN = 0.0062
NB = 7
for b in range(NB):
    a0 = TAU * b / NB
    mb = MB()
    pts = []
    # inner straight edge (one heptagon side, extended so blades overlap), outer arc
    for k in range(9):
        t = -0.35 + 1.7 * k / 8
        ang = a0 + (TAU / NB) * t
        # point on the inner side: line tangent at apothem OPEN, rotated
        mid = a0 + TAU / NB / 2
        d = (t - 0.5) * (TAU / NB)
        r_in = OPEN / max(math.cos(d), 0.25)
        pts.append((r_in, ang))
    outer = [(0.0160, a0 + (TAU / NB) * (-0.35 + 1.7 * k / 8)) for k in range(8, -1, -1)]
    poly = pts + outer
    tilt = 0.00025 * b
    verts = [(LX + r * math.cos(a), LY + r * math.sin(a), IZ + tilt + 0.0007 * (r - OPEN) / 0.01)
             for r, a in poly]
    mb.add(verts, [tuple(range(len(verts)))], BLADE)
    o = mb.build("Blade")
    recalc_normals(o)
    # ensure it faces +Z
    if o.data.polygons[0].normal.dot(V(0, 0, 1)) < 0:
        o.data.flip_normals()
    PARTS.append(o)

# glass: the front element (dome) and an inner element with a violet coating tint
lathe("FrontGlass", [(0.0216, FZ - 0.0060), (0.0180, FZ - 0.0046), (0.0120, FZ - 0.0036),
                     (0.0060, FZ - 0.0031), (0.0, FZ - 0.0030)], GLASS, 96, LX, LY, parts=GLASS_PARTS)
GLASS2 = material("LensCoating", "#120c22", metallic=0.0, rough=0.05)
_b2 = GLASS2.node_tree.nodes.get("Principled BSDF")
_b2.inputs["Alpha"].default_value = 0.3
try:
    GLASS2.surface_render_method = "BLENDED"
except Exception:
    pass
lathe("InnerGlass", [(0.0170, FZ - 0.0140), (0.0110, FZ - 0.0133), (0.0, FZ - 0.0130)], GLASS2, 64, LX, LY,
      parts=GLASS_PARTS)

# paint marks: aperture scale ticks, index line, DOF ticks, distance ticks, red mount dot
for i in range(-4, 5):
    on_barrel(0.0272, Z + 0.0143, 0.16 * i, 0.0024 if i % 2 == 0 else 0.0014, 0.00045, 0.0003, PAINT)
on_barrel(0.0262, Z + 0.0070, 0.0, 0.0030, 0.0005, 0.0003, PAINT)          # aperture index
on_barrel(0.0262, Z + 0.0190, 0.0, 0.0042, 0.0005, 0.0003, PAINT)          # focus index
for i in range(1, 5):
    for s in (-1, 1):
        on_barrel(0.0262, Z + 0.0195, s * 0.085 * i, 0.0020, 0.0004, 0.0003,
                  INDEX if i == 4 else PAINT)
for i in range(-5, 6):
    on_barrel(0.0274, Z + 0.0405, 0.13 * i + 0.25, 0.0030 if i % 2 == 0 else 0.0018, 0.00045, 0.0003, PAINT)
on_barrel(0.0302, Z + 0.0004, 0.62, 0.0016, 0.0016, 0.0004, INDEX)          # mount alignment dot

# ------------------------------------------------------------------ top controls
def dial(name, cx, cz, y0, h, r, mat, teeth=40, depth=0.0008, cap_mat=None):
    """Knurled vertical dial. Lathe about Z, then rotated so its axis is +Y."""
    ob = lathe(name, [(r * 0.92, 0.0), (r, 0.0006), (r, h * 0.85), (r * 0.96, h), (r * 0.55, h),
                      (0.0, h)], mat, knurl=(teeth, depth), knurl_rows=(1, 2), keep=False)
    ob.rotation_euler = (0, 0, 0)
    # glTF z -> y: rotate -90 deg about X in glTF = Blender X rotation
    ob.rotation_euler = (math.radians(-90), 0, 0)
    ob.location = V(cx, y0, cz)
    apply_transform(ob)
    PARTS.append(ob)
    return ob


# shutter speed dial (photographer's right = -X)
SDX, SDZ = -0.047, -0.003
dial("ShutterSkirt", SDX, SDZ, TOP, 0.0016, 0.0128, METAL, teeth=60, depth=0.0005)
dial("ShutterDial", SDX, SDZ, TOP + 0.0016, 0.0062, 0.0118, METAL, teeth=36, depth=0.0009)
for i in range(12):
    a = TAU * i / 12
    tick("DialTick", (SDX + 0.0085 * math.cos(a), TOP + 0.0080, SDZ + 0.0085 * math.sin(a)),
         (0.0026, 0.0002, 0.00045), INDEX if i == 3 else PAINT, ang=a)
# advance lever: pivots under the dial cap, swings to the back
lever = [(SDX - 0.004, TOP + 0.0080, SDZ - 0.004), (SDX + 0.004, TOP + 0.0080, SDZ + 0.004),
         (SDX - 0.004, TOP + 0.0092, SDZ - 0.004), (SDX + 0.004, TOP + 0.0092, SDZ + 0.004),
         (SDX + 0.028, TOP + 0.0080, SDZ - 0.020), (SDX + 0.030, TOP + 0.0080, SDZ - 0.016),
         (SDX + 0.028, TOP + 0.0092, SDZ - 0.020), (SDX + 0.030, TOP + 0.0092, SDZ - 0.016)]
hull("AdvanceLever", lever, CHROME, bevel=0.0004, seg=1)
hull("LeverTip", rbox_pts(SDX + 0.026, SDX + 0.034, TOP + 0.0074, TOP + 0.0098, SDZ - 0.023, SDZ - 0.013,
                          0.002, 3), RUBBER, bevel=0.0004, seg=1)
# dial cap with a small dark centre
dial("DialCap", SDX, SDZ, TOP + 0.0092, 0.0012, 0.0050, CHROME, teeth=24, depth=0.0003)
# shutter release with collar
dial("ReleaseCollar", -0.061, 0.009, TOP, 0.0022, 0.0055, CHROME, teeth=32, depth=0.0004)
_r = lathe("Release", [(0.0032, 0.0), (0.0032, 0.0050), (0.0028, 0.0056), (0.0, 0.0058)], CHROME, 32,
           keep=False)
_r.rotation_euler = (math.radians(-90), 0, 0)
_r.location = V(-0.061, TOP + 0.0022, 0.009)
apply_transform(_r)
PARTS.append(_r)
# frame counter window
hull("Counter", rbox_pts(-0.034, -0.026, TOP, TOP + 0.0016, -0.016, -0.008, 0.003, 4), METAL,
     bevel=0.0003, seg=1)
hull("CounterGlass", rbox_pts(-0.0325, -0.0275, TOP + 0.0016, TOP + 0.0019, -0.0145, -0.0095, 0.0022, 4), EYE)

# rewind side (+X): film speed ring, rewind knob and folding crank
RDX, RDZ = 0.046, -0.003
dial("IsoRing", RDX, RDZ, TOP, 0.0030, 0.0126, METAL, teeth=48, depth=0.0006)
dial("IsoWindowRim", RDX + 0.0, RDZ, TOP + 0.0030, 0.0006, 0.0108, TRIM, teeth=24, depth=0.0001)
for i in range(8):
    a = TAU * i / 8 + 0.2
    tick("IsoTick", (RDX + 0.0099 * math.cos(a), TOP + 0.0037, RDZ + 0.0099 * math.sin(a)),
         (0.0016, 0.0002, 0.0004), PAINT, ang=a)
dial("RewindKnob", RDX, RDZ, TOP + 0.0036, 0.0070, 0.0082, METAL, teeth=30, depth=0.0007)
crank = [(RDX - 0.0012, TOP + 0.0106, RDZ), (RDX + 0.0012, TOP + 0.0106, RDZ),
         (RDX - 0.0012, TOP + 0.0118, RDZ), (RDX + 0.0012, TOP + 0.0118, RDZ),
         (RDX - 0.0012, TOP + 0.0106, RDZ + 0.012), (RDX + 0.0012, TOP + 0.0106, RDZ + 0.012),
         (RDX - 0.0012, TOP + 0.0118, RDZ + 0.012), (RDX + 0.0012, TOP + 0.0118, RDZ + 0.012)]
hull("Crank", crank, CHROME, bevel=0.0003, seg=1)
_c = lathe("CrankHandle", [(0.0016, 0.0), (0.0016, 0.0044), (0.0, 0.0046)], CHROME, 20, keep=False)
_c.rotation_euler = (math.radians(-90), 0, 0)
_c.location = V(RDX, TOP + 0.0118, RDZ + 0.0105)
apply_transform(_c)
PARTS.append(_c)

# ------------------------------------------------------------------ front details
# self-timer lever (left of the mount from the front, photographer's right)
hull("TimerBase", rbox_pts(-0.044, -0.036, 0.008, 0.016, BZ1, BZ1 + 0.0022, 0.0015, 3), CHROME,
     bevel=0.0003, seg=1)
hull("TimerLever", [(-0.042, 0.010, BZ1 + 0.0022), (-0.038, 0.010, BZ1 + 0.0022),
                    (-0.042, 0.014, BZ1 + 0.0022), (-0.038, 0.014, BZ1 + 0.0022),
                    (-0.0415, -0.006, BZ1 + 0.0040), (-0.0385, -0.006, BZ1 + 0.0040),
                    (-0.0415, -0.006, BZ1 + 0.0055), (-0.0385, -0.006, BZ1 + 0.0055),
                    (-0.042, 0.012, BZ1 + 0.0034), (-0.038, 0.012, BZ1 + 0.0034)], METAL,
     bevel=0.0004, seg=1)
# lens release button (right of the mount from the front)
dial("LensRelease", 0.0, 0.0, 0.0, 0.0022, 0.0034, CHROME, teeth=16, depth=0.0002)
_lr = PARTS[-1]
_lr.data.transform(Matrix.Rotation(math.radians(90), 4, "X"))  # axis now along Blender -Y = glTF +Z
_lr.data.transform(Matrix.Translation(V(0.036, -0.016, BZ1)))
# flash sync sockets on the front-left
for i, yy in enumerate((0.012, 0.002)):
    _s = lathe("Sync", [(0.0026, 0.0), (0.0026, 0.0018), (0.0018, 0.0022), (0.0012, 0.0022), (0.0012, 0.0010),
                   (0.0, 0.0010)], CHROME, 24, 0.042, yy, keep=False)
    _s.data.transform(Matrix.Translation(V(0, 0, BZ1)))
    PARTS.append(_s)

# strap lugs with split rings
def torus(name, c, R, r, seg=24, tseg=8, axis="x", mat=CHROME):
    mb = MB()
    rows = []
    for i in range(seg):
        a = TAU * i / seg
        row = []
        for j in range(tseg):
            b = TAU * j / tseg
            rr = R + r * math.cos(b)
            h = r * math.sin(b)
            if axis == "x":   # ring lies in the YZ plane... we want the ring in the XY plane facing Z
                p = (c[0] + rr * math.cos(a), c[1] + rr * math.sin(a), c[2] + h)
            else:
                p = (c[0] + h, c[1] + rr * math.sin(a), c[2] + rr * math.cos(a))
            row.append(p)
        rows.append(row)
    rows.append(rows[0])
    mb.loft(rows, mat, True, False, False)
    ob = mb.build(name)
    recalc_normals(ob)
    PARTS.append(ob)


for s in (-1, 1):
    _p = lathe("LugPost", [(0.0024, 0.0), (0.0024, 0.0030), (0.0018, 0.0040), (0.0, 0.0040)], CHROME, 20,
          keep=False)
    _p.data.transform(Matrix.Rotation(math.radians(90 * s), 4, "Z"))
    _p.data.transform(Matrix.Translation(V(s * (BX - 0.001), 0.019, -0.002)))
    PARTS.append(_p)
    torus("SplitRing", (s * (BX + 0.0050), 0.0150, -0.002), 0.0052, 0.0006, 28, 8, axis="x")

# bottom: tripod socket and rewind release
_t = lathe("Tripod", [(0.0055, 0.0), (0.0055, 0.0008), (0.0032, 0.0010), (0.0032, 0.0002), (0.0, 0.0002)], CHROME,
      32, keep=False)
_t.data.transform(Matrix.Rotation(math.radians(90), 4, "X"))
_t.data.transform(Matrix.Translation(V(0.0, BY0 - 0.0008, -0.002)))
PARTS.append(_t)

# ------------------------------------------------------------------ join + export
def join(objs, name):
    for o in bpy.context.scene.objects:
        o.select_set(False)
    with bpy.context.temp_override(active_object=objs[0], object=objs[0],
                                   selected_objects=objs, selected_editable_objects=objs):
        bpy.ops.object.join()
    ob = objs[0]
    ob.name = name
    ob.data.name = name
    return ob


# leftovers (temporary objects that were baked into PARTS by transform) are already in PARTS
for o in PARTS + GLASS_PARTS:
    xs = [v.co.x for v in o.data.vertices]
    if xs and (min(xs) < -0.086 or max(xs) > 0.086):
        print("NODE OUTLIER", o.name, min(xs), max(xs))
for m in bpy.data.materials:
    m.use_backface_culling = m not in (GLASS, GLASS2)
slr = join(PARTS, "SLR")
glass = join(GLASS_PARTS, "LensGlass")
for o in list(bpy.data.objects):
    if o.type == "MESH" and o not in (slr, glass):
        bpy.data.objects.remove(o)
# merge coincident verts inside each part only where safe (tiny tolerance)
bm = bmesh.new(); bm.from_mesh(slr.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-7)
bm.to_mesh(slr.data); bm.free()

report([slr, glass])

if REVIEW:
    out = SCRATCH.replace("/models", "/camera")
    os.makedirs(out, exist_ok=True)
    globals()["SCRATCH"] = out
    import _common
    _common.SCRATCH = out
    review_sheet("cam_34", (0.20, 0.10, 0.26), (0, 0.010, 0.010), lens=60, light_scale=0.12, key_energy=900)
    review_sheet("cam_front", (0.0, 0.0, 0.32), (0, 0.0, 0.0), lens=60, light_scale=0.12, key_energy=900)
    review_sheet("cam_top", (-0.10, 0.28, -0.12), (0, 0.02, 0.0), lens=55, light_scale=0.12, key_energy=900)
    review_sheet("cam_lens", (0.035, 0.025, 0.15), (0, -0.003, 0.05), lens=85, light_scale=0.1, key_energy=900)
    review_sheet("cam_back", (-0.18, 0.08, -0.26), (0, 0.01, 0.0), lens=60, light_scale=0.12, key_energy=900)

export_glb("camera", [slr, glass])

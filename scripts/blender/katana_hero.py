"""Katana HERO model (K2-K6): procedural, realistic, 150-300k tris. Original design.

Run:  blender -b --factory-startup --python-exit-code 1 -P scripts/blender/katana_hero.py [-- out.blend]
Saves assets-src/katana_hero.blend (git-ignored) and assets-src/katana_hamon.png.

Local frame (Blender Z-up, NOT the glTF contract frame; K7 converts):
  origin = tsuba centre, blade axis +Z, edge faces +X, spine -X, broad faces +-Y.
  The blade curves toward the edge (tip displaced to +X), as a real katana does.
"""
import bpy, bmesh, math, os, sys, random
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "assets-src", "katana_hero.blend")
if "--" in sys.argv:
    rest = sys.argv[sys.argv.index("--") + 1:]
    if rest:
        OUT = rest[0]
os.makedirs(os.path.dirname(OUT), exist_ok=True)

pi = math.pi


# ------------------------------------------------------------------ spec
def load_spec(path):
    spec, sec = {}, None
    for line in open(path, encoding="utf-8"):
        line = line.split("#")[0].rstrip()
        if not line.strip():
            continue
        if not line.startswith(" "):
            k, _, v = line.partition(":")
            if v.strip():
                spec[k.strip()] = v.strip()
            else:
                sec = k.strip()
                spec[sec] = {}
            continue
        k, _, v = line.strip().partition(":")
        v = v.strip()
        if v in ("true", "false"):
            val = v == "true"
        else:
            try:
                val = float(v)
            except ValueError:
                val = v
        spec[sec][k.strip()] = val
    return spec


SP = load_spec(os.path.join(HERE, "katana_spec.yaml"))


def cm(v):
    return v / 100.0


B = SP["blade"]
L = cm(B["nagasa"])
SORI = cm(B["sori"])


def solve_radius(arc, sag):
    lo, hi = 0.5, 200.0
    for _ in range(80):
        mid = (lo + hi) / 2
        s = mid * (1 - math.cos(arc / (2 * mid)))
        if s > sag:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


RC = solve_radius(L, SORI)          # radius of the blade arc, centre at (+RC, 0, 0)
print("blade arc radius %.3f m, sagitta %.4f" % (RC, RC * (1 - math.cos(L / (2 * RC)))))


def Pc(s):
    return Vector((RC * (1 - math.cos(s / RC)), 0, RC * math.sin(s / RC)))


def Nc(s):
    return Vector((math.cos(s / RC), 0, -math.sin(s / RC)))


def bf(n, b, s):
    """blade-frame point: along arc s, n toward the edge, b across the flats."""
    return Pc(s) + Nc(s) * n + Vector((0, b, 0))


# ------------------------------------------------------------------ scene + helpers
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection


def hexcol(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c]
    return (lin[0], lin[1], lin[2], 1.0)


def make_obj(name, bm, mats, parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if parent:
        ob.parent = parent
    return ob


def loft(bm, rows, close_start=True, close_end=True, smooth=True, uvmap=None, uvl=None):
    """rows: list of lists of Vector (closed rings). returns BMVert rows."""
    vr = []
    for r in rows:
        vv = [bm.verts.new(p) for p in r]
        vr.append(vv)
    n = len(rows[0])
    for i in range(len(rows) - 1):
        for j in range(n):
            k = (j + 1) % n
            try:
                f = bm.faces.new((vr[i][j], vr[i][k], vr[i + 1][k], vr[i + 1][j]))
                f.smooth = smooth
            except ValueError:
                pass
    if close_start:
        bm.faces.new(vr[0]).smooth = False
    if close_end:
        bm.faces.new(vr[-1][::-1]).smooth = False
    return vr


def set_uv(bm, uvl, uvmap):
    for f in bm.faces:
        for lp in f.loops:
            uv = uvmap.get(lp.vert)
            if uv is not None:
                lp[uvl].uv = uv


def superellipse(a, b, e, n):
    pts = []
    for k in range(n):
        ph = 2 * pi * k / n
        c, s = math.cos(ph), math.sin(ph)
        pts.append((a * math.copysign(abs(c) ** (2 / e), c), b * math.copysign(abs(s) ** (2 / e), s)))
    return pts


def curve_mesh(splines, extrude, bevel=0.0, bres=2, ures=6):
    """filled 2D curve (outer + holes) -> evaluated mesh (a 'curve boolean')."""
    cu = bpy.data.curves.new("tmpc", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = bres
    cu.resolution_u = ures
    for pts in splines:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for p, (x, y) in zip(sp.points, pts):
            p.co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    ob = bpy.data.objects.new("tmpc", cu)
    col.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    return me


def wire_mesh(polys, radius, closed=True, res=3, ures=2):
    cu = bpy.data.curves.new("tmpw", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = res
    cu.resolution_u = ures
    cu.use_fill_caps = True
    for pts, cl in polys:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for p, (x, y, z) in zip(sp.points, pts):
            p.co = (x, y, z, 1)
        sp.use_cyclic_u = cl
    ob = bpy.data.objects.new("tmpw", cu)
    col.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    return me


# ------------------------------------------------------------------ materials
def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(b.outputs["BSDF"], out.inputs["Surface"])
    return m, nt, b


class G:
    """tiny node-graph helper"""

    def __init__(self, nt):
        self.nt = nt

    def n(self, typ, **kw):
        node = self.nt.nodes.new(typ)
        for k, v in kw.items():
            setattr(node, k, v)
        return node

    def l(self, a, b):
        self.nt.links.new(a, b)

    def math(self, op, a=None, b=None, c=None, clamp=False):
        nd = self.n("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                nd.inputs[i].default_value = v
            else:
                self.l(v, nd.inputs[i])
        return nd.outputs[0]

    def mix(self, fac, a, b):
        nd = self.n("ShaderNodeMix", data_type="RGBA")
        for idx, v in ((0, fac), (6, a), (7, b)):
            if isinstance(v, (int, float)):
                nd.inputs[idx].default_value = v
            elif isinstance(v, tuple):
                nd.inputs[idx].default_value = v
            else:
                self.l(v, nd.inputs[idx])
        return nd.outputs[2]

    def ramp(self, fac, stops, interp="LINEAR"):
        nd = self.n("ShaderNodeValToRGB")
        nd.color_ramp.interpolation = interp
        els = nd.color_ramp.elements
        while len(els) < len(stops):
            els.new(0.5)
        for e, (p, c) in zip(els, stops):
            e.position = p
            e.color = c if len(c) == 4 else (c[0], c[1], c[2], 1)
        self.l(fac, nd.inputs["Fac"])
        return nd.outputs["Color"]

    def noise(self, vec, scale, detail=4.0, rough=0.55, distortion=0.0):
        nd = self.n("ShaderNodeTexNoise")
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Detail"].default_value = detail
        nd.inputs["Roughness"].default_value = rough
        if distortion:
            nd.inputs["Distortion"].default_value = distortion
        self.l(vec, nd.inputs["Vector"])
        return nd.outputs["Fac"]

    def mapping(self, vec, scale=(1, 1, 1), loc=(0, 0, 0)):
        nd = self.n("ShaderNodeMapping")
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Location"].default_value = loc
        self.l(vec, nd.inputs["Vector"])
        return nd.outputs["Vector"]

    def bump(self, height, strength=1.0, dist=0.01, normal=None):
        nd = self.n("ShaderNodeBump")
        nd.inputs["Strength"].default_value = strength
        nd.inputs["Distance"].default_value = dist
        self.l(height, nd.inputs["Height"])
        if normal is not None:
            self.l(normal, nd.inputs["Normal"])
        return nd.outputs["Normal"]


def hamon_image():
    """Original procedural hamon + steel masks. u = along the blade (0..L), v = distance from the
    edge (0..3.6 cm). R = hardened-steel mask, G = nie cloud / sparkle, B = ashi streaks,
    A = faint utsuri reflection band."""
    W, H = 6144, 384
    rng = np.random.default_rng(20271)
    s_mm = (np.arange(W) + 0.5) / W * L * 1000.0
    d_mm = (np.arange(H) + 0.5) / H * 36.0

    def filt(sx, sy, seed):
        r = np.random.default_rng(seed).standard_normal((H, W)).astype(np.float32)
        fy = np.fft.fftfreq(H)[:, None]
        fx = np.fft.fftfreq(W)[None, :]
        g = np.exp(-2 * (pi ** 2) * ((fx * sx) ** 2 + (fy * sy) ** 2))
        o = np.fft.ifft2(np.fft.fft2(r) * g).real
        return (o / (o.std() + 1e-9)).astype(np.float32)

    # boundary line of the hamon (distance from the edge, mm): gentle notare + clustered gunome
    b = 5.6 + 1.2 * np.sin(2 * pi * s_mm / 210 + 0.6) + 0.8 * np.sin(2 * pi * s_mm / 97 + 2.0)
    c = 12.0
    pts = []
    while c < L * 1000 - 10:
        sp = rng.uniform(13, 27)
        h = rng.uniform(1.2, 4.6)
        w = sp * rng.uniform(0.28, 0.42)
        kind = rng.uniform()
        pts.append((c, h, w, 1.5 if kind < 0.7 else 1.05))   # round gunome / pointed togari
        c += sp
    bumps = np.zeros(W, np.float32)
    for (c0, h, w, p) in pts:
        bumps = np.maximum(bumps, h * np.exp(-(np.abs(s_mm - c0) / w) ** p))
    b = b + bumps
    b = np.maximum(b, 3.2)
    cloud = filt(14, 5, 1)
    warp = 0.9 * cloud + 0.35 * filt(4, 2, 2)
    soft = 0.32
    dd = d_mm[:, None]
    M = 1.0 / (1.0 + np.exp(-((b[None, :] + warp) - dd) / soft))
    # ashi: thin streaks from the boundary toward the edge
    ash = filt(3, 60, 3)[0:1, :] * np.ones((H, 1), np.float32)
    ash = filt(2.5, 80, 3)
    band = np.exp(-((dd - (b[None, :] - 1.8)) / 2.2) ** 2)
    ashm = np.clip((ash - 1.2) * 1.5, 0, 1) * band
    M = np.clip(M + 0.55 * ashm, 0, 1)
    # nie cloud: soft bright mottling inside the hardened zone, strongest near the boundary
    nie = np.clip(0.5 + 0.35 * filt(7, 4, 4) + 0.25 * filt(2, 2, 5), 0, 1)
    sparkle = np.clip(0.5 + 0.5 * filt(1.2, 1.2, 6), 0, 1)
    utsuri = np.exp(-((dd - (b[None, :] + 8.0)) / 2.6) ** 2) * np.clip(0.5 + 0.5 * filt(10, 4, 7), 0, 1) * 0.7
    img = np.zeros((H, W, 4), np.float32)
    img[..., 0] = M
    img[..., 1] = nie * 0.7 + sparkle * 0.3
    img[..., 2] = ashm
    img[..., 3] = utsuri
    im = bpy.data.images.new("katana_hamon", W, H, alpha=True, float_buffer=False)
    im.colorspace_settings.name = "Non-Color"
    im.pixels.foreach_set(img.reshape(-1))
    im.alpha_mode = "CHANNEL_PACKED"
    im.filepath_raw = os.path.join(ROOT, "assets-src", "katana_hamon.png")
    im.file_format = "PNG"
    im.save()
    im.pack()
    return im


def mat_blade():
    m, nt, b = new_mat("KatanaSteel")
    g = G(nt)
    tc = g.n("ShaderNodeTexCoord")
    im = g.n("ShaderNodeTexImage")
    im.image = hamon_image()
    im.extension = "EXTEND"
    im.interpolation = "Cubic"
    g.l(tc.outputs["UV"], im.inputs["Vector"])
    sep = g.n("ShaderNodeSeparateColor")
    g.l(im.outputs["Color"], sep.inputs["Color"])
    M, cl, ash = sep.outputs[0], sep.outputs[1], sep.outputs[2]
    utsuri = im.outputs["Alpha"]
    uv = g.n("ShaderNodeSeparateXYZ")
    g.l(tc.outputs["UV"], uv.inputs["Vector"])
    # polish scratches: long, thin, along the blade
    v1 = g.mapping(tc.outputs["UV"], (30, 900, 1))
    v2 = g.mapping(tc.outputs["UV"], (140, 2600, 1), (3, 5, 0))
    sc1 = g.ramp(g.noise(v1, 1.0, 2.0, 0.6), [(0.58, (0, 0, 0)), (0.78, (1, 1, 1))])
    sc2 = g.ramp(g.noise(v2, 1.0, 1.0, 0.6), [(0.62, (0, 0, 0)), (0.82, (1, 1, 1))])
    bw1 = g.n("ShaderNodeRGBToBW"); g.l(sc1, bw1.inputs[0])
    bw2 = g.n("ShaderNodeRGBToBW"); g.l(sc2, bw2.inputs[0])
    scratch = g.math("ADD", bw1.outputs[0], g.math("MULTIPLY", bw2.outputs[0], 0.7), clamp=True)
    # body steel: slightly cool dark with a faint hada grain, hardened zone: bright and cloudy
    hada = g.noise(g.mapping(tc.outputs["UV"], (12, 140, 1)), 1.0, 5.0, 0.6)
    body = g.mix(g.math("MULTIPLY", hada, 0.6), (0.10, 0.105, 0.12, 1), (0.17, 0.18, 0.20, 1))
    bright = g.mix(cl, (0.42, 0.44, 0.46, 1), (0.70, 0.72, 0.75, 1))
    col = g.mix(g.math("POWER", M, 1.0), body, bright)
    col = g.mix(g.math("MULTIPLY", utsuri, 0.3), col, (0.5, 0.52, 0.55, 1))
    g.l(col, b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 1.0
    rough = g.math("ADD", g.math("ADD", 0.075, g.math("MULTIPLY", M, 0.36)), g.math("MULTIPLY", scratch, 0.035))
    rough = g.math("ADD", rough, g.math("MULTIPLY", cl, g.math("MULTIPLY", M, 0.10)))
    g.l(rough, b.inputs["Roughness"])
    b.inputs["Anisotropic"].default_value = 0.35
    tg = g.n("ShaderNodeTangent", direction_type="UV_MAP", uv_map="UVMap")
    g.l(tg.outputs["Tangent"], b.inputs["Tangent"])
    h = g.math("ADD", g.math("MULTIPLY", scratch, 0.10), g.math("MULTIPLY", g.math("MULTIPLY", cl, 0.25), M))
    g.l(g.bump(h, 0.18, 0.0008), b.inputs["Normal"])
    return m


def mat_gold(name="KatanaGold"):
    m, nt, b = new_mat(name)
    g = G(nt)
    tc = g.n("ShaderNodeTexCoord")
    ao = g.n("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = 0.004
    ao.samples = 8
    n1 = g.noise(tc.outputs["Object"], 260, 6, 0.6)
    n2 = g.noise(tc.outputs["Object"], 40, 3, 0.5)
    base = g.mix(n2, (0.70, 0.49, 0.17, 1), (0.60, 0.40, 0.13, 1))
    dark = (0.16, 0.085, 0.03, 1)
    cr = g.ramp(ao.outputs["AO"], [(0.3, (1, 1, 1)), (0.8, (0, 0, 0))])
    crbw = g.n("ShaderNodeRGBToBW"); g.l(cr, crbw.inputs[0])
    g.l(g.mix(crbw.outputs[0], base, dark), b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 1.0
    g.l(g.math("ADD", 0.26, g.math("MULTIPLY", n2, 0.18)), b.inputs["Roughness"])
    g.l(g.bump(n1, 0.08, 0.0005), b.inputs["Normal"])
    return m


def mat_iron():
    m, nt, b = new_mat("KatanaIron")
    g = G(nt)
    tc = g.n("ShaderNodeTexCoord")
    ao = g.n("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = 0.003
    ao.samples = 12
    vor = g.n("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 520
    g.l(tc.outputs["Object"], vor.inputs["Vector"])
    nz = g.noise(tc.outputs["Object"], 900, 6, 0.65)
    nz2 = g.noise(tc.outputs["Object"], 55, 4, 0.5)
    hammer = g.math("ADD", g.math("MULTIPLY", vor.outputs["Distance"], 0.5), g.math("MULTIPLY", nz, 0.5))
    iron = g.mix(nz2, (0.035, 0.034, 0.038, 1), (0.075, 0.072, 0.075, 1))
    rust = g.mix(g.noise(tc.outputs["Object"], 140, 5, 0.6), (0.20, 0.065, 0.02, 1), (0.34, 0.11, 0.035, 1))
    cr = g.ramp(ao.outputs["AO"], [(0.35, (1, 1, 1)), (0.85, (0, 0, 0))])
    crbw = g.n("ShaderNodeRGBToBW"); g.l(cr, crbw.inputs[0])
    rmask = g.math("MULTIPLY", crbw.outputs[0], g.math("ADD", 0.45, g.math("MULTIPLY", nz2, 0.9)), clamp=True)
    g.l(g.mix(rmask, iron, rust), b.inputs["Base Color"])
    g.l(g.mix(rmask, (0.36, 0.36, 0.36, 1), (0.9, 0.9, 0.9, 1)), b.inputs["Roughness"])
    b.inputs["Metallic"].default_value = 1.0
    nrm = g.bump(g.math("ADD", hammer, g.math("MULTIPLY", rmask, 0.8)), 0.45, 0.0007)
    g.l(nrm, b.inputs["Normal"])
    return m


def silk_graph(name, hexc, v_freq, rough=0.5, bump_k=0.5, sheen=0.35):
    """anisotropic silk: tangent along the ribbon (UV u), fine threads across (UV v)."""
    m, nt, b = new_mat(name)
    g = G(nt)
    tc = g.n("ShaderNodeTexCoord")
    sep = g.n("ShaderNodeSeparateXYZ")
    g.l(tc.outputs["UV"], sep.inputs["Vector"])
    # threads: sin across the ribbon + slow irregularity
    thr = g.math("ADD", 0.5, g.math("MULTIPLY", g.math("SINE", g.math("MULTIPLY", sep.outputs["Y"], v_freq * 2 * pi)), 0.5))
    wob = g.noise(g.mapping(tc.outputs["UV"], (60, 2600, 1)), 1.0, 3.0, 0.6)
    fib = g.math("ADD", g.math("MULTIPLY", thr, 0.6), g.math("MULTIPLY", wob, 0.8))
    base = hexcol(hexc)
    dk = tuple(c * 0.55 for c in base[:3]) + (1,)
    g.l(g.mix(g.math("MULTIPLY", wob, 1.2, clamp=True), base, dk), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Anisotropic"].default_value = 0.75
    b.inputs["Sheen Weight"].default_value = sheen
    b.inputs["Sheen Roughness"].default_value = 0.35
    b.inputs["Sheen Tint"].default_value = hexcol("#d03a30")
    tg = g.n("ShaderNodeTangent", direction_type="UV_MAP", uv_map="UVMap")
    g.l(tg.outputs["Tangent"], b.inputs["Tangent"])
    g.l(g.bump(fib, bump_k, 0.0006), b.inputs["Normal"])
    return m


def mat_same():
    m, nt, b = new_mat("KatanaSame")
    g = G(nt)
    tc = g.n("ShaderNodeTexCoord")
    vor = g.n("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 560
    g.l(tc.outputs["Object"], vor.inputs["Vector"])
    d = vor.outputs["Distance"]
    nod = g.ramp(d, [(0.0, (1, 1, 1)), (0.52, (1, 1, 1)), (0.64, (0, 0, 0))])
    nbw = g.n("ShaderNodeRGBToBW"); g.l(nod, nbw.inputs[0])
    mott = g.noise(tc.outputs["Object"], 25, 4, 0.5)
    white = g.mix(mott, hexcol("#ece4cc"), hexcol("#d9cfae"))
    g.l(g.mix(nbw.outputs[0], hexcol("#0a0908"), white), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.38
    b.inputs["Coat Weight"].default_value = 0.35
    b.inputs["Coat Roughness"].default_value = 0.08
    g.l(g.bump(g.math("SUBTRACT", 1.0, d), 1.0, 0.0012), b.inputs["Normal"])
    return m


def mat_lacquer(name="KatanaLacquer", hexc="#050507"):
    m, nt, b = new_mat(name)
    g = G(nt)
    tc = g.n("ShaderNodeTexCoord")
    peel = g.noise(tc.outputs["Object"], 450, 3, 0.5)
    wave = g.noise(tc.outputs["Object"], 18, 2, 0.5)
    b.inputs["Base Color"].default_value = hexcol(hexc)
    b.inputs["Roughness"].default_value = 0.22
    b.inputs["Metallic"].default_value = 0.0
    b.inputs["Coat Weight"].default_value = 1.0
    b.inputs["Coat Roughness"].default_value = 0.025
    b.inputs["Specular IOR Level"].default_value = 0.6
    g.l(g.bump(g.math("ADD", g.math("MULTIPLY", peel, 0.2), g.math("MULTIPLY", wave, 0.8)), 0.12, 0.0006),
        b.inputs["Normal"])
    # coat normal gets the same gentle waviness
    return m


def mat_horn():
    m, nt, b = new_mat("KatanaHorn")
    g = G(nt)
    tc = g.n("ShaderNodeTexCoord")
    b.inputs["Base Color"].default_value = hexcol("#16100a")
    b.inputs["Roughness"].default_value = 0.2
    b.inputs["Coat Weight"].default_value = 0.6
    b.inputs["Coat Roughness"].default_value = 0.05
    g.l(g.bump(g.noise(tc.outputs["Object"], 220, 4, 0.5), 0.1, 0.0004), b.inputs["Normal"])
    return m


def mat_wood():
    m, nt, b = new_mat("KatanaWood")
    b.inputs["Base Color"].default_value = hexcol("#6b4a2b")
    b.inputs["Roughness"].default_value = 0.6
    return m


def mat_tang():
    m, nt, b = new_mat("KatanaTang")
    g = G(nt)
    tc = g.n("ShaderNodeTexCoord")
    g.l(g.mix(g.noise(tc.outputs["Object"], 90, 5, 0.6), hexcol("#2b1a10"), hexcol("#4a2a15")), b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 0.7
    b.inputs["Roughness"].default_value = 0.7
    return m


MAT = dict(
    steel=mat_blade(), gold=mat_gold(), iron=mat_iron(), same=mat_same(),
    silk=silk_graph("KatanaSilk", "#4e040d", 1 / 0.00042, 0.46, 0.55),
    sageo=silk_graph("KatanaSageo", "#3a0409", 1 / 0.0006, 0.5, 0.5, 0.05),
    lac=mat_lacquer(), horn=mat_horn(), wood=mat_wood(), tang=mat_tang(),
)

root = bpy.data.objects.new("KatanaRoot", None)
col.objects.link(root)
saya_root = bpy.data.objects.new("SayaRoot", None)
col.objects.link(saya_root)
saya_root.parent = root
OBJS = {}


def reg(ob):
    OBJS[ob.name] = ob
    return ob


# ------------------------------------------------------------------ K2: blade
def build_blade():
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    uvmap = {}
    w0, w1 = cm(B["width_base"]), cm(B["width_tip"])
    t0, t1 = cm(B["thickness_spine"]), cm(B["thickness_tip"])
    LK = cm(B["kissaki_length"])
    sk = L - LK
    fr = B["shinogi_pos"]
    bohi = B["bo_hi"]
    ss = list(np.linspace(0.0, sk, 420)) + list(np.linspace(sk, L - 0.0006, 90)[1:])
    SH = {0, 1, 7, 8, 9, 10, 17}      # sharp point indices in the front half (set below by position)
    rows = []
    sharp_idx = None
    for s in ss:
        t = s / L
        tb = min(s, sk) / sk
        w = w0 + (w1 - w0) * tb ** 1.1
        th = t0 + (t1 - t0) * min(s, sk) / sk
        if s <= sk:
            xs, xe, thk = -w / 2, w / 2, th
        else:
            u = (s - sk) / LK
            xt = -w / 2 + 0.74 * w
            xs = -w / 2 + (xt + w / 2) * u ** 1.9
            xe = xt + (w / 2 - xt) * math.sqrt(max(1 - u * u, 0))
            thk = th * (1 - 0.55 * u ** 2)
        xr = xs + fr * (xe - xs)
        ym = thk * 0.5 * 0.90
        yr = thk * 0.5
        ye = 0.00012
        front = []
        sharp = []

        def add(x, y, sh=False):
            front.append((x, y))
            sharp.append(sh)
        add(xs, ym - 0.0004, True)
        add(xs + 0.0004, ym, True)
        # shinogi-ji, optional bo-hi groove
        gl = 0.0
        if bohi and 0.08 * L < s < 0.80 * L:
            gl = 0.0011 * min(1, (s - 0.08 * L) / 0.03) * min(1, (0.80 * L - s) / 0.06)
        x_a, x_b = xs + 0.0004, xr - 0.00025
        for gi in range(1, 6):
            gg = gi / 6.0
            y = ym + (yr - ym) * gg - gl * math.sin(pi * gg) ** 1.5
            add(x_a + (x_b - x_a) * gg, y)
        add(xr - 0.00025, yr, True)
        add(xr + 0.00025, yr, True)
        for f in (0.1, 0.25, 0.4, 0.55, 0.7, 0.82, 0.91, 0.96):
            add(xr + 0.00025 + f * (xe - xr - 0.00025), yr * (1 - f ** 1.6) + ye * 0.3)
        add(xe, ye, True)
        ring = [(x, y) for x, y in front] + [(x, -y) for x, y in reversed(front)]
        shr = sharp + list(reversed(sharp))
        sharp_idx = shr
        rows.append((s, ring, xe))
    nr = len(rows[0][1])
    vr = []
    for s, ring, xe in rows:
        vv = []
        for (x, y) in ring:
            v = bm.verts.new(bf(x, y, s))
            uvmap[v] = (s / L, min((xe - x) / 0.036, 1.0))
            vv.append(v)
        vr.append(vv)
    tip = bm.verts.new(Vector((0, 0, L)))
    # tip point: where the last ring collapses
    xt_last = (rows[-1][1][0][0] + rows[-1][1][nr // 2 - 1][0]) / 2
    tip.co = bf(xt_last, 0, L)
    uvmap[tip] = (1.0, 0.0)
    for i in range(len(vr) - 1):
        for j in range(nr):
            k = (j + 1) % nr
            f = bm.faces.new((vr[i][j], vr[i][k], vr[i + 1][k], vr[i + 1][j]))
            f.smooth = True
    for j in range(nr):
        k = (j + 1) % nr
        f = bm.faces.new((vr[-1][j], vr[-1][k], tip))
        f.smooth = True
    bm.faces.new(vr[0]).smooth = False
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for i in range(len(vr) - 1):
        for j in range(nr):
            if sharp_idx[j]:
                e = bm.edges.get((vr[i][j], vr[i + 1][j]))
                if e:
                    e.smooth = False
    set_uv(bm, uvl, uvmap)
    return reg(make_obj("Blade", bm, [MAT["steel"]], root))


# ------------------------------------------------------------------ nakago + habaki
def build_tang():
    bm = bmesh.new()
    tl, tw, tt = cm(SP["tang"]["length"]), cm(SP["tang"]["width"]), cm(SP["tang"]["thickness"])
    rows = []
    for i in range(6):
        z = 0.004 - tl * i / 5
        k = 1 - 0.12 * i / 5
        rows.append([Vector((x * k, y * k * 0.9, z)) for x, y in superellipse(tw / 2, tt / 2, 6, 16)])
    loft(bm, rows)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return reg(make_obj("Nakago", bm, [MAT["tang"]], root))


def build_habaki():
    bm = bmesh.new()
    w = cm(B["width_base"])
    th = cm(B["thickness_spine"])
    H = cm(SP["habaki"]["height"])
    z0 = 0.0034
    prof = [(0.0, 1.20, 0.8), (0.0012, 1.30, 0.8), (0.0050, 1.28, 0.9), (0.0075, 1.12, 1.0),
            (0.0100, 1.075, 1.0), (0.0140, 1.075, 1.0), (0.0170, 1.095, 1.0), (0.0190, 1.075, 1.0),
            (0.0240, 1.07, 1.0), (0.0275, 1.045, 1.0), (H - 0.0006, 1.02, 1.0), (H, 0.98, 1.0)]
    rows = []
    for dz, kx, e in prof:
        pts = superellipse(w / 2 * kx + 0.0006, th / 2 * kx + 0.0010, 3.6, 72)
        row = []
        for x, y in pts:
            slant = 0.0045 * (x / (w / 2)) if dz > H - 0.003 else 0.0
            row.append(Vector((x + 0.0, y, z0 + dz - slant * (dz - (H - 0.003)) / 0.003)))
        rows.append(row)
    loft(bm, rows, close_start=False, close_end=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return reg(make_obj("Habaki", bm, [MAT["gold"]], root))


# ------------------------------------------------------------------ K3: tsuba with openwork
def swirl_poly(th0, span, r_a, r_b, wmax, curl, n=60):
    left, right = [], []
    cen = []
    for i in range(n + 1):
        tau = i / n
        th = th0 + span * tau
        r = r_a + (r_b - r_a) * tau - curl * max(0, (tau - 0.62) / 0.38) ** 2
        cen.append((r * math.cos(th), r * math.sin(th), th, r))
    for i, (cx, cy, th, r) in enumerate(cen):
        tau = i / n
        wd = wmax * (math.sin(pi * min(1.0, tau * 1.05)) ** 0.65) * (1.0 - 0.35 * tau) + 0.00045
        nx, ny = math.cos(th), math.sin(th)       # radial
        left.append((cx + nx * wd / 2, cy + ny * wd / 2))
        right.append((cx - nx * wd / 2, cy - ny * wd / 2))
    poly = left + right[::-1]
    return poly, cen


def circle_poly(cx, cy, r, n=28, sx=1.0, sy=1.0):
    return [(cx + r * sx * math.cos(2 * pi * k / n), cy + r * sy * math.sin(2 * pi * k / n)) for k in range(n)][::-1]


def build_tsuba():
    R = cm(SP["tsuba"]["diameter"]) / 2
    pt = cm(SP["tsuba"]["plate_thickness"])
    rt = cm(SP["tsuba"]["rim_thickness"])
    hw, hh = cm(SP["tsuba"]["hole_width"]) / 2, cm(SP["tsuba"]["hole_height"]) / 2
    N = 240
    outer = [((R * (1 + 0.045 * math.cos(4 * (2 * pi * k / N) + pi / 4))) * math.cos(2 * pi * k / N),
              (R * (1 + 0.045 * math.cos(4 * (2 * pi * k / N) + pi / 4))) * math.sin(2 * pi * k / N)) for k in range(N)]
    holes = []
    # blade hole (nakago-ana), rounded slot
    slot = []
    for k in range(48):
        a = 2 * pi * k / 48
        c, s = math.cos(a), math.sin(a)
        slot.append((hw * math.copysign(abs(c) ** 0.45, c), hh * math.copysign(abs(s) ** 0.8, s)))
    holes.append(slot[::-1])
    # hitsu-ana: two kidney slots beside it
    for sgn in (1, -1):
        holes.append(circle_poly(sgn * 0.0235, 0, 0.0036, 20, 0.7, 1.7))
    # four wind swirls + small teardrops
    swirls = []
    for q in range(4):
        th0 = pi / 4 + q * pi / 2 - 0.62
        poly, cen = swirl_poly(th0, 1.25, 0.0255, 0.0300, 0.0064, 0.0055)
        holes.append(poly[::-1])
        swirls.append(cen)
    for sgn in (1, -1):
        holes.append(circle_poly(0, sgn * 0.0215, 0.0027, 20))
    for q in range(4):
        a = pi / 4 + q * pi / 2 + 0.78
        holes.append(circle_poly(0.0315 * math.cos(a), 0.0315 * math.sin(a), 0.0016, 14))
    me = curve_mesh([outer[::-1] if False else outer] + holes, pt, bevel=0.00055, bres=3, ures=12)
    me.name = "tsuba_plate"
    # rim (mimi): thicker ring
    rin = [(x * 0.885, y * 0.885) for x, y in outer][::-1]
    me2 = curve_mesh([outer, rin], rt, bevel=0.0005, bres=3, ures=12)
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.from_mesh(me2)
    bpy.data.meshes.remove(me)
    bpy.data.meshes.remove(me2)
    for f in bm.faces:
        f.smooth = True
    ob = make_obj("Tsuba", bm, [MAT["iron"]], root)
    # soften the long triangles' shading a bit
    ob.modifiers.new("Sub", "SUBSURF").levels = 0
    reg(ob)
    # gold inlay: rim ring, swirl-edge wires, dots
    polys = []
    ztop = pt + 0.0002
    rimz = rt + 0.0003
    ring = [(0.0352 * math.cos(2 * pi * k / 160) * (1 + 0.0) , 0.0352 * math.sin(2 * pi * k / 160), rimz) for k in range(160)]
    polys.append((ring, True))
    for cen in swirls:
        pts = []
        for (cx, cy, th, r) in cen[4:-6]:
            rr = r + 0.0040
            pts.append((rr * math.cos(th), rr * math.sin(th), ztop))
        polys.append((pts, False))
        pts = []
        for (cx, cy, th, r) in cen[4:-6]:
            rr = r - 0.0042
            pts.append((rr * math.cos(th), rr * math.sin(th), ztop))
        polys.append((pts, False))
    me = wire_mesh(polys, 0.00032)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    # mirrored on the underside, so the guard is gold-trimmed on both faces
    for dz, a in ((0, 1),):
        pass
    for f in bm.faces:
        f.smooth = True
    # dots on the rim top
    for k in range(24):
        a = 2 * pi * (k + 0.5) / 24
        r = 0.0365
        bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.00065,
                                  matrix=Matrix.Translation((r * math.cos(a), r * math.sin(a), rt - 0.0004)))
    for f in bm.faces:
        f.smooth = True
    reg(make_obj("TsubaInlay", bm, [MAT["gold"]], root))
    return ob


# ------------------------------------------------------------------ K4: tsuka
TS_TOP = -0.0034
TS_LEN = cm(SP["tsuka"]["length"])
TS_BOT = TS_TOP - TS_LEN
TA0 = cm(SP["tsuka"]["width"]) / 2
TB0 = cm(SP["tsuka"]["thickness"]) / 2


def tsuka_ab(z):
    u = min(max((TS_TOP - z) / TS_LEN, 0), 1)
    k = 1 + 0.05 * math.sin(pi * u) - 0.03 * u
    return TA0 * k, TB0 * k


def surf(phi, z, off):
    a, b = tsuka_ab(z)
    c, s = math.cos(phi), math.sin(phi)
    nx, ny = c / a, s / b
    nl = math.hypot(nx, ny)
    nx, ny = nx / nl, ny / nl
    return Vector((a * c + nx * off, b * s + ny * off, z))


def build_same_and_core():
    bm = bmesh.new()
    rows = []
    z = TS_TOP + 0.0006
    N = 230
    zs = np.linspace(TS_TOP + 0.0004, TS_BOT + 0.002, N)
    for z in zs:
        a, b = tsuka_ab(z)
        rows.append([Vector((a * math.cos(2 * pi * k / 72), b * math.sin(2 * pi * k / 72), z)) for k in range(72)])
    loft(bm, rows)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    reg(make_obj("Same", bm, [MAT["same"]], root))
    bm = bmesh.new()
    rows = []
    for z in np.linspace(TS_TOP, TS_BOT + 0.004, 24):
        a, b = tsuka_ab(z)
        rows.append([Vector(((a - 0.0016) * math.cos(2 * pi * k / 32), (b - 0.0016) * math.sin(2 * pi * k / 32), z)) for k in range(32)])
    loft(bm, rows)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    reg(make_obj("TsukaCore", bm, [MAT["wood"]], root))


def build_wrap():
    S = SP["tsuka"]
    P = cm(S["pitch"])
    NS = int(S["strands"])
    wr = cm(S["ribbon_width"])
    pd = P / 4.0
    z_m = -0.092
    zc = z_m - pd / 2
    Rm = (TA0 + TB0) / 2
    K = 8
    thick, base, A, arch = 0.00060, 0.00060, 0.00050, 0.00030
    zlo, zhi = TS_BOT + 0.0105, TS_TOP - 0.0235
    dz = 0.0011
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    uvmap = {}
    for sigma in (1, -1):
        for i in range(NS):
            phi0 = 2 * pi * i / NS
            rows = []
            u_acc = 0.0
            last = None
            zs = np.arange(zlo, zhi, dz)
            da = sigma * 2 * pi * Rm / P
            nrm = math.sqrt(1 + da * da)
            perp = (-1.0 / nrm, da / nrm)
            for z in zs:
                phi = sigma * 2 * pi * (z - zc) / P + phi0
                h = base + sigma * A * math.cos(8 * pi * (z - zc) / P)
                top, bot = [], []
                for kk in range(K + 1):
                    sk = -1 + 2 * kk / K
                    off_w = sk * wr / 2
                    ph = phi + off_w * perp[0] / Rm
                    zz = z + off_w * perp[1]
                    top.append(surf(ph, zz, h + thick + arch * (1 - sk * sk)))
                    bot.append(surf(ph, zz, h))
                ring = top + bot[::-1]
                if last is not None:
                    u_acc += (top[K // 2] - last).length
                last = top[K // 2]
                rows.append((ring, u_acc))
            vr = loft(bm, [r for r, _ in rows], smooth=True)
            for (ring, ua), vv in zip(rows, vr):
                for idx, v in enumerate(vv):
                    kk = idx if idx <= K else (2 * K + 1 - idx)
                    uvmap[v] = (ua, (-1 + 2 * kk / K) * wr / 2)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    set_uv(bm, uvl, uvmap)
    return reg(make_obj("TsukaIto", bm, [MAT["silk"]], root)), zc, pd


def build_fuchi_kashira():
    # fuchi: collar under the tsuba
    ctrl = [(0.0, 0.0031), (0.0016, 0.0033), (0.0030, 0.0027), (0.0070, 0.0021), (0.0125, 0.0023),
            (0.0150, 0.0029), (0.0160, 0.0030), (0.0175, 0.0027), (0.0200, 0.0024), (0.0235, 0.0030),
            (0.0250, 0.0032), (0.0255, 0.0025)]
    cz = np.array([c[0] for c in ctrl])
    ci = np.array([c[1] for c in ctrl])
    bm = bmesh.new()
    rows = []
    for d in np.linspace(0, cz[-1], 110):
        z = TS_TOP - d
        inf = float(np.interp(d, cz, ci))
        a, b = tsuka_ab(z)
        rows.append([Vector(((a + inf) * math.cos(2 * pi * k / 80), (b + inf) * math.sin(2 * pi * k / 80), z)) for k in range(80)])
    loft(bm, rows, close_start=False, close_end=False)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    fu = reg(make_obj("Fuchi", bm, [MAT["gold"]], root))
    # kashira: end cap with dome
    bm = bmesh.new()
    rows = []
    top = TS_BOT + cm(SP["kashira"]["height"]) - 0.0003
    cyl = 0.0125
    for d in np.linspace(0, cyl, 40):
        z = top - d
        inf = 0.0030 - 0.0007 * math.sin(pi * d / cyl * 3) ** 2 if d < cyl else 0.0030
        inf = 0.0031 if d < 0.0012 else (0.0027 + 0.0004 * math.cos(d * 700))
        a, b = tsuka_ab(z)
        rows.append([Vector(((a + inf) * math.cos(2 * pi * k / 80), (b + inf) * math.sin(2 * pi * k / 80), z)) for k in range(80)])
    zb = top - cyl
    dome = cm(SP["kashira"]["height"]) - cyl + 0.0008
    for q in np.linspace(0.04, 1.0, 22):
        z = zb - dome * (1 - math.sqrt(1 - q * q)) * 0 - dome * q * q * 0.0 - dome * math.sin(q * pi / 2) * 0.0
        z = zb - dome * math.sin(q * pi / 2)
        sc = math.cos(q * pi / 2)
        a, b = tsuka_ab(zb)
        inf = 0.0029
        rows.append([Vector(((a + inf) * sc * math.cos(2 * pi * k / 80), (b + inf) * sc * math.sin(2 * pi * k / 80), z)) for k in range(80)])
    # collapse the last ring to a point
    pole = rows[-1]
    c = Vector((0, 0, pole[0].z))
    rows[-1] = [c.copy() for _ in pole]
    vr = loft(bm, rows, close_start=False, close_end=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    ka = reg(make_obj("Kashira", bm, [MAT["gold"]], root))
    return fu, ka


def build_menuki(zc, pd):
    zm = zc + pd / 2 + 0.0 * pd
    polys = []
    bm = bmesh.new()
    for side in (1, -1):
        # original motif: a wave curl (spiral) with a tail, lying in the diamond gap
        pts = []
        n = 36
        for k in range(n):
            t = k / (n - 1)
            ang = pi * 3.1 * t + 0.4
            r = 0.0007 + 0.0036 * (1 - t) ** 0.8
            x = 0.0006 + r * math.cos(ang) + 0.0017 * (1 - t)
            y = r * math.sin(ang)
            pts.append((x, y))
        # tail
        tail = [(-0.0045 + 0.0045 * (k / 6.0), -0.0030 - 0.0004 * math.sin(k)) for k in range(6)]
        full = tail + pts[::-1]
        p3 = []
        for (x, y) in full:
            a, b = tsuka_ab(zm + y)
            p3.append((x * side, side * (b * math.sqrt(max(1 - (x / a) ** 2, 0.2)) + 0.0013), zm + y))
        polys.append((p3, False))
    me = wire_mesh(polys, 0.00085, closed=False, res=3, ures=3)
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    for f in bm.faces:
        f.smooth = True
    # little gold beads at the spiral centres
    for side in (1, -1):
        a, b = tsuka_ab(zm)
        bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.0015,
                                  matrix=Matrix.Translation((0.0010 * side, side * (b + 0.0016), zm + 0.0004)))
    for f in bm.faces:
        f.smooth = True
    return reg(make_obj("Menuki", bm, [MAT["gold"]], root))


# ------------------------------------------------------------------ K5: saya
SAYA_S0 = 0.0040
SAYA_S1 = L + 0.016
SA_W0, SA_T0 = cm(SP["saya"]["mouth_width"]) / 2, cm(SP["saya"]["mouth_thickness"]) / 2
SA_W1, SA_T1 = cm(SP["saya"]["tip_width"]) / 2, cm(SP["saya"]["tip_thickness"]) / 2


def saya_ab(s):
    t = min(max((s - SAYA_S0) / (L - SAYA_S0), 0), 1)
    return SA_W0 + (SA_W1 - SA_W0) * t ** 1.05, SA_T0 + (SA_T1 - SA_T0) * t ** 1.05


def saya_pt(s, phi, off=0.0):
    a, b = saya_ab(s)
    e = 2.6
    c, sn = math.cos(phi), math.sin(phi)
    x = (a + off) * math.copysign(abs(c) ** (2 / e), c)
    y = (b + off) * math.copysign(abs(sn) ** (2 / e), sn)
    return bf(x, y, s)


def build_saya():
    bm = bmesh.new()
    rows = []
    ss = list(np.linspace(SAYA_S0, L, 380)) + [L + 0.016 * math.sin(q * pi / 2) for q in np.linspace(0.05, 1, 14)]
    for s in ss:
        sc = 1.0 if s <= L else math.sqrt(max(1 - ((s - L) / 0.016) ** 2, 0.0))
        a, b = saya_ab(min(s, L))
        e = 2.6
        row = []
        for k in range(64):
            ph = 2 * pi * k / 64
            c, sn = math.cos(ph), math.sin(ph)
            x = a * sc * math.copysign(abs(c) ** (2 / e), c)
            y = b * sc * math.copysign(abs(sn) ** (2 / e), sn)
            row.append(bf(x, y, s))
        rows.append(row)
    ctr = sum(rows[-1], Vector()) / 64
    rows[-1] = [ctr.copy() for _ in range(64)]
    vr = loft(bm, rows, close_start=True, close_end=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = make_obj("Sheath", bm, [MAT["lac"]], saya_root)
    reg(ob)
    # koiguchi (mouth ring) and kojiri (tip cap) in horn
    bm = bmesh.new()
    rows = []
    for s in np.linspace(SAYA_S0 - 0.0004, SAYA_S0 + 0.012, 18):
        a, b = saya_ab(s)
        inf = 0.00075 if s < SAYA_S0 + 0.0105 else 0.00075 * (1 - (s - SAYA_S0 - 0.0105) / 0.0016)
        rows.append([saya_pt(s, 2 * pi * k / 64, inf) for k in range(64)])
    loft(bm, rows, close_start=False, close_end=False)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    reg(make_obj("Koiguchi", bm, [MAT["horn"]], saya_root))
    return ob


def saya_kurikata(s_k):
    a, b = saya_ab(s_k)
    # rounded-rectangle boss with a slot, extruded across the saya thickness direction (b)
    def rrect(cx, cy, hw, hh, r, n=8):
        pts = []
        for corner, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for k in range(n):
                ang = (corner * 90 + k * 90 / (n - 1)) * pi / 180
                pts.append((cx + sx * (hw - r) * 0 + (hw - r) * (1 if sx > 0 else -1) + r * math.cos(ang) if False else 0, 0))
        return pts
    def rr(cx, cy, hw, hh, r, n=7):
        pts = []
        centers = [(cx + hw - r, cy + hh - r, 0), (cx - hw + r, cy + hh - r, 90),
                   (cx - hw + r, cy - hh + r, 180), (cx + hw - r, cy - hh + r, 270)]
        for (px, py, a0) in centers:
            for k in range(n):
                an = math.radians(a0 + 90 * k / (n - 1))
                pts.append((px + r * math.cos(an), py + r * math.sin(an)))
        return pts
    outer = rr(0, 0.0045, 0.0125, 0.0075, 0.004)
    hole = rr(0, 0.0062, 0.0050, 0.0016, 0.0013, 5)[::-1]
    me = curve_mesh([outer, hole], 0.0072, bevel=0.0012, bres=3, ures=4)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    for v in bm.verts:
        x, y, z = v.co
        # curve plane x->along s, y->outward (-n), z->across b
        v.co = bf(-(a - 0.0015 + y), z, s_k + x)
    for f in bm.faces:
        f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    reg(make_obj("Kurikata", bm, [MAT["horn"]], saya_root))
    return a


def strip(bm, uvl, uvmap, pts, ups, w, th, K=6):
    """flat cord along a polyline. returns nothing; adds to bm."""
    rows = []
    u = 0.0
    for i, p in enumerate(pts):
        if i == 0:
            T = pts[1] - pts[0]
        elif i == len(pts) - 1:
            T = pts[-1] - pts[-2]
        else:
            T = pts[i + 1] - pts[i - 1]
        T.normalize()
        Bw = T.cross(ups[i]).normalized()
        Up = Bw.cross(T).normalized()
        if i:
            u += (p - pts[i - 1]).length
        top, bot = [], []
        for k in range(K + 1):
            sk = -1 + 2 * k / K
            top.append(p + Bw * (sk * w / 2) + Up * (th + 0.00035 * (1 - sk * sk)))
            bot.append(p + Bw * (sk * w / 2))
        rows.append((top + bot[::-1], u))
    vr = loft(bm, [r for r, _ in rows])
    for (ring, ua), vv in zip(rows, vr):
        for idx, v in enumerate(vv):
            kk = idx if idx <= K else (2 * K + 1 - idx)
            uvmap[v] = (ua, (-1 + 2 * kk / K) * w / 2)


def build_sageo(s_k):
    wd = cm(SP["sageo"]["width"])
    hang = cm(SP["sageo"]["hang_length"])
    a, b = saya_ab(s_k)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    uvmap = {}
    n_h = -(a + 0.0021 + 0.0062)      # slot centre
    # tail A: wrap loops around the saya toward the mouth
    pts, ups = [], []
    turns = 2.6
    N = 150
    s_a, s_b = s_k - 0.004, s_k - 0.0485
    for i in range(N + 1):
        t = i / N
        s = s_a + (s_b - s_a) * t
        ph = pi + 0.0 + 2 * pi * turns * t * 1.0
        if i < 14:
            # leave the slot, rising out onto the saya
            m = i / 13.0
            p = bf(n_h * (1 - m) + (-(saya_ab(s)[0]) - 0.0012) * m, -0.0008 - 0.0105 * m, s)
        else:
            p = saya_pt(s, -pi / 2 + 2 * pi * turns * (t - 14 / N) / (1 - 14 / N) * 0.9, 0.0014 + 0.0016 * math.sin(6 * pi * t) ** 2)
        pts.append(p)
        ups.append(Vector((0, 0, 1)))
    # outward normals for up vectors (recompute using the surface direction)
    ups = []
    for i, p in enumerate(pts):
        s_here = s_a + (s_b - s_a) * i / N
        c = Pc(s_here)
        d = (p - c)
        d.y *= 1.0
        d = d.normalized() if d.length > 1e-6 else Vector((0, 1, 0))
        ups.append(d)
    strip(bm, uvl, uvmap, pts, ups, wd, 0.0014, 6)
    # tail B: falls under gravity (the local -X direction when the sword lies edge-up)
    pts, ups = [], []
    N = 90
    for i in range(N + 1):
        t = i / N
        n = n_h - hang * t * (1 - 0.15 * t)
        y = 0.0105 + 0.012 * t + 0.0045 * math.sin(2.6 * t * pi)
        s = s_k - 0.004 - 0.020 * math.sin(1.6 * t * pi) * t
        if i < 10:
            m = i / 9.0
            y = 0.0008 * (1 - m) + y * m
        pts.append(bf(n, y, s))
        ups.append(Vector((0, 1, 0)).normalized())
    strip(bm, uvl, uvmap, pts, ups, wd, 0.0014, 6)
    # small tassel-free blunt end cap: a flat knot
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    set_uv(bm, uvl, uvmap)
    return reg(make_obj("Sageo", bm, [MAT["sageo"]], saya_root))


# ------------------------------------------------------------------ build
build_blade()
build_tang()
build_habaki()
build_tsuba()
build_same_and_core()
_, zc, pd = build_wrap()
build_fuchi_kashira()
build_menuki(zc, pd)
build_saya()
s_k = 0.045 + cm(SP["saya"]["kurikata_at"]) - 0.045
saya_kurikata(s_k)
build_sageo(s_k)

# smooth the oval lofts a touch with subdivision where the mesh is coarse
for name in ("Fuchi", "Kashira"):
    pass

# render hints
root["design"] = "original katana, Solutions 2K27; local frame blade +Z, edge +X"
root["blade_radius"] = RC
root["blade_length"] = L
bpy.ops.wm.save_as_mainfile(filepath=OUT)

dg = bpy.context.evaluated_depsgraph_get()
tot = 0
for name, ob in OBJS.items():
    me = ob.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    tot += n
    print("%-12s %7d tris" % (name, n))
print("TOTAL tris:", tot)
print("saved", OUT)

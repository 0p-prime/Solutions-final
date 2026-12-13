"""Katana GAME mesh (K7) + glTF export (K8).  Bakes the hero model (assets-src/katana_hero.blend)
down to ~17k tris with 2K maps, keeps contract node names and writes assets-src/katana_v2.raw.glb.
Run:  blender -b --factory-startup --python-exit-code 1 -P scripts/blender/katana_game.py
then: sh scripts/blender/optimize.sh katana_v2  (meshopt + webp -> public/models/katana_v2.glb)

Local frame = contract frame once exported with +Y up: blade +Z(B) -> +Y(glTF), edge +X.
Nodes: Blade Habaki Tsuba Handle Pommel Sheath.  Clips: Draw (1.2 s), Sheathe (1.2 s).
"""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
import katana_tex

TEX = os.path.join(ROOT, "assets-src", "katana_v2_tex")
os.makedirs(TEX, exist_ok=True)
RAW = os.path.join(ROOT, "assets-src", "katana_v2.raw.glb")
BLEND_OUT = os.path.join(ROOT, "assets-src", "katana_v2_game.blend")
pi = math.pi

bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "assets-src", "katana_hero.blend"))
sc = bpy.context.scene
col = sc.collection
for _m in bpy.data.materials:
    _m.name = "H_" + _m.name
for _me in bpy.data.meshes:
    _me.name = "H_" + _me.name
for _o in bpy.data.objects:
    _o.name = "H_" + _o.name
HERO = {o.name[2:]: o for o in bpy.data.objects if o.type == "MESH"}
HERO_ROOT = bpy.data.objects["H_KatanaRoot"]
L = HERO_ROOT["blade_length"]
RC = HERO_ROOT["blade_radius"]

# spec (mirrors katana_spec.yaml; read the same way as the hero)
sys.argv_backup = sys.argv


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
        try:
            val = {"true": True, "false": False}[v]
        except KeyError:
            try:
                val = float(v)
            except ValueError:
                val = v
        spec[sec][k.strip()] = val
    return spec


SP = load_spec(os.path.join(HERE, "katana_spec.yaml"))
cm = lambda v: v / 100.0
B = SP["blade"]


def Pc(s):
    return Vector((RC * (1 - math.cos(s / RC)), 0, RC * math.sin(s / RC)))


def Nc(s):
    return Vector((math.cos(s / RC), 0, -math.sin(s / RC)))


def bf(n, b, s):
    return Pc(s) + Nc(s) * n + Vector((0, b, 0))


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


# ------------------------------------------------------------------ helpers
def orient_outward(bm, faces=None):
    """flip faces whose normal points toward the (curved) z axis; for convex tube-like pieces"""
    for f in (faces if faces is not None else bm.faces):
        c = f.calc_center_median()
        out = Vector((c.x - tx_(c.z), c.y, 0.0))
        f.normal_update()
        if f.normal.dot(out) < 0:
            f.normal_flip()


def tx_(z):
    return 4.0 * (1 - math.cos(z / 4.0))


def superellipse(a, b, e, n):
    pts = []
    for k in range(n):
        ph = 2 * pi * k / n
        c, s = math.cos(ph), math.sin(ph)
        pts.append((a * math.copysign(abs(c) ** (2 / e), c), b * math.copysign(abs(s) ** (2 / e), s)))
    return pts


def make_obj(name, bm, mats):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    return ob


def loft(bm, rows, close_start=False, close_end=False, smooth=True):
    vr = [[bm.verts.new(p) for p in r] for r in rows]
    n = len(rows[0])
    for i in range(len(rows) - 1):
        for j in range(n):
            k = (j + 1) % n
            try:
                bm.faces.new((vr[i][j], vr[i][k], vr[i + 1][k], vr[i + 1][j])).smooth = smooth
            except ValueError:
                pass
    if close_start:
        bm.faces.new(vr[0]).smooth = False
    if close_end:
        bm.faces.new(vr[-1][::-1]).smooth = False
    return vr


def curve_mesh(splines, extrude, bevel=0.0, bres=1, ures=2):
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


def set_uv(bm, uvl, uvmap):
    for f in bm.faces:
        for lp in f.loops:
            uv = uvmap.get(lp.vert)
            if uv is not None:
                lp[uvl].uv = uv


# ------------------------------------------------------------------ images
def new_img(name, w, h, data=None, linear=True):
    im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    im.colorspace_settings.name = "Non-Color" if linear else "sRGB"
    if data is not None:
        im.pixels.foreach_set(data.reshape(-1).astype(np.float32))
    return im


def get_px(im):
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)


def save_png(im, name, linear):
    path = os.path.join(TEX, name + ".png")
    im.filepath_raw = path
    im.file_format = "PNG"
    im.save()
    r = bpy.data.images.load(path)
    r.colorspace_settings.name = "Non-Color" if linear else "sRGB"
    return r


# ------------------------------------------------------------------ materials (final, export-ready)
def pm(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    return m, nt, b


def tex_node(nt, img, linear):
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    t.interpolation = "Linear"
    img.colorspace_settings.name = "Non-Color" if linear else "sRGB"
    return t


def textured_mat(name, color_img, mr_img, normal_img=None, coat=0.0, uvname="UVMap"):
    m, nt, b = pm(name)
    tc = tex_node(nt, color_img, False)
    nt.links.new(tc.outputs["Color"], b.inputs["Base Color"])
    tm = tex_node(nt, mr_img, True)
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], b.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], b.inputs["Metallic"])
    if normal_img is not None:
        tn = tex_node(nt, normal_img, True)
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    return m


def flat_mat(name, hexc, metallic=0.0, rough=0.5, coat=0.0, coat_rough=0.05):
    m, nt, b = pm(name)
    h = hexc.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c]
    b.inputs["Base Color"].default_value = (lin[0], lin[1], lin[2], 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    if coat:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = coat_rough
    return m


# ------------------------------------------------------------------ blade texture (numpy, no bake needed)
def blade_textures():
    W, H = 2048, 256
    d = katana_tex.hamon_arrays(L, W, H)
    scr = katana_tex.scratch_array(W, H)
    M, cl, ut = d["M"], d["cloud"], d["utsuri"]
    body = np.array([0.26, 0.27, 0.30], np.float32)
    bright = np.array([0.80, 0.82, 0.84], np.float32)
    col_ = body[None, None, :] * np.ones((H, W, 1), np.float32)
    br = bright[None, None, :] * (0.78 + 0.34 * cl)[..., None]
    col_ = col_ * (1 - M[..., None]) + br * M[..., None]
    col_ = col_ * (1 - 0.25 * ut[..., None]) + 0.45 * 0.25 * ut[..., None]
    col_ = col_ * (1 - 0.35 * scr[..., None] * (1 - M[..., None]))
    rough = 0.10 + 0.42 * M + 0.05 * scr + 0.04 * cl * M
    rgba = np.ones((H, W, 4), np.float32)
    rgba[..., :3] = srgb(col_)
    im_c = new_img("blade_color", W, H, rgba, linear=False)
    mr = np.ones((H, W, 4), np.float32)
    mr[..., 0] = 1.0
    mr[..., 1] = np.clip(rough, 0.04, 1)
    mr[..., 2] = 1.0
    im_mr = new_img("blade_mr", W, H, mr)
    return save_png(im_c, "blade_color", False), save_png(im_mr, "blade_mr", True)


# ------------------------------------------------------------------ BLADE (low)
def build_blade(mat_steel, mat_edge):
    w0, w1 = cm(B["width_base"]), cm(B["width_tip"])
    t0, t1 = cm(B["thickness_spine"]), cm(B["thickness_tip"])
    LK = cm(B["kissaki_length"])
    sk = L - LK
    fr = B["shinogi_pos"]
    ss = list(np.linspace(0.0, sk, 56)) + [sk + 0.0004] + list(sk + (L - 0.0007 - sk) * np.array([0.12, 0.25, 0.4, 0.55, 0.68, 0.8, 0.9, 0.96, 1.0]))
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    uvmap = {}
    rows, xes = [], []
    for s in ss:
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
            thk = th * (1 - 0.55 * u ** 2) * (0.93 + 0.07 * min(u / 0.08, 1.0))
        frr = fr if s <= sk else fr - 0.085
        xr = xs + frr * (xe - xs)
        ym, yr, ye = thk * 0.45, thk * 0.5, 0.00014
        front = [(xs, ym), (xr, yr)]
        for f in (0.38, 0.72, 0.93):
            front.append((xr + f * (xe - xr), yr * (1 - f ** 1.6) + ye * 0.3))
        front.append((xe, ye))
        ring = front + [(x, -y) for x, y in reversed(front)]
        rows.append(ring)
        xes.append(xe)
    nr = len(rows[0])
    sharp = {0, 1, 5, 6, 10, 11}
    vr = []
    for s, ring, xe in zip(ss, rows, xes):
        vv = []
        for (x, y) in ring:
            v = bm.verts.new(bf(x, y, s))
            uvmap[v] = (s / L, min((xe - x) / 0.036, 1.0))
            vv.append(v)
        vr.append(vv)
    xt_last = (rows[-1][0][0] + rows[-1][nr // 2 - 1][0]) / 2
    tip = bm.verts.new(bf(xt_last, 0, L))
    uvmap[tip] = (1.0, 0.0)
    for i in range(len(vr) - 1):
        for j in range(nr):
            k = (j + 1) % nr
            f = bm.faces.new((vr[i][j], vr[i][k], vr[i + 1][k], vr[i + 1][j]))
            f.smooth = True
            if j == 5:
                f.material_index = 1
    for j in range(nr):
        bm.faces.new((vr[-1][j], vr[-1][(j + 1) % nr], tip)).smooth = True
    bm.faces.new(vr[0]).smooth = False
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for i in range(len(vr) - 1):
        for j in range(nr):
            if j in sharp:
                e = bm.edges.get((vr[i][j], vr[i + 1][j]))
                if e:
                    e.smooth = False
    yi = 55
    for j in range(nr):
        for r in (yi, yi + 1):
            e = bm.edges.get((vr[r][j], vr[r][(j + 1) % nr]))
            if e:
                e.smooth = False
    set_uv(bm, uvl, uvmap)
    return make_obj("Blade", bm, [mat_steel, mat_edge])


# ------------------------------------------------------------------ HABAKI (low)
def build_habaki(mat):
    bm = bmesh.new()
    w = cm(B["width_base"])
    th = cm(B["thickness_spine"])
    H = cm(SP["habaki"]["height"])
    z0 = 0.0034
    prof = [(0.0, 1.20), (0.0012, 1.30), (0.0050, 1.28), (0.0075, 1.12), (0.0100, 1.075), (0.0190, 1.095),
            (0.0240, 1.07), (H - 0.0006, 1.02), (H, 0.98)]
    rows = []
    for dz, kx in prof:
        pts = superellipse(w / 2 * kx + 0.0006, th / 2 * kx + 0.0010, 3.6, 28)
        rows.append([Vector((x, y, z0 + dz - (0.0045 * (x / (w / 2)) * (dz - (H - 0.003)) / 0.003 if dz > H - 0.003 else 0)))
                     for x, y in pts])
    loft(bm, rows, close_end=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make_obj("Habaki", bm, [mat])


# ------------------------------------------------------------------ TSUKA geometry helpers
TS_TOP = -0.0034
TS_LEN = cm(SP["tsuka"]["length"])
TS_BOT = TS_TOP - TS_LEN
TA0 = cm(SP["tsuka"]["width"]) / 2
TB0 = cm(SP["tsuka"]["thickness"]) / 2
RT = 4.0


def tx(z):
    return RT * (1 - math.cos(z / RT))


def tsuka_ab(z):
    u = min(max((TS_TOP - z) / TS_LEN, 0), 1)
    k = 1 + 0.05 * math.sin(pi * u) - 0.03 * u
    return TA0 * k, TB0 * k


# ------------------------------------------------------------------ TSUBA (low, curve-cut)
def swirl_poly(th0, span, r_a, r_b, wmax, curl, n=22):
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
        nx, ny = math.cos(th), math.sin(th)
        left.append((cx + nx * wd / 2, cy + ny * wd / 2))
        right.append((cx - nx * wd / 2, cy - ny * wd / 2))
    return left + right[::-1]


def circle_poly(cx, cy, r, n, sx=1.0, sy=1.0):
    return [(cx + r * sx * math.cos(2 * pi * k / n), cy + r * sy * math.sin(2 * pi * k / n)) for k in range(n)][::-1]


def build_tsuba(mat):
    R = cm(SP["tsuba"]["diameter"]) / 2
    pt = cm(SP["tsuba"]["plate_thickness"])
    rt = cm(SP["tsuba"]["rim_thickness"])
    hw, hh = cm(SP["tsuba"]["hole_width"]) / 2, cm(SP["tsuba"]["hole_height"]) / 2
    N = 72
    rr = lambda k: R * (1 + 0.045 * math.cos(4 * (2 * pi * k / N) + pi / 4))
    outer = [(rr(k) * math.cos(2 * pi * k / N), rr(k) * math.sin(2 * pi * k / N)) for k in range(N)]
    holes = []
    slot = []
    for k in range(20):
        a = 2 * pi * k / 20
        c, s = math.cos(a), math.sin(a)
        slot.append((hw * math.copysign(abs(c) ** 0.45, c), hh * math.copysign(abs(s) ** 0.8, s)))
    holes.append(slot[::-1])
    for sgn in (1, -1):
        holes.append(circle_poly(sgn * 0.0235, 0, 0.0036, 10, 0.7, 1.7))
    for q in range(4):
        holes.append(swirl_poly(pi / 4 + q * pi / 2 - 0.62, 1.25, 0.0255, 0.0300, 0.0064, 0.0055)[::-1])
    for sgn in (1, -1):
        holes.append(circle_poly(0, sgn * 0.0215, 0.0027, 10))
    for q in range(4):
        a = pi / 4 + q * pi / 2 + 0.78
        holes.append(circle_poly(0.0315 * math.cos(a), 0.0315 * math.sin(a), 0.0016, 8))
    me = curve_mesh([outer] + holes, pt, bevel=0.0, ures=1)
    rin = [(x * 0.885, y * 0.885) for x, y in outer][::-1]
    me2 = curve_mesh([outer, rin], rt, bevel=0.0, ures=1)
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.from_mesh(me2)
    bpy.data.meshes.remove(me)
    bpy.data.meshes.remove(me2)
    for _l in list(bm.loops.layers.uv):
        bm.loops.layers.uv.remove(_l)
    uvl = bm.loops.layers.uv.new("UVMap")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = False
        bottom = f.normal.z < -0.5
        for lp in f.loops:
            x, y, z = lp.vert.co
            u = (x + R * 1.02) / (2 * R * 1.04) * 0.5
            if z < 0:
                u += 0.5
            lp[uvl].uv = (u, (y + R * 1.02) / (2 * R * 1.04))
    # flat top/bottom, smooth the sides lightly via auto angle (leave flat: low-poly plate)
    return make_obj("Tsuba", bm, [mat])


# ------------------------------------------------------------------ HANDLE tube (+fuchi) and POMMEL
def build_handle(mat_wrap, mat_gold):
    ND, NZ = 40, 52
    zs = np.linspace(TS_TOP - 0.0006, TS_BOT + 0.0160, NZ)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    vr = []
    normals = []
    off = 0.0016
    for z in zs:
        a, b = tsuka_ab(z)
        row = []
        for k in range(ND + 1):
            ph = 2 * pi * k / ND
            c, s = math.cos(ph), math.sin(ph)
            nx, ny = c / a, s / b
            nl = math.hypot(nx, ny)
            row.append(bm.verts.new(Vector((a * c + nx / nl * off + tx(z), b * s + ny / nl * off, z))))
            normals.append((nx / nl, ny / nl, 0.0))
        vr.append(row)
    for i in range(NZ - 1):
        for k in range(ND):
            f = bm.faces.new((vr[i][k], vr[i][k + 1], vr[i + 1][k + 1], vr[i + 1][k]))
            f.smooth = True
            for lp, (kk, ii) in zip(f.loops, ((k, i), (k + 1, i), (k + 1, i + 1), (k, i + 1))):
                lp[uvl].uv = (kk / ND, (TS_TOP - 0.0006 - zs[ii]) / (TS_TOP - 0.0006 - zs[-1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    nrm_list = list(normals)
    # fuchi (gold collar) merged into the same node
    ctrl = [(0.0, 0.0031), (0.0016, 0.0033), (0.0030, 0.0027), (0.0070, 0.0021), (0.0125, 0.0023),
            (0.0150, 0.0029), (0.0160, 0.0030), (0.0175, 0.0027), (0.0200, 0.0024), (0.0235, 0.0030),
            (0.0250, 0.0032), (0.0255, 0.0025)]
    cz = np.array([c[0] for c in ctrl])
    ci = np.array([c[1] for c in ctrl])
    rows = []
    for d in np.linspace(0, cz[-1], 22):
        z = TS_TOP - d
        inf = float(np.interp(d, cz, ci))
        a, b = tsuka_ab(z)
        rows.append([Vector(((a + inf) * math.cos(2 * pi * k / 32) + tx(z), (b + inf) * math.sin(2 * pi * k / 32), z)) for k in range(32)])
    nf0 = len(bm.faces)
    fvr = loft(bm, rows)
    orient_outward(bm, list(bm.faces)[nf0:])
    nfv = sum(len(r) for r in fvr)
    # materials: wrap tube = slot 0, fuchi = slot 1
    n_tube_faces = (NZ - 1) * ND
    for i, f in enumerate(bm.faces):
        f.material_index = 0 if i < n_tube_faces else 1
        if i >= n_tube_faces:
            for lp in f.loops:
                lp[uvl].uv = (0.0, 0.0)
    me = bpy.data.meshes.new("Handle")
    bm.to_mesh(me)
    n_tube_verts = (ND + 1) * NZ
    bm.free()
    me.materials.append(mat_wrap)
    me.materials.append(mat_gold)
    ob = bpy.data.objects.new("Handle", me)
    col.objects.link(ob)
    # analytic normals for the tube (hides the UV seam), computed normals elsewhere
    cn = [Vector(me.vertices[i].normal) for i in range(len(me.vertices))]
    for i in range(n_tube_verts):
        cn[i] = Vector(nrm_list[i]).normalized()
    me.normals_split_custom_set_from_vertices(cn)
    return ob


def build_pommel(mat):
    bm = bmesh.new()
    top = TS_BOT + cm(SP["kashira"]["height"]) - 0.0003
    cyl = 0.0125
    rows = []
    for d in np.linspace(0, cyl, 12):
        z = top - d
        inf = 0.0031 if d < 0.0012 else (0.0027 + 0.0004 * math.cos(d * 700))
        a, b = tsuka_ab(z)
        rows.append([Vector(((a + inf) * math.cos(2 * pi * k / 32) + tx(z), (b + inf) * math.sin(2 * pi * k / 32), z)) for k in range(32)])
    zb = top - cyl
    dome = cm(SP["kashira"]["height"]) - cyl + 0.0008
    a, b = tsuka_ab(zb)
    for q in np.linspace(0.12, 1.0, 7):
        z = zb - dome * math.sin(q * pi / 2)
        sc_ = math.cos(q * pi / 2)
        rows.append([Vector(((a + 0.0029) * sc_ * math.cos(2 * pi * k / 32) + tx(zb), (b + 0.0029) * sc_ * math.sin(2 * pi * k / 32), z)) for k in range(32)])
    rows[-1] = [Vector((tx(zb), 0, rows[-1][0].z)) for _ in rows[-1]]
    loft(bm, rows)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    orient_outward(bm)
    return make_obj("Pommel", bm, [mat])


# ------------------------------------------------------------------ SHEATH (low) with kurikata + sageo
SAYA_S0 = 0.0040
SA_W0, SA_T0 = cm(SP["saya"]["mouth_width"]) / 2, cm(SP["saya"]["mouth_thickness"]) / 2
SA_W1, SA_T1 = cm(SP["saya"]["tip_width"]) / 2, cm(SP["saya"]["tip_thickness"]) / 2


def saya_ab(s):
    t = min(max((s - SAYA_S0) / (L - SAYA_S0), 0), 1)
    return SA_W0 + (SA_W1 - SA_W0) * t ** 1.05, SA_T0 + (SA_T1 - SA_T0) * t ** 1.05


def saya_pt(s, phi, off=0.0):
    a, b = saya_ab(s)
    e = 2.6
    c, sn = math.cos(phi), math.sin(phi)
    return bf((a + off) * math.copysign(abs(c) ** (2 / e), c), (b + off) * math.copysign(abs(sn) ** (2 / e), sn), s)


def strip(bm, pts, ups, w, th, K=3):
    rows = []
    for i, p in enumerate(pts):
        T = (pts[1] - pts[0]) if i == 0 else (pts[-1] - pts[-2]) if i == len(pts) - 1 else (pts[i + 1] - pts[i - 1])
        T.normalize()
        Bw = T.cross(ups[i]).normalized()
        Up = Bw.cross(T).normalized()
        top, bot = [], []
        for k in range(K + 1):
            sk = -1 + 2 * k / K
            top.append(p + Bw * (sk * w / 2) + Up * (th + 0.00035 * (1 - sk * sk)))
            bot.append(p + Bw * (sk * w / 2))
        rows.append(top + bot[::-1])
    return loft(bm, rows, close_start=True, close_end=True)


def build_sheath(mat_lac, mat_cord):
    bm = bmesh.new()
    ss = list(np.linspace(SAYA_S0, L, 64)) + [L + 0.016 * math.sin(q * pi / 2) for q in (0.35, 0.7, 1.0)]
    rows = []
    for s in ss:
        sc_ = 1.0 if s <= L else math.sqrt(max(1 - ((s - L) / 0.016) ** 2, 0.0))
        a, b = saya_ab(min(s, L))
        row = []
        for k in range(32):
            ph = 2 * pi * k / 32
            c, sn = math.cos(ph), math.sin(ph)
            row.append(bf(a * sc_ * math.copysign(abs(c) ** (2 / 2.6), c), b * sc_ * math.copysign(abs(sn) ** (2 / 2.6), sn), s))
        rows.append(row)
    ctr = sum(rows[-1], Vector()) / 32
    rows[-1] = [ctr.copy() for _ in range(32)]
    loft(bm, rows, close_start=True)
    # koiguchi ring (slightly proud)
    rows = []
    for s in np.linspace(SAYA_S0 - 0.0004, SAYA_S0 + 0.012, 5):
        inf = 0.00075 if s < SAYA_S0 + 0.0105 else 0.0
        rows.append([saya_pt(s, 2 * pi * k / 32, inf) for k in range(32)])
    loft(bm, rows)
    s_k = SAYA_S0 + cm(SP["saya"]["kurikata_at"]) - 0.045 + 0.045 - SAYA_S0
    s_k = cm(SP["saya"]["kurikata_at"])
    a, b = saya_ab(s_k)
    # kurikata boss
    outer = [(x, y + 0.0045) for x, y in superellipse(0.0135, 0.0075, 3.2, 20)]
    hole = [(x, y + 0.0055) for x, y in superellipse(0.0085, 0.0036, 3.0, 12)][::-1]
    me = curve_mesh([outer, hole], 0.0078, bevel=0.0016, bres=2, ures=2)
    kb = bmesh.new()
    kb.from_mesh(me)
    for _l in list(kb.loops.layers.uv):
        kb.loops.layers.uv.remove(_l)
    bpy.data.meshes.remove(me)
    for v in kb.verts:
        x, y, z = v.co
        v.co = bf(-(a - 0.0015 + y), z, s_k + x)
    for f in kb.faces:
        f.smooth = True
    bmesh.ops.recalc_face_normals(kb, faces=kb.faces)
    nk = len(bm.faces)
    km = bpy.data.meshes.new("k")
    kb.to_mesh(km)
    kb.free()
    bm.from_mesh(km)
    bpy.data.meshes.remove(km)
    n_lac = len(bm.faces)
    # sageo cords (flat, thick) -> material slot 1
    wd = cm(SP["sageo"]["width"])
    hang = cm(SP["sageo"]["hang_length"])
    n_h = -(a + 0.0040)
    pts = []
    N = 70
    s_a, s_b = s_k - 0.004, s_k - 0.0485
    for i in range(N + 1):
        t = i / N
        s = s_a + (s_b - s_a) * t
        if i < 7:
            m = i / 6.0
            p = bf(n_h * (1 - m) + (-(saya_ab(s)[0]) - 0.0012) * m, -0.0008 - 0.0105 * m, s)
        else:
            p = saya_pt(s, -pi / 2 + 2 * pi * 2.6 * (t - 7 / N) / (1 - 7 / N) * 0.9, 0.0014 + 0.0016 * math.sin(6 * pi * t) ** 2)
        pts.append(p)
    ups = []
    for i, p in enumerate(pts):
        d = p - Pc(s_a + (s_b - s_a) * i / N)
        ups.append(d.normalized() if d.length > 1e-6 else Vector((0, 1, 0)))
    strip(bm, pts, ups, wd, 0.0022, 3)
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=1.0,
                              matrix=Matrix.Translation(pts[-1]) @ Matrix.Diagonal((0.0075, 0.0075, 0.0075, 1)))
    pts, ups = [], []
    N = 36
    for i in range(N + 1):
        t = i / N
        n = n_h - hang * t * (1 - 0.15 * t)
        y = 0.0105 + 0.012 * t + 0.0045 * math.sin(2.6 * t * pi)
        s = s_k - 0.004 - 0.020 * math.sin(1.6 * t * pi) * t
        if i < 5:
            y = 0.0008 * (1 - i / 4.0) + y * (i / 4.0)
        pts.append(bf(n, y, s))
        ups.append(Vector((0, 1, 0)))
    strip(bm, pts, ups, wd, 0.0022, 3)
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=1.0,
                              matrix=Matrix.Translation(pts[-1]) @ Matrix.Diagonal((0.0085, 0.0045, 0.0085, 1)))
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1.0,
                              matrix=Matrix.Translation(bf(n_h - 0.012, 0.0, s_k - 0.004)) @ Matrix.Diagonal((0.0075, 0.0120, 0.0105, 1)))
    for i, f in enumerate(bm.faces):
        f.material_index = 0 if i < n_lac else 1
        f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make_obj("Sheath", bm, [mat_lac, mat_cord])


# ------------------------------------------------------------------ baking
bpy.context.scene.render.engine = "CYCLES"
cy = sc.cycles
cy.samples = 24
cy.use_denoising = False
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    cy.device = "GPU"
except Exception as e:
    print("bake on CPU", e)


def emit_variant(mat, inp):
    m = mat.copy()
    nt = m.node_tree
    bsdf = [n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"][0]
    out = [n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"][0]
    em = nt.nodes.new("ShaderNodeEmission")
    s = bsdf.inputs[inp]
    if s.is_linked:
        nt.links.new(s.links[0].from_socket, em.inputs["Color"])
    else:
        v = s.default_value
        em.inputs["Color"].default_value = tuple(v) if hasattr(v, "__len__") else (v, v, v, 1)
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


def run_bake(low, heroes, size, kind, inp=None, linear=True, name="bake"):
    img = new_img(name, size[0], size[1], linear=linear)
    img.pixels.foreach_set(np.zeros(size[0] * size[1] * 4, np.float32))
    # bake material on the low mesh
    bm_ = bpy.data.materials.new("bakemat")
    bm_.use_nodes = True
    nt = bm_.node_tree
    node = nt.nodes.new("ShaderNodeTexImage")
    node.image = img
    nt.nodes.active = node
    saved = list(low.data.materials)
    idx = [pl.material_index for pl in low.data.polygons]
    low.data.materials.clear()
    low.data.materials.append(bm_)
    orig = {}
    if inp:
        for h in heroes:
            orig[h] = list(h.data.materials)
            variants = {}
            for i, m in enumerate(h.data.materials):
                if m.name not in variants:
                    variants[m.name] = emit_variant(m, inp)
                h.data.materials[i] = variants[m.name]
    bpy.ops.object.select_all(action="DESELECT")
    for h in heroes:
        h.hide_set(False)
        h.hide_render = False
        h.select_set(True)
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.0035, max_ray_distance=0.012,
                        margin=10, margin_type="EXTEND", normal_space="TANGENT", use_clear=True)
    for h, ms in orig.items():
        for i, m in enumerate(ms):
            h.data.materials[i] = m
    low.data.materials.clear()
    for m in saved:
        low.data.materials.append(m)
    for pl, i_ in zip(low.data.polygons, idx):
        pl.material_index = i_
    return img


def bake_set(low, heroes, size, tag, metal):
    col_img = run_bake(low, heroes, size, "EMIT", "Base Color", linear=False, name=tag + "_col")
    rgh_img = run_bake(low, heroes, size, "EMIT", "Roughness", linear=True, name=tag + "_rgh")
    ao_img = run_bake(low, heroes, size, "AO", None, linear=True, name=tag + "_ao")
    nrm_img = run_bake(low, heroes, size, "NORMAL", None, linear=True, name=tag + "_nrm")
    c = get_px(col_img)
    ao = get_px(ao_img)[..., 0]
    r = get_px(rgh_img)[..., 0]
    # col_img stores sRGB-encoded values already (sRGB colorspace image); darken by AO
    c[..., :3] *= (0.45 + 0.55 * np.clip(ao, 0, 1))[..., None]
    if metal < 0.5:      # silk reads darker than in the hero (no sheen lobe in glTF): lift the reds
        sat = np.clip((c[..., 0] - np.maximum(c[..., 1], c[..., 2])) * 6, 0, 1) * (c[..., 0] < 0.5)
        c[..., :3] = np.clip(c[..., :3] * (1 + 1.1 * sat[..., None]), 0, 1)
    mr = np.ones_like(c)
    mr[..., 0] = 1
    mr[..., 1] = np.clip(r, 0.04, 1)
    mr[..., 2] = metal
    c[..., 3] = 1
    nrm = get_px(nrm_img)
    nrm[..., 3] = 1
    out = []
    for arr, nm, lin in ((c, tag + "_color", False), (mr, tag + "_mr", True), (nrm, tag + "_normal", True)):
        im = new_img(nm + "_f", size[0], size[1], arr, linear=lin)
        out.append(save_png(im, nm, lin))
    return out


# ------------------------------------------------------------------ build
blade_c, blade_mr = blade_textures()
m_steel = textured_mat("KatanaSteel", blade_c, blade_mr)
m_edge = flat_mat("KatanaEdge", "#e6eefc", metallic=0.7, rough=0.18)
m_gold = flat_mat("KatanaGold", "#b98a35", metallic=1.0, rough=0.34)
m_lac = flat_mat("KatanaLacquer", "#050507", metallic=0.0, rough=0.28, coat=1.0, coat_rough=0.03)
m_cord = flat_mat("KatanaSageo", "#3a0509", metallic=0.0, rough=0.62)

blade = build_blade(m_steel, m_edge)
habaki = build_habaki(m_gold)
placeholder = flat_mat("tmp", "#808080")
tsuba = build_tsuba(placeholder)
handle = build_handle(placeholder, m_gold)
pommel = build_pommel(m_gold)
sheath = build_sheath(m_lac, m_cord)

# low meshes must not occlude the hero during bakes (AO / rust masks use ray queries)
for _o in (blade, habaki, tsuba, handle, pommel, sheath):
    _o.visible_diffuse = _o.visible_glossy = _o.visible_transmission = _o.visible_shadow = False
    _o.visible_volume_scatter = False
# bake handle
hero_handle = [HERO[n] for n in ("Same", "TsukaIto", "Menuki")]
hc, hmr, hn = bake_set(handle, hero_handle, (1024, 2048), "handle", 0.0)
m_wrap = textured_mat("KatanaWrap", hc, hmr, hn)
handle.data.materials[0] = m_wrap
# bake tsuba
hero_tsuba = [HERO[n] for n in ("Tsuba", "TsubaInlay")]
tc_, tmr, tn = bake_set(tsuba, hero_tsuba, (2048, 1024), "tsuba", 1.0)
m_iron = textured_mat("KatanaIron", tc_, tmr, tn)
tsuba.data.materials.clear()
tsuba.data.materials.append(m_iron)
# the Handle bake used slot 0 for the tube; keep fuchi (slot 1) gold
for o in (handle,):
    pass

# remove the hero from the scene, keep only the game objects
GAME = [blade, habaki, tsuba, handle, pommel, sheath]
for n, o in list(HERO.items()):
    bpy.data.objects.remove(o)
for e in [o for o in bpy.data.objects if o.type == "EMPTY"]:
    bpy.data.objects.remove(e)
for o in GAME:
    o.rotation_mode = "XYZ"

for _m in (m_steel, m_edge, m_gold, m_lac, m_cord, m_wrap, m_iron):
    _m.use_backface_culling = True

# stats
dg = bpy.context.evaluated_depsgraph_get()
tot = 0
for o in GAME:
    me = o.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    tot += n
    print("NODE %-8s %6d tris" % (o.name, n))
print("TOTAL tris:", tot)

# ------------------------------------------------------------------ animation clips (NLA tracks -> glTF animations)
FPS = 30
sc.render.fps = FPS
D = 0.80                       # draw distance along the blade arc (m): the tip clears the mouth


def xf(frac):
    th = frac * D / RC
    return (RC * (1 - math.cos(th)), 0.0, -RC * math.sin(th)), -th


def ease(t):
    return t * t * (3 - 2 * t)


MOVERS = [blade, habaki, tsuba, handle, pommel]
for o in MOVERS + [sheath]:
    o.animation_data_create()
for o in MOVERS:
    for clip, rev in (("Draw", False), ("Sheathe", True)):
        act = bpy.data.actions.new(clip + "_" + o.name)
        o.animation_data.action = act
        for fr in range(0, 37, 3):
            t = fr / 36.0
            frac = ease(t) if not rev else 1 - ease(t)
            loc, ry = xf(frac)
            o.location = loc
            o.rotation_euler = (0, ry, 0)
            o.keyframe_insert("location", frame=fr)
            o.keyframe_insert("rotation_euler", frame=fr)
        tr = o.animation_data.nla_tracks.new()
        tr.name = clip
        tr.strips.new(clip, 0, act)
        o.animation_data.action = None
    o.location = (0, 0, 0)
    o.rotation_euler = (0, 0, 0)
# sheath: a static one-frame clip so both clips list every node
for clip in ("Draw", "Sheathe"):
    act = bpy.data.actions.new(clip + "_Sheath")
    sheath.animation_data.action = act
    sheath.keyframe_insert("location", frame=0)
    sheath.keyframe_insert("rotation_euler", frame=0)
    sheath.keyframe_insert("location", frame=36)
    tr = sheath.animation_data.nla_tracks.new()
    tr.name = clip
    tr.strips.new(clip, 0, act)
    sheath.animation_data.action = None
sc.frame_start, sc.frame_end = 0, 36

bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
bpy.ops.object.select_all(action="DESELECT")
for o in GAME:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=RAW, export_format="GLB", use_selection=True, export_yup=True,
                          export_apply=True, export_animations=True, export_animation_mode="NLA_TRACKS",
                          export_image_format="AUTO", export_texcoords=True, export_normals=True,
                          export_tangents=False, export_cameras=False, export_lights=False)
print("EXPORTED", RAW, os.path.getsize(RAW))

"""Samurai v2 shared library: procedural materials + kozane plate generators.

World space is Blender Z-up, figure faces -Y, his left is +X (same as samurai_blockout.py).
Armour parts are described as parametric surfaces S(u, v) -> point; plates (kozane) and
silk lacing are laid out on them.  The same surfaces become the low-poly web shells.
"""
import bpy, bmesh, math, random
from math import pi, sin, cos, sqrt, atan2, radians
from mathutils import Vector, Matrix

MAT_LACQUER, MAT_SILK, MAT_GOLD, MAT_IRON = 0, 1, 2, 3


def lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)


# ======================================================================== materials
def _n(nt, t, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def _mk(name):
    m = bpy.data.materials.get(name)
    if m:
        return m, None
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    return m, nt


def _edge_mask(nt, radius=0.0008, sharp=0.5):
    """1 on convex edges (Bevel-vs-geometry normal), 0 on flats."""
    bev = _n(nt, "ShaderNodeBevel")
    bev.inputs["Radius"].default_value = radius
    geo = _n(nt, "ShaderNodeNewGeometry")
    dot = _n(nt, "ShaderNodeVectorMath", operation="DOT_PRODUCT")
    nt.links.new(bev.outputs["Normal"], dot.inputs[0])
    nt.links.new(geo.outputs["Normal"], dot.inputs[1])
    inv = _n(nt, "ShaderNodeMath", operation="SUBTRACT")
    inv.inputs[0].default_value = 1.0
    nt.links.new(dot.outputs["Value"], inv.inputs[1])
    mul = _n(nt, "ShaderNodeMath", operation="MULTIPLY")
    mul.inputs[1].default_value = 90.0
    nt.links.new(inv.outputs["Value"], mul.inputs[0])
    ramp = _n(nt, "ShaderNodeMapRange")
    ramp.inputs[1].default_value = 0.0
    ramp.inputs[2].default_value = sharp
    nt.links.new(mul.outputs["Value"], ramp.inputs[0])
    return ramp.outputs["Result"], bev.outputs["Normal"]


def _noise(nt, scale, detail=6, rough=0.6, mapping=None, kind="ShaderNodeTexNoise"):
    t = _n(nt, kind)
    t.inputs["Scale"].default_value = scale
    if kind == "ShaderNodeTexNoise":
        t.inputs["Detail"].default_value = detail
        t.inputs["Roughness"].default_value = rough
    return t


def _mix(nt, a, b, fac, kind="RGBA"):
    m = _n(nt, "ShaderNodeMix", data_type=kind)
    ia, ib = (6, 7) if kind == "RGBA" else (2, 3)
    if isinstance(fac, (int, float)):
        m.inputs[0].default_value = fac
    else:
        nt.links.new(fac, m.inputs[0])
    for idx, v in ((ia, a), (ib, b)):
        if isinstance(v, (tuple, int, float)):
            m.inputs[idx].default_value = v
        else:
            nt.links.new(v, m.inputs[idx])
    return m.outputs[2 if kind == "RGBA" else 0]


def _finish(nt, bsdf):
    out = _n(nt, "ShaderNodeOutputMaterial")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def _rnd(nt):
    a = _n(nt, "ShaderNodeAttribute", attribute_name="rnd", attribute_type="GEOMETRY")
    return a.outputs["Fac"] if "Fac" in a.outputs else a.outputs[2]


def mat_lacquer():
    m, nt = _mk("S_lacquer")
    if nt is None:
        return m
    bsdf = _n(nt, "ShaderNodeBsdfPrincipled")
    edge, bevn = _edge_mask(nt)
    r = _rnd(nt)
    nz = _noise(nt, 90, 5)
    scr = _noise(nt, 25, 4)
    # worn iron showing through on edges and scratched patches
    wearmask = _n(nt, "ShaderNodeMath", operation="ADD")
    nt.links.new(edge, wearmask.inputs[0])
    thr = _n(nt, "ShaderNodeMapRange")
    thr.inputs[1].default_value = 0.70
    thr.inputs[2].default_value = 0.80
    nt.links.new(scr.outputs["Fac"], thr.inputs[0])
    nt.links.new(thr.outputs["Result"], wearmask.inputs[1])
    wm = _n(nt, "ShaderNodeMath", operation="MULTIPLY")
    wm.inputs[1].default_value = 0.55
    nt.links.new(wearmask.outputs["Value"], wm.inputs[0])
    wmc = _n(nt, "ShaderNodeClamp")
    nt.links.new(wm.outputs["Value"], wmc.inputs[0])
    lac = _mix(nt, lin("#0c0d10"), lin("#1c1b1d"), r)
    col = _mix(nt, lac, lin("#4a4a50"), wmc.outputs["Result"])
    nt.links.new(col, bsdf.inputs["Base Color"])
    rough = _mix(nt, 0.30, 0.5, wmc.outputs["Result"], "FLOAT")
    nt.links.new(rough, bsdf.inputs["Roughness"])
    met = _mix(nt, 0.0, 0.85, wmc.outputs["Result"], "FLOAT")
    nt.links.new(met, bsdf.inputs["Metallic"])
    bsdf.inputs["Coat Weight"].default_value = 0.7
    bsdf.inputs["Coat Roughness"].default_value = 0.20
    bump = _n(nt, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(nz.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bevn, bump.inputs["Normal"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    _finish(nt, bsdf)
    return m


def mat_silk():
    m, nt = _mk("S_silk_red")
    if nt is None:
        return m
    bsdf = _n(nt, "ShaderNodeBsdfPrincipled")
    r = _rnd(nt)
    twill = _n(nt, "ShaderNodeTexWave", wave_type="BANDS", bands_direction="DIAGONAL")
    twill.inputs["Scale"].default_value = 700
    twill.inputs["Distortion"].default_value = 1.5
    twill.inputs["Detail"].default_value = 1
    fiber = _n(nt, "ShaderNodeTexWave", wave_type="BANDS", bands_direction="X")
    fiber.inputs["Scale"].default_value = 1800
    nz = _noise(nt, 30, 3)
    col = _mix(nt, lin("#8c0a22"), lin("#c4102c"), nz.outputs["Fac"])
    col = _mix(nt, col, lin("#5a0716"), r)
    shade = _mix(nt, col, lin("#3b0510"), twill.outputs["Fac"])
    nt.links.new(shade, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.52
    bsdf.inputs["Sheen Weight"].default_value = 0.15
    bsdf.inputs["Sheen Roughness"].default_value = 0.5
    bump = _n(nt, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.8
    bump.inputs["Distance"].default_value = 0.0008
    mix = _mix(nt, twill.outputs["Fac"], fiber.outputs["Fac"], 0.5 if False else twill.outputs["Fac"], "FLOAT")
    nt.links.new(mix, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    _finish(nt, bsdf)
    return m


def mat_gold():
    m, nt = _mk("S_gold_aged")
    if nt is None:
        return m
    bsdf = _n(nt, "ShaderNodeBsdfPrincipled")
    edge, bevn = _edge_mask(nt, 0.0012)
    nz = _noise(nt, 160, 6)
    pat = _n(nt, "ShaderNodeMapRange")
    pat.inputs[1].default_value = 0.35
    pat.inputs[2].default_value = 0.75
    nt.links.new(nz.outputs["Fac"], pat.inputs[0])
    col = _mix(nt, lin("#a98644"), lin("#d9b866"), pat.outputs["Result"])
    col = _mix(nt, col, lin("#f3d58f"), edge)
    nt.links.new(col, bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = 1.0
    rough = _mix(nt, 0.4, 0.22, pat.outputs["Result"], "FLOAT")
    nt.links.new(rough, bsdf.inputs["Roughness"])
    bump = _n(nt, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.15
    bump.inputs["Distance"].default_value = 0.0015
    nt.links.new(nz.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bevn, bump.inputs["Normal"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    _finish(nt, bsdf)
    return m


def mat_iron():
    m, nt = _mk("S_iron_dark")
    if nt is None:
        return m
    bsdf = _n(nt, "ShaderNodeBsdfPrincipled")
    edge, bevn = _edge_mask(nt, 0.0015)
    nz = _noise(nt, 55, 6)
    nz2 = _noise(nt, 6, 4)
    col = _mix(nt, lin("#1b1c20"), lin("#3a3b41"), nz2.outputs["Fac"])
    col = _mix(nt, col, lin("#6a6a70"), edge)
    # faint rust speckle
    rs = _n(nt, "ShaderNodeMapRange")
    rs.inputs[1].default_value = 0.66
    rs.inputs[2].default_value = 0.8
    nt.links.new(nz.outputs["Fac"], rs.inputs[0])
    col = _mix(nt, col, lin("#4a2a18"), rs.outputs["Result"])
    nt.links.new(col, bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = 0.85
    bsdf.inputs["Roughness"].default_value = 0.42
    bump = _n(nt, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.3
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(nz.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bevn, bump.inputs["Normal"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    _finish(nt, bsdf)
    return m


def mat_cloth(name, hexcol, rough=0.9, weave=1.0, hexcol2=None):
    m, nt = _mk(name)
    if nt is None:
        return m
    bsdf = _n(nt, "ShaderNodeBsdfPrincipled")
    wv = _n(nt, "ShaderNodeTexBrick")
    wv.inputs["Scale"].default_value = 500
    wv.inputs["Mortar Size"].default_value = 0.04
    nz = _noise(nt, 12, 4)
    c = _mix(nt, lin(hexcol), lin(hexcol2 or hexcol), nz.outputs["Fac"])
    c = _mix(nt, lin("#000000"), c, wv.outputs[1])
    nt.links.new(c, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = rough
    bump = _n(nt, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.5 * weave
    bump.inputs["Distance"].default_value = 0.0006
    nt.links.new(wv.outputs[1], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    _finish(nt, bsdf)
    return m


def mat_scarf():
    m, nt = _mk("S_scarf")
    if nt is None:
        return m
    bsdf = _n(nt, "ShaderNodeBsdfPrincipled")
    att = _n(nt, "ShaderNodeAttribute", attribute_name="grad", attribute_type="GEOMETRY")
    ramp = _n(nt, "ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.45
    ramp.color_ramp.elements[0].color = lin("#b00e28")
    ramp.color_ramp.elements[1].position = 0.9
    ramp.color_ramp.elements[1].color = lin("#0b0c10")
    nt.links.new(att.outputs["Fac"], ramp.inputs["Fac"])
    wv = _n(nt, "ShaderNodeTexBrick")
    wv.inputs["Scale"].default_value = 400
    c = _mix(nt, lin("#000000"), ramp.outputs["Color"], wv.outputs[1])
    nt.links.new(c, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.8
    bsdf.inputs["Sheen Weight"].default_value = 0.15
    bump = _n(nt, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.4
    bump.inputs["Distance"].default_value = 0.0005
    nt.links.new(wv.outputs[1], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    _finish(nt, bsdf)
    return m


def armour_mats():
    return [mat_lacquer(), mat_silk(), mat_gold(), mat_iron()]


# ======================================================================== surfaces
class Surf:
    """Parametric surface S(u,v) in [0,1]^2 with an outward-facing normal."""

    def __init__(self, P, ref=None):
        self.P = P
        self.flip = False
        if ref is not None:
            p = self.p(0.5, 0.5)
            if self.n(0.5, 0.5).dot(p - Vector(ref)) < 0:
                self.flip = True

    def p(self, u, v):
        return Vector(self.P(u, v))

    def n(self, u, v):
        e = 1e-3
        du = self.p(min(u + e, 1.0), v) - self.p(max(u - e, 0.0), v)
        dv = self.p(u, min(v + e, 1.0)) - self.p(u, max(v - e, 0.0))
        n = du.cross(dv)
        if n.length < 1e-9:
            n = Vector((0, 0, 1))
        n.normalize()
        return -n if self.flip else n


def tube_surf(a, b, r0, r1, ang0=0.0, ang1=2 * pi, front=Vector((0, -1, 0)), bulge=0.0):
    a, b = Vector(a), Vector(b)
    ax = b - a
    L = ax.length
    ax = ax / L
    e1 = (front - ax * front.dot(ax)).normalized()
    e2 = ax.cross(e1)

    def P(u, v):
        th = ang0 + (ang1 - ang0) * u
        r = r0 + (r1 - r0) * v + bulge * sin(pi * v)
        return a + ax * (L * v) + (e1 * cos(th) + e2 * sin(th)) * r
    return Surf(P, ref=(a + b) / 2)


def poly_ring_surf(zs, rxs, rys, cx=0.0, cy=0.0, rot=0.0, gap=0.0):
    """Closed elliptical loft (cuirass).  zs / rxs / rys are control lists, interpolated smoothly."""
    def interp(vals, t):
        f = t * (len(vals) - 1)
        i = min(int(f), len(vals) - 2)
        k = f - i
        k = k * k * (3 - 2 * k)
        return vals[i] * (1 - k) + vals[i + 1] * k
    z0, z1 = zs[0], zs[-1]

    def P(u, v):
        t = v
        th = rot + 2 * pi * u
        z = z1 + (z0 - z1) * t if False else z1 - (z1 - z0) * t   # v=0 top, v=1 bottom
        tt = 1 - t
        # map z to control index by height
        rz = (z - z0) / (z1 - z0)
        return Vector((cx + interp(rxs, rz) * cos(th), cy + interp(rys, rz) * sin(th), z))
    return Surf(P, ref=(cx, cy, (z0 + z1) / 2))


# ======================================================================== geometry builders
def add_slab(bm, top, bot, mat, rnd=None, layer=None):
    """Box from 4 top + 4 bottom corners (same order).  Normals fixed afterwards."""
    tv = [bm.verts.new(p) for p in top]
    bv = [bm.verts.new(p) for p in bot]
    fs = []
    fs.append(bm.faces.new(tv))
    fs.append(bm.faces.new(bv[::-1]))
    for i in range(4):
        j = (i + 1) % 4
        fs.append(bm.faces.new((tv[i], tv[j], bv[j], bv[i])))
    bmesh.ops.recalc_face_normals(bm, faces=fs)
    # make sure the top face looks outward (away from bottom)
    c_top = sum(top, Vector()) / 4
    c_bot = sum(bot, Vector()) / 4
    if fs[0].normal.dot(c_top - c_bot) < 0:
        for f in fs:
            f.normal_flip()
    for f in fs:
        f.material_index = mat
        if layer is not None and rnd is not None:
            for lp in f.loops:
                lp[layer] = (rnd, rnd, rnd, 1.0)
    return fs


class PartBuilder:
    def __init__(self, seed=1):
        self.bm = bmesh.new()
        self.layer = self.bm.loops.layers.float_color.new("rnd")
        self.rng = random.Random(seed)
        self.specs = []

    def rnd(self):
        return self.rng.random()

    # -- plate rows ----------------------------------------------------------------
    def rows(self, S, nrows, ncols, v0=0.0, v1=1.0, u0=0.0, u1=1.0, lap=0.25, thick=0.0032,
             off=0.0, row_off=0.0016, band=0.10, band_pos=0.0, cords=True, gap=0.035,
             jitter=0.03, band_mat=MAT_SILK, plate_mat=MAT_LACQUER, gold_hem=False, band_h=None,
             cord_w=0.0042, backing=True, knots=False):
        self.specs.append(dict(S=S, u0=u0, u1=u1, v0=v0, v1=v1, off=off + (nrows - 1) * row_off * 0.5 + thick * 0.6,
                               nu=max(ncols, 3), nv=max(nrows, 2), disp=None))
        if backing:
            self.smooth_shell(S, max(ncols * 2, 2), max(nrows * 2, 2), u0=u0, u1=u1, v0=v0, v1=v1, mat=MAT_LACQUER,
                              off=off - 0.0012, thick=0.0022, record=False)
        dv = (v1 - v0) / nrows
        du = (u1 - u0) / ncols
        for r in range(nrows):
            va, vb = v0 + r * dv, min(v1, v0 + (r + 1) * dv + lap * dv)
            ro = off + r * row_off
            for c in range(ncols):
                ua = u0 + c * du + gap * du
                ub = u0 + (c + 1) * du - gap * du
                j = jitter
                ra, rb = self.rng.uniform(-j, j) * du, self.rng.uniform(-j, j) * du
                rv = self.rng.uniform(-j, j) * dv
                rn = self.rng.uniform(-0.0005, 0.0005)
                uu = [ua + ra, ub + rb, ub + rb, ua + ra]
                vv = [va + rv, va + rv, vb + rv * 0.5, vb + rv * 0.5]
                top, bot = [], []
                tilt = self.rng.uniform(-0.0010, 0.0016)
                for k in range(4):
                    uk, vk = min(max(uu[k], 0), 1), min(max(vv[k], 0), 1)
                    p, n = S.p(uk, vk), S.n(uk, vk)
                    tk = tilt if k >= 2 else 0.0
                    top.append(p + n * (ro + rn + thick + tk))
                    bot.append(p + n * (ro + rn + tk))
                add_slab(self.bm, top, bot, plate_mat, self.rnd(), self.layer)
                # vertical lacing cords: thin, slightly irregular (sag / tension), solid lames stay black
                if cords:
                    for cu in (0.27, 0.73):
                        uc = ua + (ub - ua) * cu + self.rng.uniform(-0.05, 0.05) * du
                        sag = self.rng.uniform(-0.12, 0.12) * du
                        wv = cord_w * self.rng.uniform(0.65, 1.0)
                        self.strip(S, uc, uc + sag, va + dv * self.rng.uniform(0.0, 0.05), min(v1, va + dv * 1.04), ro + thick + 0.0007,
                                   0.0005, band_mat, w_u=wv, w_v=0.0, nseg=1)
                if knots and r == nrows - 1:
                    uc = (ua + ub) / 2
                    h = dv * 0.50
                    for sgn in (-1, 1):
                        self.strip(S, uc - sgn * du * 0.17, uc + sgn * du * 0.17, vb - dv * 0.55 - lap * dv, vb - dv * 0.08 - lap * dv,
                                   ro + thick + 0.0014, 0.0006, band_mat, w_u=cord_w * 1.1, w_v=0.0, nseg=1)
                    self.rivet(S.p(uc, vb - dv * 0.31 - lap * dv) + S.n(uc, vb - dv * 0.31 - lap * dv) * (ro + thick + 0.0018),
                               S.n(uc, vb - dv * 0.31 - lap * dv), r=0.0034, mat=band_mat)
            # horizontal lacing band along the bottom edge of the row visible portion
            if band > 0:
                bh = band_h or 0.012
                vc = v0 + (r + 1) * dv - dv * band_pos
                self.hband(S, u0, u1, vc, bh, ro + thick + 0.0016, band_mat, ncols * 2)
            if gold_hem and r == nrows - 1:
                self.hband(S, u0, u1, v1 - 0.004 / max(1e-3, (S.p(0.5, 1) - S.p(0.5, 0.9)).length / 0.1) * 0.0, 0.007, ro + thick + 0.002, MAT_GOLD, ncols * 2)

    def hband(self, S, u0, u1, vc, height_m, off, mat, nseg):
        # height in metres -> param height from local scale
        e = 0.01
        scale = (S.p(0.5, min(vc + e, 1.0)) - S.p(0.5, max(vc - e, 0.0))).length / (min(vc + e, 1.0) - max(vc - e, 0.0))
        hv = height_m / max(scale, 1e-4)
        va, vb = max(vc - hv / 2, 0.0), min(vc + hv / 2, 1.0)
        for k in range(nseg):
            ua = u0 + (u1 - u0) * k / nseg
            ub = u0 + (u1 - u0) * (k + 1) / nseg
            top, bot = [], []
            for uk, vk in ((ua, va), (ub, va), (ub, vb), (ua, vb)):
                p, n = S.p(uk, vk), S.n(uk, vk)
                top.append(p + n * (off + 0.0011))
                bot.append(p + n * (off - 0.0006))
            add_slab(self.bm, top, bot, mat, self.rnd(), self.layer)

    def strip(self, S, ua, ub, va, vb, off, thick, mat, w_u=0.004, w_v=0.0, nseg=1):
        """Thin ribbon centred on (ua..ub, va..vb), widened by w_u metres sideways."""
        p0, p1 = S.p(ua, va), S.p(ub, vb)
        n0, n1 = S.n(ua, va), S.n(ub, vb)
        d = p1 - p0
        if d.length < 1e-6:
            return
        side = d.cross((n0 + n1)).normalized() * (w_u / 2)
        top = [p0 - side + n0 * (off + thick), p0 + side + n0 * (off + thick),
               p1 + side + n1 * (off + thick), p1 - side + n1 * (off + thick)]
        bot = [p0 - side + n0 * off, p0 + side + n0 * off, p1 + side + n1 * off, p1 - side + n1 * off]
        add_slab(self.bm, top, bot, mat, self.rnd(), self.layer)

    # -- single decorative bits ------------------------------------------------------
    def rivet(self, p, n, r=0.0042, mat=MAT_GOLD):
        """Low dome rivet (hemisphere)."""
        n = Vector(n).normalized()
        t = n.cross(Vector((0, 0, 1)))
        if t.length < 1e-3:
            t = n.cross(Vector((1, 0, 0)))
        t.normalize()
        b = n.cross(t)
        verts = []
        rings = [(1.0, 0.0), (0.82, 0.5), (0.45, 0.9)]
        seg = 8
        ring_v = []
        for rr, hh in rings:
            ring = []
            for k in range(seg):
                a = 2 * pi * k / seg
                ring.append(self.bm.verts.new(Vector(p) + (t * cos(a) + b * sin(a)) * r * rr + n * r * 0.55 * hh))
            ring_v.append(ring)
        apex = self.bm.verts.new(Vector(p) + n * r * 0.62)
        fs = []
        for i in range(2):
            for k in range(seg):
                k2 = (k + 1) % seg
                fs.append(self.bm.faces.new((ring_v[i][k], ring_v[i][k2], ring_v[i + 1][k2], ring_v[i + 1][k])))
        for k in range(seg):
            fs.append(self.bm.faces.new((ring_v[2][k], ring_v[2][(k + 1) % seg], apex)))
        bmesh.ops.recalc_face_normals(self.bm, faces=fs)
        for f in fs:
            if f.normal.dot(n) < 0 and False:
                f.normal_flip()
            f.material_index = mat

    def smooth_shell(self, S, nu, nv, u0=0, u1=1, v0=0, v1=1, mat=MAT_IRON, off=0.0, thick=0.003,
                     disp=None, close_u=False, record=True):
        """Smooth thick shell over the surface (masks, helmet skull, gold trims)."""
        if record:
            self.specs.append(dict(S=S, u0=u0, u1=u1, v0=v0, v1=v1, off=off + thick, nu=max(nu // 2, 3), nv=max(nv // 2, 2), disp=disp))
        grid_t, grid_b = [], []
        for i in range(nv + 1):
            rt, rb = [], []
            for j in range(nu + 1):
                u = u0 + (u1 - u0) * j / nu
                v = v0 + (v1 - v0) * i / nv
                p, n = S.p(u, v), S.n(u, v)
                dd = disp(u, v) if disp else 0.0
                rt.append(self.bm.verts.new(p + n * (off + dd + thick)))
                rb.append(self.bm.verts.new(p + n * (off + dd)))
            grid_t.append(rt)
            grid_b.append(rb)
        fs = []
        for i in range(nv):
            for j in range(nu):
                fs.append(self.bm.faces.new((grid_t[i][j], grid_t[i][j + 1], grid_t[i + 1][j + 1], grid_t[i + 1][j])))
                fs.append(self.bm.faces.new((grid_b[i][j], grid_b[i + 1][j], grid_b[i + 1][j + 1], grid_b[i][j + 1])))
        for j in range(nu):
            fs.append(self.bm.faces.new((grid_t[0][j], grid_b[0][j], grid_b[0][j + 1], grid_t[0][j + 1])))
            fs.append(self.bm.faces.new((grid_t[nv][j], grid_t[nv][j + 1], grid_b[nv][j + 1], grid_b[nv][j])))
        for i in range(nv):
            fs.append(self.bm.faces.new((grid_t[i][0], grid_t[i + 1][0], grid_b[i + 1][0], grid_b[i][0])))
            fs.append(self.bm.faces.new((grid_t[i][nu], grid_b[i][nu], grid_b[i + 1][nu], grid_t[i + 1][nu])))
        for f in fs:
            f.material_index = mat
            for lp in f.loops:
                lp[self.layer] = (0.5, 0.5, 0.5, 1)
        for f in fs:
            f.smooth = True
        bmesh.ops.recalc_face_normals(self.bm, faces=fs)

    def box(self, c, size, M=None, mat=MAT_GOLD):
        c = Vector(c)
        hx, hy, hz = [s / 2 for s in size]
        M = M or Matrix.Identity(3)
        pts = [Vector((x * hx, y * hy, z * hz)) for z in (1, -1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        pts = [c + M @ p for p in pts]
        add_slab(self.bm, pts[:4], pts[4:], mat, 0.5, self.layer)

    def to_object(self, name, mats, collection=None, bevel=True, smooth=False):
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        o = bpy.data.objects.new(name, me)
        (collection or bpy.context.collection).objects.link(o)
        for m in mats:
            me.materials.append(m)
        if smooth:
            for p in me.polygons:
                p.use_smooth = True
        if bevel:
            b = o.modifiers.new("bevel", "BEVEL")
            b.width = 0.0007
            b.segments = 2
            b.limit_method = "ANGLE"
            b.angle_limit = radians(35)
        return o


# ======================================================================== web shells (low poly, atlas UVs)
def surf_size(S, u0, u1, v0, v1):
    um, vm = (u0 + u1) / 2, (v0 + v1) / 2
    lu = sum((S.p(u0 + (u1 - u0) * i / 8, vm) - S.p(u0 + (u1 - u0) * (i + 1) / 8, vm)).length for i in range(8))
    lv = sum((S.p(um, v0 + (v1 - v0) * i / 8) - S.p(um, v0 + (v1 - v0) * (i + 1) / 8)).length for i in range(8))
    return max(lu, 0.01), max(lv, 0.01)


def pack_shells(specs, atlas=4096, pad=6, reserve=96):
    """Shelf-pack every shell spec into the atlas at a uniform texel density; returns density px/m."""
    sizes = [surf_size(s["S"], s["u0"], s["u1"], s["v0"], s["v1"]) for s in specs]
    d = 3600.0
    while d > 100:
        order = sorted(range(len(specs)), key=lambda i: -sizes[i][1])
        x = y = 0
        rowh = 0
        ok = True
        pos = {}
        for i in order:
            w, h = int(sizes[i][0] * d) + pad, int(sizes[i][1] * d) + pad
            if w > atlas - pad:
                ok = False
                break
            if x + w > atlas:
                x, y, rowh = 0, y + rowh, 0
            pos[i] = (x + pad // 2, y + pad // 2, w - pad, h - pad)
            x += w
            rowh = max(rowh, h)
            if y + rowh > atlas - reserve:
                ok = False
                break
        if ok:
            for i, p in pos.items():
                specs[i]["rect"] = p
            return d
        d *= 0.96
    raise RuntimeError("atlas pack failed")


def build_web_lod(name, specs, factor, atlas=4096):
    bm = bmesh.new()
    dl = bm.verts.layers.deform.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    groups = {}
    for sp in specs:
        S = sp["S"]
        nu = max(2, int(round(sp["nu"] * factor)))
        nv = max(2, int(round(sp["nv"] * factor)))
        gid = groups.setdefault(sp["bone"], len(groups))
        x0, y0, w, h = sp["rect"]
        grid = []
        for i in range(nv + 1):
            row = []
            for j in range(nu + 1):
                u = sp["u0"] + (sp["u1"] - sp["u0"]) * j / nu
                v = sp["v0"] + (sp["v1"] - sp["v0"]) * i / nv
                dd = sp["disp"](u, v) if sp["disp"] else 0.0
                vert = bm.verts.new(S.p(u, v) + S.n(u, v) * (sp["off"] + dd))
                vert[dl][gid] = 1.0
                row.append(vert)
            grid.append(row)
        for i in range(nv):
            for j in range(nu):
                f = bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
                f.smooth = True
                for lp, (jj, ii) in zip(f.loops, ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))):
                    lp[uvl].uv = ((x0 + w * jj / nu) / atlas, 1.0 - (y0 + h * ii / nv) / atlas)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    for b, gid in groups.items():
        o.vertex_groups.new(name=b)
    # vertex group indices were assigned in creation order; rebuild them by name
    return o, groups

"""Samurai design blockout (step S1): primitive massing + colour scheme, 3 renders.

Usage:
  blender -b --factory-startup --python-exit-code 1 -P samurai_blockout.py -- <outdir>

Renders (1600x900): front.png, side.png, silhouette.png.  Not the final model:
flat materials, plate rows as stripes, only to judge the silhouette and palette.
Original design: ō-yoroi-inspired, crescent-and-blade maedate (see docs/reference/samurai-design.md).
Figure faces -Y; his left (sword side) is +X.
"""
import bpy, bmesh, math, sys
from math import radians, pi, sin, cos, atan2, sqrt
from mathutils import Vector, Matrix

out = (sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "//") .rstrip("/\\")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------- materials
def mat(name, col, rough=0.5, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    h = col.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x ** 2.2 for x in c] + [1]
    b.inputs["Base Color"].default_value = c
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = c
        b.inputs["Emission Strength"].default_value = emit
    return m

IRON = mat("iron_lacquer", "#15171c", 0.35, 0.3)
IRON2 = mat("iron_worn", "#2a2c33", 0.5, 0.4)
RED = mat("red_silk", "#C8102E", 0.6)
GOLD = mat("aged_gold", "#C9A45C", 0.35, 0.9)
CLOTH = mat("offwhite_cloth", "#D9D2C0", 0.9)
INDIGO = mat("dark_cloth", "#1b1d26", 0.9)
SCARF_R = mat("scarf_red", "#B00E28", 0.7)
SCARF_K = mat("scarf_black", "#0b0c10", 0.7)
BLACK = mat("silhouette", "#000000", 1.0)

fig = []  # every figure object (for silhouette recolour)

def reg(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)
    fig.append(o)
    return o

# ---------------------------------------------------------------- primitives
def box(loc, size, m, M=Matrix.Identity(4)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.matrix_world = M @ Matrix.Translation(loc) @ Matrix.Diagonal((*size, 1))
    return reg(o, m)

def cyl(loc, rx, ry, h, m, M=Matrix.Identity(4), verts=20, taper=1.0):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=1, radius2=taper, depth=1)
    o = bpy.context.object
    o.matrix_world = M @ Matrix.Translation(loc) @ Matrix.Diagonal((rx, ry, h, 1))
    return reg(o, m)

def seg(a, b, r1, r2, m, verts=14):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=d.length)
    o = bpy.context.object
    q = d.to_track_quat("Z", "Y")
    o.matrix_world = Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4()
    return reg(o, m)

def sph(loc, s, m, verts=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=verts, ring_count=16, radius=1)
    o = bpy.context.object
    o.matrix_world = Matrix.Translation(loc) @ Matrix.Diagonal((*s, 1))
    bpy.ops.object.shade_smooth()
    return reg(o, m)

def mesh_obj(name, verts, faces, m, solid=0.0):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if solid:
        s = o.modifiers.new("s", "SOLIDIFY")
        s.thickness = solid
    return reg(o, m)

# ---------------------------------------------------------------- legs
def leg(sx):
    hip = (sx * 0.12, 0.0, 0.93)
    knee = (sx * 0.14, -0.03, 0.50)
    ank = (sx * 0.15, 0.03, 0.10)
    seg(hip, knee, 0.105, 0.085, INDIGO)             # hakama thigh (cloth)
    seg(knee, ank, 0.095, 0.115, INDIGO)             # hakama wide lower leg
    # haidate: iron thigh guard with red lace rows
    for i in range(4):
        t0 = 0.05 + i * 0.2
        p = Vector(hip).lerp(Vector(knee), t0 + 0.05)
        cyl(p + Vector((0, -0.005, 0)), 0.125, 0.125, 0.085, IRON if i % 2 == 0 else RED, taper=0.95)
    # suneate: shin guard, gold top edge
    seg((sx * 0.145, -0.04, 0.46), (sx * 0.15, -0.015, 0.16), 0.075, 0.06, IRON)
    cyl((sx * 0.145, -0.035, 0.455), 0.082, 0.082, 0.03, GOLD)
    seg((sx * 0.145, -0.045, 0.40), (sx * 0.15, -0.03, 0.22), 0.012, 0.012, RED)
    # waraji + tabi
    box((sx * 0.155, -0.08, 0.035), (0.1, 0.27, 0.07), CLOTH)
    box((sx * 0.155, -0.08, 0.008), (0.11, 0.29, 0.016), INDIGO)

leg(-1); leg(1)

# ---------------------------------------------------------------- do (cuirass)
# stack of elliptical slabs, iron / red-lace alternating
z = 0.98
rows = 11
for i in range(rows):
    t = i / (rows - 1)
    rx = 0.205 + 0.085 * sin(t * pi) ** 0.8 * 0.9 + 0.02 * t   # waist -> chest
    ry = 0.135 + 0.03 * sin(t * pi)
    zz = z + t * 0.47
    cyl((0, 0, zz), rx, ry, 0.04, IRON if i % 3 else IRON2, verts=28)
    cyl((0, 0, zz + 0.026), rx + 0.004, ry + 0.004, 0.012, RED, verts=28)
# chest plate (munaita) + gold edge + sternum cord
box((0, -0.14, 1.36), (0.34, 0.03, 0.14), IRON2)
box((0, -0.157, 1.435), (0.34, 0.012, 0.016), GOLD)
# obi (off-white sash) with tails
cyl((0, 0, 0.995), 0.235, 0.17, 0.06, CLOTH, verts=28)
box((0, 0, 0), (0.05, 0.012, 0.22), CLOTH, Matrix.Translation((0.12, -0.18, 0.9)) @ Matrix.Rotation(radians(6), 4, "Y"))
box((0, 0, 0), (0.05, 0.012, 0.2), CLOTH, Matrix.Translation((-0.02, -0.18, 0.9)) @ Matrix.Rotation(radians(-5), 4, "Y"))
# nodowa / collar
cyl((0, 0, 1.52), 0.115, 0.115, 0.07, IRON2)
cyl((0, 0, 1.555), 0.125, 0.125, 0.02, GOLD)

# ---------------------------------------------------------------- kusazuri (skirt panels)
for k in range(8):
    ang = k * (2 * pi / 8)
    R = Matrix.Rotation(ang, 4, "Z")
    rad = 0.27 if k % 4 in (0, 2) else 0.24
    for r in range(5):
        flare = radians(8 + r * 4)
        M = R @ Matrix.Translation((0, -(rad + r * 0.035), 0.93 - r * 0.075)) @ Matrix.Rotation(-flare, 4, "X")
        w = 0.205 if k % 2 == 0 else 0.19
        box((0, 0, 0), (w, 0.022, 0.07), IRON if r % 2 else IRON2, M)
        box((0, -0.004, -0.04), (w, 0.024, 0.014), RED, M)
        if r == 4:
            box((0, -0.004, -0.05), (w * 0.9, 0.025, 0.012), GOLD, M)

# ---------------------------------------------------------------- shoulders: o-sode + arms
def osode(sx):
    base = Matrix.Translation((sx * 0.36, 0.0, 1.47)) @ Matrix.Rotation(sx * radians(-18), 4, "Y")
    for r in range(6):
        M = base @ Matrix.Translation((0, 0, -r * 0.07)) @ Matrix.Rotation(radians(-r * 3), 4, "X")
        wd = 0.3 + r * 0.012
        box((0, 0, 0), (wd, 0.055, 0.062), IRON if r % 2 else IRON2, M)
        box((0, -0.004, -0.036), (wd, 0.058, 0.014), RED, M)
        if r in (0, 5):
            box((0, -0.004, 0.034 if r == 0 else -0.044), (wd, 0.06, 0.014), GOLD, M)
    cyl((0, -0.036, -0.2), 0.03, 0.03, 0.012, GOLD, base @ Matrix.Rotation(pi / 2, 4, "X"))

osode(-1); osode(1)

def arm(sh, el, ha, sx):
    seg(sh, el, 0.065, 0.055, INDIGO)
    seg(el, ha, 0.055, 0.045, INDIGO)
    # kote armour sleeves (iron, gold hems, red cord)
    seg(Vector(sh).lerp(Vector(el), 0.3), Vector(el).lerp(Vector(ha), 0.15), 0.068, 0.058, IRON)
    seg(Vector(el).lerp(Vector(ha), 0.2), Vector(el).lerp(Vector(ha), 0.78), 0.06, 0.05, IRON2)
    sph(el, (0.065, 0.065, 0.065), GOLD)
    sph(ha, (0.05, 0.055, 0.05), IRON)       # gauntlet

# right (-X) hand on hilt; left (+X) hand on scabbard
arm((-0.27, 0, 1.43), (-0.33, -0.2, 1.2), (0.09, -0.30, 1.07), -1)
arm((0.27, 0, 1.43), (0.37, -0.05, 1.19), (0.24, -0.08, 1.03), 1)

# ---------------------------------------------------------------- head, mask, helmet
HEAD = Vector((0, -0.01, 1.66))
sph(HEAD, (0.095, 0.11, 0.12), INDIGO)                         # head (hidden)
# menpo: lower-face guard, iron with ridge + gold nose line
sph(HEAD + Vector((0, -0.045, -0.06)), (0.105, 0.085, 0.09), IRON2)
box((0, -0.13, 1.625), (0.03, 0.04, 0.09), IRON)
box((0, -0.15, 1.65), (0.012, 0.01, 0.06), GOLD)
box((0, -0.1, 1.575), (0.15, 0.04, 0.012), RED)
# helmet bowl
sph(HEAD + Vector((0, 0.01, 0.075)), (0.135, 0.15, 0.115), IRON)
for a in range(0, 360, 30):                                    # radial ridges (suji)
    M = Matrix.Translation(HEAD + Vector((0, 0.01, 0.075))) @ Matrix.Rotation(radians(a), 4, "Z")
    box((0, -0.125, 0.045), (0.012, 0.03, 0.11), GOLD, M @ Matrix.Rotation(radians(-18), 4, "X"))
# brim (mabizashi)
box((0, 0, 0), (0.3, 0.1, 0.02), IRON2, Matrix.Translation((0, -0.14, 1.725)) @ Matrix.Rotation(radians(12), 4, "X"))
box((0, 0, 0), (0.3, 0.015, 0.018), GOLD, Matrix.Translation((0, -0.19, 1.735)) @ Matrix.Rotation(radians(12), 4, "X"))
# shikoro: flared neck guard of laced rows (open at the front so the mask shows)
for r in range(4):
    for ang in range(70, 291, 24):
        rad = 0.15 + r * 0.04
        Mz = Matrix.Translation((0, 0.05, 1.66 - r * 0.06)) @ Matrix.Rotation(radians(ang), 4, "Z")
        M = Mz @ Matrix.Translation((0, -rad, 0)) @ Matrix.Rotation(-radians(28 + r * 6), 4, "X")
        box((0, 0, 0), (0.115 + r * 0.02, 0.02, 0.062), IRON if r % 2 else IRON2, M)
        box((0, -0.004, -0.036), (0.115 + r * 0.02, 0.022, 0.012), RED, M)
# fukigaeshi: turned-back side wings
for sx in (-1, 1):
    M = Matrix.Translation((sx * 0.185, -0.12, 1.69)) @ Matrix.Rotation(sx * radians(-35), 4, "Z") \
        @ Matrix.Rotation(radians(-14), 4, "X")
    box((0, 0, 0), (0.1, 0.03, 0.12), IRON, M)
    box((0, -0.018, 0), (0.07, 0.01, 0.09), RED, M)
    box((0, -0.025, 0.055), (0.1, 0.01, 0.012), GOLD, M)

# ---------------------------------------------------------------- original crest (maedate)
# a crescent moon cradling a vertical blade; seal-like, in gold, facing forward
R_, r_, d_ = 0.20, 0.165, 0.065
zi = (R_ ** 2 - r_ ** 2 + d_ ** 2) / (2 * d_)
xi = sqrt(R_ ** 2 - zi ** 2)
al = atan2(zi, xi)
be = atan2(zi - d_, xi)
N = 24
outer = [al + (-pi - al - al) * i / N for i in range(N + 1)]          # right tip -> bottom -> left tip
outer = [(R_ * cos(a), R_ * sin(a)) for a in outer]
inner = [(2 * pi + be) + ((pi - be) - (2 * pi + be)) * i / N for i in range(N + 1)]  # right tip ->bottom ->left tip
inner = [(r_ * cos(a), d_ + r_ * sin(a)) for a in inner]
C = Vector((0, -0.17, 1.80 + 0.2))
vs = [(C.x + x, C.y, C.z + z) for x, z in outer] + [(C.x + x, C.y, C.z + z) for x, z in inner]
fs = [(i, i + 1, N + 1 + i + 1, N + 1 + i) for i in range(N)]
cres = mesh_obj("crest_crescent", vs, fs, GOLD, solid=0.025)
# mount stem to the helmet front + blade rising through the crescent
box((0, 0, 0), (0.03, 0.03, 0.14), GOLD, Matrix.Translation((0, -0.16, 1.82)) @ Matrix.Rotation(radians(-12), 4, "X"))
bl = [(0, -0.17, 1.93), (0.026, -0.17, 2.0), (0, -0.17, 2.3), (-0.026, -0.17, 2.0)]
mesh_obj("crest_blade", bl, [(0, 1, 2, 3)], GOLD, solid=0.014)

# ---------------------------------------------------------------- katana (left hip, edge up)
hilt_end = Vector((0.10, -0.36, 1.09))
tsuba = Vector((0.17, -0.18, 1.065))
tip = Vector((0.43, 0.70, 0.84))
d = (tip - hilt_end).normalized()
seg(hilt_end, tsuba, 0.021, 0.019, RED)                         # tsuka, red silk wrap
sph(hilt_end, (0.025, 0.025, 0.025), GOLD)                      # kashira
box((0, 0, 0), (0.085, 0.085, 0.008), GOLD,
    Matrix.Translation(tsuba) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4())  # tsuba
seg(tsuba, tip, 0.024, 0.021, IRON)                             # saya, black lacquer
seg(tsuba + d * 0.05, tsuba + d * 0.1, 0.027, 0.027, GOLD)      # koiguchi
sph(tip, (0.022, 0.022, 0.022), GOLD)                           # kojiri
seg(tsuba + d * 0.3 + Vector((0, 0, 0.03)), (0.05, 0.1, 0.78), 0.007, 0.007, RED)  # sageo cord (hangs)

# ---------------------------------------------------------------- scarf (wind)
def ribbon(name, start, length, width0, phase, lift, m, n=60, wind=Vector((0.35, 1.0, 0.18))):
    wind = wind.normalized()
    pts, ws = [], []
    for i in range(n + 1):
        t = i / n
        p = Vector(start) + wind * (length * t)
        p.z += lift * t + 0.09 * sin(t * 9 + phase) * t + 0.12 * t * t
        p.x += 0.08 * sin(t * 7 + phase * 1.3) * t
        pts.append(p)
        ws.append(width0 * (1 - 0.35 * t) * (1 + 0.15 * sin(t * 11 + phase)))
    vs, fs = [], []
    for i, p in enumerate(pts):
        tdir = (pts[min(i + 1, n)] - pts[max(i - 1, 0)]).normalized()
        side = tdir.cross(Vector((0, 0, 1))).normalized()
        flutter = Vector((0, 0, 1)) * sin(i * 0.5 + phase) * 0.35
        v = (side * 0.0 + Vector((0, 0, 1)) * cos(i * 0.25 + phase) * 0.8 + flutter).normalized()
        v = (v - tdir * v.dot(tdir)).normalized()
        vs += [tuple(p + v * ws[i] / 2), tuple(p - v * ws[i] / 2)]
    for i in range(n):
        fs.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    o = mesh_obj(name, vs, fs, m, solid=0.006)
    # black tail: last 30% of faces
    o.data.materials.append(SCARF_K)
    for i, pgn in enumerate(o.data.polygons):
        pgn.material_index = 1 if i > n * 0.7 else 0
    return o

neck = Vector((0, 0.06, 1.5))
ribbon("scarf_a", neck + Vector((0, 0.02, 0.0)), 2.1, 0.17, 0.0, 0.08, SCARF_R, wind=Vector((0.8, 1.0, 0.2)))
ribbon("scarf_b", neck + Vector((-0.04, 0.03, -0.04)), 1.5, 0.12, 1.7, -0.1, SCARF_R, wind=Vector((0.55, 1.0, 0.1)))
# scarf wrap around neck
cyl((0, 0, 1.49), 0.14, 0.14, 0.05, SCARF_R)
cyl((0, 0, 1.46), 0.15, 0.15, 0.03, SCARF_K)

# ---------------------------------------------------------------- scene, lights, render
scene.render.resolution_x, scene.render.resolution_y = 1600, 900
scene.render.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"
scene.render.film_transparent = False

def world(col, strength=1.0):
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*col, 1)
    bg.inputs["Strength"].default_value = strength
    scene.world = w

def light(kind, loc, rot, energy, col=(1, 1, 1), size=None):
    ld = bpy.data.lights.new(kind, kind)
    ld.energy = energy
    ld.color = col
    if size:
        ld.size = size
    o = bpy.data.objects.new(kind, ld)
    o.location, o.rotation_euler = loc, rot
    bpy.context.collection.objects.link(o)
    return o

def camera(loc, target, lens=85):
    cd = bpy.data.cameras.new("cam")
    cd.lens = lens
    o = bpy.data.objects.new("cam", cd)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = o
    return o

def render(name):
    scene.render.filepath = f"{out}/{name}.png"
    bpy.ops.render.render(write_still=True)

# neutral grey set
world((0.30, 0.30, 0.31), 1.0)
bpy.ops.mesh.primitive_plane_add(size=40)
floor = bpy.context.object
floor.data.materials.append(mat("floor", "#555559", 0.9))
lights = [light("SUN", (0, 0, 5), (radians(50), 0, radians(-30)), 3.0),
          light("AREA", (-4, -5, 3), (radians(75), 0, radians(-35)), 400, size=4),
          light("AREA", (4, 6, 3), (radians(105), 0, radians(150)), 600, (1, 0.7, 0.7), 4)]
cam = camera((0, -11.5, 1.1), (0, 0, 1.15))
render("front")
cam.location = (11.5, 0, 1.1)
cam.rotation_euler = (Vector((0, 0, 1.15)) - cam.location).to_track_quat("-Z", "Y").to_euler()
render("side")

# silhouette against a red moon
for o in lights:
    bpy.data.objects.remove(o)
floor.hide_render = True
world((0.012, 0.008, 0.012), 1.0)
for o in fig:
    o.data.materials.clear()
    o.data.materials.append(BLACK)
bpy.ops.mesh.primitive_circle_add(vertices=96, fill_type="NGON", radius=9.0,
                                  location=(0.0, 40, 4.4), rotation=(pi / 2, 0, 0))
moon = bpy.context.object
mm = bpy.data.materials.new("moon")
mm.use_nodes = True
nt = mm.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
em = nt.nodes.new("ShaderNodeEmission")
em.inputs["Strength"].default_value = 3.0
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (0.20, 0.0, 0.01, 1)
ramp.color_ramp.elements[1].color = (0.62, 0.03, 0.04, 1)
tc = nt.nodes.new("ShaderNodeTexCoord")
nz = nt.nodes.new("ShaderNodeTexNoise")
nz.inputs["Scale"].default_value = 3.5
nz.inputs["Detail"].default_value = 6
grad = nt.nodes.new("ShaderNodeTexGradient")
nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
nt.links.new(nz.outputs["Fac"], ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
outn = nt.nodes.new("ShaderNodeOutputMaterial")
nt.links.new(em.outputs["Emission"], outn.inputs["Surface"])
moon.data.materials.append(mm)
# low horizon floor to ground him
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
g = bpy.context.object
g.data.materials.append(mat('ground', '#1a0a0e', 0.25, 0.0))
cam.location = (0, -9.6, 0.55)
cam.data.lens = 50
cam.rotation_euler = (Vector((0, 0, 1.2)) - cam.location).to_track_quat("-Z", "Y").to_euler()
render("silhouette")
print("done", out)

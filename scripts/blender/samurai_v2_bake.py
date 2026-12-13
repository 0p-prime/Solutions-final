"""Samurai v2 web bake (S7/S10): bake the hero armour + cloth to atlas textures and build low-poly LODs.

  blender -b -P samurai_v2_bake.py        (needs the hero blend built by samurai_v2_hero.py + samurai_v2_extras.py)
Writes assets-src/samurai_v2_tex/*.png and assets-src/samurai_v2_web.blend.
"""
import bpy, bmesh, math, os, sys, json
import numpy as np
from math import radians
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
BLEND = os.path.join(ROOT, "assets-src", "samurai_v2_hero.blend")
OUTB = os.path.join(ROOT, "assets-src", "samurai_v2_web.blend")
TEX = os.path.join(ROOT, "assets-src", "samurai_v2_tex")
os.makedirs(TEX, exist_ok=True)
BAKE_SAMPLES = int(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else 24

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
rig = bpy.data.objects["Armature"]
scene.render.engine = "CYCLES"
cy = scene.cycles
cy.samples = BAKE_SAMPLES
cy.use_denoising = False
prefs = bpy.context.preferences.addons["cycles"].preferences
for dt in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = dt
        prefs.get_devices()
        if any(d.type == dt for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == dt
            cy.device = "GPU"
            print("DEVICE", dt)
            break
    except Exception as e:
        print("dev", e)

bpy.data.collections["WEB"].hide_render = False
for o in bpy.data.objects:
    o.hide_viewport = False
parts = bpy.context.scene["armour_parts"]
hero_arm = [bpy.data.objects[n] for n in parts if n not in ("Maedate_crest",) and not n.startswith("Waraji")]
A = 4096
C = 2048


def new_img(name, size, nc=False, fill=(0, 0, 0, 1)):
    im = bpy.data.images.new(name, size, size, alpha=False)
    im.generated_color = fill
    if nc:
        im.colorspace_settings.name = "Non-Color"
    return im


def setup_target(active, image):
    mat = active.data.materials[0]
    nt = mat.node_tree
    n = nt.nodes.get("BAKE")
    if n is None:
        n = nt.nodes.new("ShaderNodeTexImage")
        n.name = "BAKE"
    n.image = image
    for x in nt.nodes:
        x.select = False
    n.select = True
    nt.nodes.active = n


def do_bake(kind, image, heroes, active, ext=0.01, ray=0.02, **kw):
    setup_target(active, image)
    bpy.ops.object.select_all(action="DESELECT")
    for h in heroes:
        h.select_set(True)
    active.select_set(True)
    bpy.context.view_layer.objects.active = active
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=ext, max_ray_distance=ray, margin=10,
                        margin_type="EXTEND", use_clear=False, **kw)
    print("BAKED", kind, image.name)


def px(img):
    a = np.empty(len(img.pixels), dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)


def put(img, arr):
    img.pixels.foreach_set(arr.reshape(-1))
    img.update()


def save_png(arr, name, size=None, srgb=False):
    im = bpy.data.images.new(name + "_out", arr.shape[1], arr.shape[0], alpha=False)
    im.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
    im.pixels.foreach_set(arr.reshape(-1))
    if size and size != arr.shape[0]:
        im.scale(size, size)
    im.filepath_raw = os.path.join(TEX, name + ".png")
    im.file_format = "PNG"
    im.save()
    return im


def mk_target_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m


# ================================================================ armour atlas
arm_low = bpy.data.objects["Web_armour_LOD0"]
arm_low.data.materials.clear()
arm_low.data.materials.append(mk_target_mat("bake_armour"))

# metallic variant materials (emission of the Principled 'Metallic' input) for the metal mask bake
def metal_variant(m):
    v = m.copy()
    v.name = m.name + "_metal"
    nt = v.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    em = nt.nodes.new("ShaderNodeEmission")
    inp = bsdf.inputs["Metallic"]
    if inp.links:
        sock = inp.links[0].from_socket
        c = nt.nodes.new("ShaderNodeCombineColor")
        for k in ("Red", "Green", "Blue"):
            nt.links.new(sock, c.inputs[k])
        nt.links.new(c.outputs[0], em.inputs["Color"])
    else:
        mv = inp.default_value
        em.inputs["Color"].default_value = (mv, mv, mv, 1)
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return v

base_mats = list(hero_arm[0].data.materials)
variants = [metal_variant(m) for m in base_mats]

img_base = new_img("arm_base", A)
img_norm = new_img("arm_norm", A, True, (0.5, 0.5, 1.0, 1))
img_rough = new_img("arm_rough", A, True)
img_ao = new_img("arm_ao", A, True, (1, 1, 1, 1))
img_metal = new_img("arm_metal", A, True)

do_bake("DIFFUSE", img_base, hero_arm, arm_low, pass_filter={"COLOR"})
do_bake("NORMAL", img_norm, hero_arm, arm_low, normal_space="TANGENT")
do_bake("ROUGHNESS", img_rough, hero_arm, arm_low)
cy.samples = max(16, BAKE_SAMPLES)
do_bake("AO", img_ao, hero_arm, arm_low)
for o in hero_arm:
    for i, vm in enumerate(variants):
        o.data.materials[i] = vm
do_bake("EMIT", img_metal, hero_arm, arm_low)
for o in hero_arm:
    for i, m in enumerate(base_mats):
        o.data.materials[i] = m

# --- compose atlas arrays, paint flat tiles in the reserved strip
base = px(img_base)
nrm = px(img_norm)
rough = px(img_rough)[..., 0]
ao = px(img_ao)[..., 0]
metal = px(img_metal)[..., 0]
orm = np.stack([ao, rough, metal, np.ones_like(ao)], axis=-1)
# flat tiles (32 px) at y 0..95 : gold, iron, silk, lacquer
def lin2srgb(c):
    c = np.array(c)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)

def hexl(h):
    h = h.lstrip("#")
    return [(int(h[i:i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4)]

TILES = {"gold": ("#dcb66a", 0.42, 0.55), "iron": ("#2a2b31", 0.5, 0.55), "silk": ("#a80d28", 0.55, 0.0), "lacq": ("#0e0f12", 0.25, 0.0),
         "cloth": ("#d0c9b5", 0.9, 0.0)}
TILE_UV = {}
for k, (name, (hexc, r, m)) in enumerate(TILES.items()):
    x0 = 4 + k * 36
    rgb = hexl(hexc)
    base[8:72, x0:x0 + 32, :3] = rgb
    nrm[8:72, x0:x0 + 32] = (0.5, 0.5, 1.0, 1.0)
    orm[8:72, x0:x0 + 32] = (1.0, r, m, 1.0)
    TILE_UV[name] = ((x0 + 16) / A, 40 / A)
# base was baked in linear (Cycles diffuse color, stored in a sRGB image?) -> image is sRGB, pixels() returns linear already.
save_png(base, "armour_base", None, srgb=True)
save_png(nrm, "armour_normal", None, srgb=False)
save_png(orm, "armour_orm", 2048, srgb=False)
json.dump(TILE_UV, open(os.path.join(TEX, "tiles.json"), "w"))

# ================================================================ cloth atlas
def copy_obj(src, name):
    o = src.copy()
    o.data = src.data.copy()
    o.name = name
    bpy.data.collections["WEB"].objects.link(o)
    for m in list(o.modifiers):
        o.modifiers.remove(m)
    return o

def decimate(o, ratio):
    d = o.modifiers.new("dec", "DECIMATE")
    d.ratio = ratio
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    old = o.data
    o.data = me
    o.modifiers.remove(d)
    bpy.data.meshes.remove(old)

def add_arm(o):
    m = o.modifiers.new("Armature", "ARMATURE")
    m.object = rig
    o.parent = rig
    o.matrix_parent_inverse = rig.matrix_world.inverted()

cloth_src = [bpy.data.objects[n] for n in ("Body", "Hakama", "KimonoSleeve_L", "KimonoSleeve_R", "KimonoCollar", "KimonoSkirt", "ScarfA", "ScarfB")]
pieces = []
for src, ratio in zip(cloth_src, (0.20, 0.55, 0.5, 0.5, 0.7, 0.45, 1.0, 1.0)):
    o = copy_obj(src, "WebC_" + src.name)
    if ratio < 1.0:
        decimate(o, ratio)
    pieces.append(o)
bpy.ops.object.select_all(action="DESELECT")
for o in pieces:
    o.select_set(True)
bpy.context.view_layer.objects.active = pieces[0]
bpy.ops.object.join()
cloth0 = bpy.context.object
cloth0.name = "Web_cloth_LOD0"
cloth0.data.materials.clear()
# the 'grad' scarf attribute is not needed on the low mesh
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=radians(60), island_margin=0.004, area_weight=0.6)
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(margin=0.004, rotate=True)
bpy.ops.object.mode_set(mode="OBJECT")
cloth0.data.materials.append(mk_target_mat("bake_cloth"))
add_arm(cloth0)

cimg_base = new_img("cl_base", C)
cimg_norm = new_img("cl_norm", C, True, (0.5, 0.5, 1, 1))
cimg_rough = new_img("cl_rough", C, True)
hero_cloth = cloth_src
for h in hero_cloth:
    h.hide_render = False
do_bake("DIFFUSE", cimg_base, hero_cloth, cloth0, ext=0.02, ray=0.05, pass_filter={"COLOR"})
do_bake("NORMAL", cimg_norm, hero_cloth, cloth0, ext=0.02, ray=0.05, normal_space="TANGENT")
do_bake("ROUGHNESS", cimg_rough, hero_cloth, cloth0, ext=0.02, ray=0.05)
cb = px(cimg_base)
cn = px(cimg_norm)
cr = px(cimg_rough)[..., 0]
corm = np.stack([np.ones_like(cr), cr, np.zeros_like(cr), np.ones_like(cr)], axis=-1)
save_png(cb, "cloth_base", None, srgb=True)
save_png(cn, "cloth_normal", None, srgb=False)
save_png(corm, "cloth_orm", 1024, srgb=False)

# cloth LOD1/2 (decimated copies, UVs carried over)
for k, ratio in ((1, 0.40), (2, 0.16)):
    o = copy_obj(cloth0, "Web_cloth_LOD%d" % k)
    o.data.materials.clear()
    decimate(o, ratio)
    add_arm(o)
    print("CLOTH LOD", k, len(o.data.polygons))

# ================================================================ crest + waraji (real geometry, flat tiles)
def flat_uv(o, tilemap):
    me = o.data
    if "UVMap" not in me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv = me.uv_layers["UVMap"].data
    for p in me.polygons:
        mi = p.material_index
        key = tilemap.get(mi, "iron")
        for li in p.loop_indices:
            uv[li].uv = TILE_UV[key]

def apply_mods_copy(src, name):
    o = src.copy()
    o.data = src.data.copy()
    o.name = name
    bpy.data.collections["WEB"].objects.link(o)
    for m in list(o.modifiers):
        if m.type == "ARMATURE":
            o.modifiers.remove(m)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    old = o.data
    o.data = me
    for m in list(o.modifiers):
        o.modifiers.remove(m)
    return o

crest_src = bpy.data.objects["Maedate_crest"]
# crest: drop the bevel modifier (too heavy for web) -> plain slabs
cr = crest_src.copy()
cr.data = crest_src.data.copy()
for m in list(cr.modifiers):
    cr.modifiers.remove(m)
cr.name = "WebCrest_src"
bpy.data.collections["WEB"].objects.link(cr)
cr_tm = {2: "gold", 1: "silk"}
for k, ratio in ((0, 1.0), (1, 0.7), (2, 0.45)):
    o = cr.copy()
    o.data = cr.data.copy()
    o.name = "Web_crest_LOD%d" % k
    bpy.data.collections["WEB"].objects.link(o)
    if ratio < 1:
        decimate(o, ratio)
    o.data.materials.clear()
    flat_uv(o, {2: "gold", 1: "silk", 0: "lacq", 3: "iron"})
    vg = o.vertex_groups.new(name="head") if "head" not in o.vertex_groups else o.vertex_groups["head"]
    vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    add_arm(o)
    print("CREST LOD", k, sum(len(p.vertices) - 2 for p in o.data.polygons))
bpy.data.objects.remove(cr)

wara = []
for s in ("L", "R"):
    src = bpy.data.objects["Waraji_" + s]
    o = apply_mods_copy(src, "WebW_" + s)
    o.data.materials.clear()
    flat_uv(o, {3: "iron", 1: "silk"})
    wara.append(o)
bpy.ops.object.select_all(action="DESELECT")
for o in wara:
    o.select_set(True)
bpy.context.view_layer.objects.active = wara[0]
bpy.ops.object.join()
w0 = bpy.context.object
w0.name = "Web_waraji"
# waraji weights: keep vertex groups foot_l / foot_r
for src_o in (bpy.data.objects["Waraji_L"], bpy.data.objects["Waraji_R"]):
    pass
# re-add the armature link
add_arm(w0)

# hide hero objects for the check renders / keep them (they are not exported)
bpy.ops.wm.save_as_mainfile(filepath=OUTB)
print("SAVED", OUTB)

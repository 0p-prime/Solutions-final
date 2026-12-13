"""Samurai v2 renders (Cycles GPU).

  blender -b -P samurai_v2_render.py -- <outdir> <shot,shot,...> [pose] [samples]
shots: hero, front, side, helmet, mask, shoulder, silhouette, back, test
"""
import bpy, os, sys, math
from math import radians, pi
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
args = sys.argv[sys.argv.index("--") + 1:]
OUTDIR = args[0]
SHOTS = args[1].split(",")
POSE = args[2] if len(args) > 2 else "rest"
SAMPLES = int(args[3]) if len(args) > 3 else 64
BLEND = args[4] if len(args) > 4 else os.path.join(ROOT, "assets-src", "samurai_v2_hero.blend")

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
rig = bpy.data.objects["Armature"]

if POSE != "rest":
    import samurai_v2_poses as PS
    PS.apply_pose(rig, POSE)
    bpy.context.view_layer.update()

# ---------------------------------------------------------------- GPU + quality
scene.render.engine = "CYCLES"
cy = scene.cycles
cy.samples = SAMPLES
cy.use_denoising = True
cy.denoiser = "OPENIMAGEDENOISE"
cy.max_bounces = 6
cy.film_exposure = 1.0
try:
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
            print("dev fail", dt, e)
except Exception as e:
    print("GPU setup failed", e)
scene.render.resolution_x, scene.render.resolution_y = 1600, 900
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.image_settings.file_format = "PNG"


def emissive(name, col, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = col
    em.inputs["Strength"].default_value = strength
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def set_world(col, strength):
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = tuple(col) + (1.0,)
    bg.inputs["Strength"].default_value = strength
    scene.world = w


def light(kind, loc, target, energy, col=(1, 1, 1), size=1.0, spot=None):
    ld = bpy.data.lights.new(kind, kind)
    ld.energy = energy
    ld.color = col
    if kind == "AREA":
        ld.size = size
    o = bpy.data.objects.new(kind, ld)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)
    return o


def ground(col="#0c0b0e", rough=0.35):
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    g = bpy.context.object
    m = bpy.data.materials.new("ground")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    h = col.lstrip("#")
    b.inputs["Base Color"].default_value = tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)
    b.inputs["Roughness"].default_value = rough
    nz = m.node_tree.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 3
    nz.inputs["Detail"].default_value = 8
    rr = m.node_tree.nodes.new("ShaderNodeMapRange")
    rr.inputs[3].default_value = 0.25
    rr.inputs[4].default_value = 0.6
    m.node_tree.links.new(nz.outputs["Fac"], rr.inputs[0])
    m.node_tree.links.new(rr.outputs[0], b.inputs["Roughness"])
    g.data.materials.append(m)
    return g


def moon(loc, radius, strength=14.0):
    bpy.ops.mesh.primitive_circle_add(vertices=128, fill_type="NGON", radius=radius, location=loc,
                                      rotation=(pi / 2, 0, 0))
    o = bpy.context.object
    m = bpy.data.materials.new("moon")
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = strength
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.30, 0.012, 0.015, 1)
    ramp.color_ramp.elements[1].color = (0.85, 0.07, 0.06, 1)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 2.2
    nz.inputs["Detail"].default_value = 8
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs[0], out.inputs[0])
    o.data.materials.append(m)
    return o


def camera(loc, target, lens=70):
    cd = bpy.data.cameras.new("cam")
    cd.lens = lens
    cd.sensor_width = 36
    o = bpy.data.objects.new("cam", cd)
    scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = o
    return o


def render(name):
    scene.render.filepath = os.path.join(OUTDIR, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", scene.render.filepath)


def stage_night():
    set_world((0.010, 0.014, 0.030), 1.0)
    ground()
    moon((-6, 38, 17), 7.0)
    light("AREA", (-3.4, 3.6, 3.2), (0, 0, 1.3), 650, (1.0, 0.10, 0.10), 3.0)          # red moon rim
    light("AREA", (3.8, 3.2, 2.6), (0, 0, 1.3), 380, (1.0, 0.25, 0.2), 2.5)            # second rim
    light("AREA", (2.5, -4.5, 2.4), (0, 0, 1.3), 220, (0.55, 0.65, 1.0), 4.0)          # cold fill
    light("AREA", (-2.0, -3.0, 1.0), (0, 0, 1.0), 45, (1.0, 0.55, 0.35), 2.0)           # warm kick


def stage_studio():
    set_world((0.35, 0.35, 0.36), 1.0)
    ground("#555559", 0.8)
    light("AREA", (-3, -4, 4), (0, 0, 1.2), 500, (1, 1, 1), 4)
    light("AREA", (4, -3, 2), (0, 0, 1.2), 300, (1, 0.95, 0.9), 4)
    light("AREA", (2, 4, 3), (0, 0, 1.2), 400, (0.8, 0.85, 1), 4)


def silhouette():
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.hide_render = False
    blk = emissive("black", (0, 0, 0, 1), 0.0)
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.data.materials.clear()
            o.data.materials.append(blk)
    set_world((0.010, 0.004, 0.008), 1.0)
    g = ground("#120a0e", 0.3)
    moon((0.0, 40, 4.6), 9.0, 1.6)


if "silhouette" in SHOTS:
    silhouette()
    camera((0, -9.6, 0.55), (0, 0, 1.25), 50)
    cy.samples = max(32, SAMPLES // 2)
    render("silhouette")
    sys.exit(0)

if "test" in SHOTS:
    stage_studio()
    camera((0, -6.2, 1.1), (0, 0, 1.0), 60)
    render("test_front")
    camera((6.2, 0, 1.1), (0, 0, 1.0), 60)
    render("test_side")
    sys.exit(0)

stage_night()
SHOTDEF = {
    "hero": ((3.7, -5.4, 1.5), (0.0, 0.0, 1.3), 55),
    "front": ((0.0, -6.4, 1.25), (0.0, 0.0, 1.18), 70),
    "side": ((6.4, 0.0, 1.25), (0.0, 0.0, 1.18), 70),
    "back": ((-1.2, 6.2, 1.3), (0.0, 0.0, 1.2), 70),
    "helmet": ((0.75, -1.55, 1.95), (0.0, -0.08, 1.80), 85),
    "mask": ((0.45, -0.85, 1.50), (0.0, -0.10, 1.56), 85),
    "shoulder": ((1.25, -1.05, 1.62), (0.35, -0.02, 1.25), 85),
}
for s in SHOTS:
    loc, tgt, lens = SHOTDEF[s]
    camera(loc, tgt, lens)
    render(s + ("" if POSE == "rest" else "_" + POSE) if len(args) <= 5 else s)

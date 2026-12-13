"""Cycles renders of assets-src/katana_hero.blend (K9).
blender -b --factory-startup -P katana_render.py -- OUTDIR view [view ...]
views: turn0..turn7, half, night, night_half, hamon, wrap, tsuba, habaki, saya
Optional env KR_SAMPLES (default 160), KR_RES (default 1600x900)."""
import bpy, sys, os, math
from mathutils import Vector, Matrix, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
args = sys.argv[sys.argv.index("--") + 1:]
OUTDIR, VIEWS = args[0], args[1:]
os.makedirs(OUTDIR, exist_ok=True)
HDRI = os.path.join(ROOT, "assets-src", "studio_small_09_2k.hdr")
SAMPLES = int(os.environ.get("KR_SAMPLES", "160"))
RW, RH = [int(x) for x in os.environ.get("KR_RES", "1600x900").split("x")]

bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "assets-src", "katana_hero.blend"))
sc = bpy.context.scene
root = bpy.data.objects["KatanaRoot"]
saya = bpy.data.objects["SayaRoot"]
RC = root["blade_radius"]

# ---- engine
sc.render.engine = "CYCLES"
cy = sc.cycles
cy.samples = SAMPLES
cy.use_denoising = True
try:
    cy.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
cy.max_bounces = 10
cy.glossy_bounces = 8
cy.caustics_reflective = False
cy.caustics_refractive = False
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            devs = [d for d in prefs.devices if d.type == kind]
            if devs:
                for d in prefs.devices:
                    d.use = d.type == kind
                cy.device = "GPU"
                print("render device:", kind)
                break
        except Exception as e:
            print("device fail", kind, e)
except Exception as e:
    print("no GPU", e)
sc.render.resolution_x, sc.render.resolution_y = RW, RH
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "PNG"
sc.view_settings.view_transform = "AgX"
try:
    sc.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass

# ---- camera
cam_data = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cam_data)
sc.collection.objects.link(cam)
sc.camera = cam


def look(loc, target, lens=50, fstop=None, focus=None):
    cam.location = loc
    d = Vector(target) - Vector(loc)
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    cam_data.lens = lens
    cam_data.sensor_width = 36
    if fstop:
        cam_data.dof.use_dof = True
        cam_data.dof.aperture_fstop = fstop
        cam_data.dof.focus_distance = focus or d.length
    else:
        cam_data.dof.use_dof = False


# ---- pose: sword lying along world X, tip to -X, edge up, then tilted
def pose(az=0.0, tilt=10.0, drawn=True, draw_len=0.36):
    # local (x,y,z) -> world (z... ): x_l -> +Z, z_l -> -X, y_l -> +Y
    base = Matrix(((0, 0, -1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))
    tilt_m = Matrix.Rotation(math.radians(tilt), 4, "Y")
    center = Matrix.Translation((0, 0, -0.213 if drawn else -0.213))
    # centre of the sword along local +Z
    M = Matrix.Rotation(math.radians(az), 4, "Z") @ tilt_m @ base @ Matrix.Translation((0, 0, -0.22))
    root.matrix_world = M
    if drawn:
        for ob in bpy.data.objects:
            if ob.parent == saya:
                ob.hide_render = True
        saya.matrix_basis = Matrix.Identity(4)
    else:
        for ob in bpy.data.objects:
            if ob.parent == saya:
                ob.hide_render = False
        ang = draw_len / RC
        C = Vector((RC, 0, 0))
        saya.matrix_basis = Matrix.Translation(C) @ Matrix.Rotation(ang, 4, "Y") @ Matrix.Translation(-C)
    bpy.context.view_layer.update()
    return M


def L2W(p):
    return root.matrix_world @ Vector(p)


# ---- worlds / lights
def clear_lights():
    for ob in list(bpy.data.objects):
        if ob.type == "LIGHT":
            bpy.data.objects.remove(ob)


def area(name, loc, target, size, watts, color=(1, 1, 1), shape="RECTANGLE", sy=None):
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = shape
    ld.size = size
    if sy:
        ld.size_y = sy
    ld.energy = watts
    ld.color = color
    ob = bpy.data.objects.new(name, ld)
    sc.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


def world_studio():
    """dark gradient studio: black camera backdrop, dim HDRI for glossy reflections, structured
    reflector cards (long strips + flags) so polished steel shows crisp bands on a dark body."""
    w = bpy.data.worlds.new("studio")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(HDRI)
    dark = nt.nodes.new("ShaderNodeBackground")
    dark.inputs["Color"].default_value = (0.010, 0.011, 0.013, 1)
    lp = nt.nodes.new("ShaderNodeLightPath")
    mix_c = nt.nodes.new("ShaderNodeMixShader")
    mix_g = nt.nodes.new("ShaderNodeMixShader")
    gl = nt.nodes.new("ShaderNodeBackground")
    gl.inputs["Strength"].default_value = 0.10
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    nt.links.new(env.outputs["Color"], gl.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.75
    nt.links.new(lp.outputs["Is Glossy Ray"], mix_g.inputs["Fac"])
    nt.links.new(bg.outputs["Background"], mix_g.inputs[1])
    nt.links.new(gl.outputs["Background"], mix_g.inputs[2])
    nt.links.new(lp.outputs["Is Camera Ray"], mix_c.inputs["Fac"])
    nt.links.new(mix_g.outputs["Shader"], mix_c.inputs[1])
    nt.links.new(dark.outputs["Background"], mix_c.inputs[2])
    nt.links.new(mix_c.outputs["Shader"], out.inputs["Surface"])
    clear_lights()
    # reflector strips (visible in the mirror-polished body as crisp light bands)
    area("strip_hi", (0.2, -1.6, 1.5), (0, 0, 0), 3.0, 75, sy=0.16)
    area("strip_lo", (-0.3, -1.5, -1.0), (0, 0, 0), 3.0, 140, sy=0.10)
    area("strip_side", (1.7, -0.9, 0.3), (0, 0, 0), 2.4, 45, sy=0.20, color=(0.95, 0.97, 1.0))
    area("kick", (-1.3, 1.2, 0.8), (0, 0, 0), 1.2, 50, color=(0.9, 0.95, 1.0))
    area("key", (0.6, -2.0, 0.9), (0, 0, 0), 1.8, 25, sy=0.9)


def world_night():
    w = bpy.data.worlds.new("night")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.004, 0.006, 0.014, 1)
    bg.inputs["Strength"].default_value = 1.0
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    clear_lights()
    # big red rim from behind-above, small cool fill from the front, thin white edge strip
    area("redrim", (0.9, 1.6, 1.0), (0, 0, 0), 2.6, 5200, color=(1.0, 0.05, 0.03), sy=1.6)
    area("redrim2", (-1.6, 1.3, 0.2), (0, 0, 0), 1.6, 2600, color=(1.0, 0.08, 0.05), sy=1.2)
    area("fill", (0.5, -1.8, 0.5), (0, 0, 0), 1.5, 90, color=(0.35, 0.5, 1.0))
    area("strip", (0.0, -1.2, 1.4), (0, 0, 0), 1.6, 60, color=(1.0, 0.85, 0.8), sy=0.25)


def render(name):
    p = os.path.join(OUTDIR, name + ".png")
    sc.render.filepath = p
    bpy.ops.render.render(write_still=True)
    print("rendered", p)


for v in VIEWS:
    if v.startswith("turn"):
        i = int(v[4:])
        world_studio()
        pose(az=i * 45.0, tilt=62, drawn=True)
        look((0.0, -2.7, 0.0), (0.0, 0.0, 0.0), lens=50)
        render(v)
    elif v in ("half", "night_half"):
        world_studio() if v == "half" else world_night()
        pose(az=18, tilt=4, drawn=False, draw_len=0.34)
        look((0.05, -1.55, 0.28), (-0.12, 0, 0.0), lens=50)
        render(v)
    elif v == "night":
        world_night()
        pose(az=-24, tilt=20, drawn=True)
        look((0.0, -1.7, 0.3), (0.0, 0.0, 0.02), lens=50)
        render(v)
    elif v == "hamon":
        world_studio()
        pose(az=0, tilt=0, drawn=True)
        t = L2W((0.012, 0, 0.30))
        look(t + Vector((0.03, -0.42, 0.05)), t, lens=85, fstop=9.0)
        render(v)
    elif v == "wrap":
        world_studio()
        pose(az=0, tilt=0, drawn=True)
        t = L2W((0, 0, -0.12))
        look(t + Vector((0.02, -0.44, 0.06)), t, lens=85, fstop=5.6)
        render(v)
    elif v == "tsuba":
        world_studio()
        pose(az=0, tilt=0, drawn=True)
        t = L2W((0, 0, 0.0))
        look(t + Vector((-0.30, -0.10, 0.24)), t, lens=85, fstop=5.6)
        render(v)
    elif v == "habaki":
        world_studio()
        pose(az=0, tilt=0, drawn=True)
        t = L2W((0, 0, 0.0))
        look(t + Vector((-0.18, -0.30, 0.05)), t + Vector((0.0, 0, 0.0)), lens=100, fstop=5.6)
        render(v)
    elif v == "saya":
        world_studio()
        pose(az=0, tilt=0, drawn=False, draw_len=0.30)
        t = L2W((0, 0, 0.25))
        look(t + Vector((0.0, -0.9, 0.12)), t, lens=70, fstop=8)
        render(v)

"""EEVEE side-by-side: hero (top) vs game mesh (bottom).  blender -b -P katana_compare.py -- OUTDIR"""
import bpy, sys, os, math
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT = sys.argv[sys.argv.index("--") + 1]
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "assets-src", "katana_v2_game.blend"))
game = [o for o in bpy.data.objects if o.type == "MESH"]
for o in game:
    o.animation_data_clear()
    o.location = (0, 0, 0)
    o.rotation_euler = (0, 0, 0)
with bpy.data.libraries.load(os.path.join(ROOT, "assets-src", "katana_hero.blend"), link=False) as (src, dst):
    dst.objects = src.objects
hero = []
for o in dst.objects:
    if o is not None:
        bpy.context.scene.collection.objects.link(o)
        hero.append(o)
hroot = [o for o in hero if o.name.startswith("KatanaRoot")][0]
hsaya = [o for o in hero if o.name.startswith("SayaRoot")][0]
sc = bpy.context.scene
base = Matrix(((0, 0, -1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))


def place(z_off, tilt=0.0):
    M = Matrix.Translation((0, 0, z_off)) @ Matrix.Rotation(math.radians(tilt), 4, "Y") @ base @ Matrix.Translation((0, 0, -0.22))
    hroot.matrix_world = M
    for o in game:
        o.matrix_world = M
    return M


def set_saya(vis):
    for o in hero:
        if o.parent == hsaya:
            o.hide_render = not vis
    for o in game:
        if o.name == "Sheath":
            o.hide_render = not vis


# world
w = bpy.data.worlds.new("w")
sc.world = w
w.use_nodes = True
nt = w.node_tree
nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputWorld")
bg = nt.nodes.new("ShaderNodeBackground")
env = nt.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(os.path.join(ROOT, "assets-src", "studio_small_09_2k.hdr"))
bg.inputs["Strength"].default_value = 0.8
nt.links.new(env.outputs["Color"], bg.inputs["Color"])
nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
for n, loc, e in (("strip", (0.2, -1.6, 1.5), 120), ("kick", (-1.3, 1.2, 0.8), 80)):
    ld = bpy.data.lights.new(n, "AREA")
    ld.size = 2.5
    ld.energy = e
    ob = bpy.data.objects.new(n, ld)
    sc.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
try:
    sc.render.engine = "BLENDER_EEVEE"
except Exception:
    sc.render.engine = "BLENDER_EEVEE_NEXT"
sc.render.resolution_x, sc.render.resolution_y = 1600, 900
sc.view_settings.view_transform = "AgX"
cam_d = bpy.data.cameras.new("c")
cam = bpy.data.objects.new("c", cam_d)
sc.collection.objects.link(cam)
sc.camera = cam


def shot(name, loc, tgt, lens):
    cam.location = loc
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    cam_d.lens = lens
    sc.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("rendered", name)


# wide: both swords drawn, hero on top, game below
place(0.0)
hroot.matrix_world = Matrix.Translation((0, 0, 0.18)) @ hroot.matrix_world
for o in game:
    o.matrix_world = Matrix.Translation((0, 0, -0.18)) @ o.matrix_world
set_saya(False)
shot("compare_drawn", (0.0, -2.0, 0.0), (0.0, 0, 0.0), 50)
set_saya(True)
shot("compare_sheathed", (0.0, -2.0, 0.0), (0.0, 0, 0.0), 50)
# close: handle + tsuba
set_saya(False)
M = hroot.matrix_world
shot("close_hero", (0.30, -0.42, 0.20), (0.30, 0, 0.18), 85)
shot("close_game", (0.30, -0.42, -0.16), (0.30, 0, -0.18), 85)
# draw clip end pose (game mesh only): sword moved along the arc, sheath stays
for o in hero:
    o.hide_render = True
RC = hroot["blade_radius"]
D = 0.80
th = D / RC
for o in game:
    if o.name != "Sheath":
        o.matrix_world = Matrix.Translation((0, 0, 0)) @ (Matrix.Translation((0, 0, 0)))
M0 = Matrix.Translation((0, 0, 0)) @ base @ Matrix.Translation((0, 0, -0.22))
R_ = Matrix.Translation((RC * (1 - math.cos(th)), 0, -RC * math.sin(th))) @ Matrix.Rotation(-th, 4, "Y")
for o in game:
    o.hide_render = False
    o.matrix_world = M0 if o.name == "Sheath" else M0 @ R_
shot("game_draw_end", (0.1, -2.2, 0.0), (0.0, 0, 0.0), 50)

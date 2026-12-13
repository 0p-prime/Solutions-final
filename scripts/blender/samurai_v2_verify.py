"""Import public/models/samurai_v2.glb, list nodes/clips, render each clip at a chosen frame."""
import bpy, os, sys, math
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "public", "models", "samurai_v2.glb"))
sc = bpy.context.scene
print("NODES", sorted(o.name for o in bpy.data.objects if o.type in ("MESH", "EMPTY")))
print("ACTIONS", [(a.name, [round(x) for x in a.frame_range]) for a in bpy.data.actions])
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
meshes = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
for n, o in meshes.items():
    print("MESH", n, len(o.data.polygons))
    if n != "Samurai_LOD0":
        o.hide_render = True
sc.render.engine = "BLENDER_EEVEE"
sc.render.resolution_x, sc.render.resolution_y = 1000, 800
w = bpy.data.worlds.new("w"); w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.06, 0.09, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
sc.world = w
for loc, e, col in (((3, -4, 4), 800, (1, 0.9, 0.9)), ((-3, 4, 3), 600, (1, 0.2, 0.2))):
    ld = bpy.data.lights.new("l", "AREA"); ld.energy = e; ld.size = 3; ld.color = col
    lo = bpy.data.objects.new("l", ld); lo.location = loc
    lo.rotation_euler = (Vector((0, 0, 1)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(lo)
cd = bpy.data.cameras.new("c"); cd.lens = 55
co = bpy.data.objects.new("c", cd); sc.collection.objects.link(co); sc.camera = co
# glTF is Y-up; importer converts to Z-up Blender: facing -Y.
co.location = (3.2, -5.2, 1.3)
co.rotation_euler = (Vector((0, 0, 1.0)) - co.location).to_track_quat("-Z", "Y").to_euler()
ad = arm.animation_data
tracks = {t.name: t for t in ad.nla_tracks} if ad and ad.nla_tracks else {}
for a in bpy.data.actions:
    arm.animation_data_create(); arm.animation_data.action = a
    for f in {"Idle_Wind": (1, 37), "Standoff": (1,), "Draw": (1, 16, 37)}.get(a.name.split(".")[0], (1,)):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(OUT, "glb_%s_%d.png" % (a.name.split(".")[0], f))
        bpy.ops.render.render(write_still=True)
        print("RENDERED", sc.render.filepath)

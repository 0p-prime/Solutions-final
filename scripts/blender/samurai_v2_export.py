"""Samurai v2 web export (S8/S10): materials from the baked atlases, LOD nodes, animation clips, GLB.

  blender -b -P samurai_v2_export.py       (reads assets-src/samurai_v2_web.blend + samurai_v2_tex/)
Writes assets-src/samurai_v2.raw.glb ; then run scripts/blender/optimize_samurai.sh
Clips: Idle_Wind (loop), Standoff (loop), Draw (one shot).  Nodes: Samurai_LOD0/1/2, KatanaAttach.
"""
import bpy, os, sys, math, json
from math import radians, pi, sin, cos
from mathutils import Vector, Matrix, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import samurai_v2_poses as PS

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
BLEND = os.path.join(ROOT, "assets-src", "samurai_v2_web.blend")
TEX = os.path.join(ROOT, "assets-src", "samurai_v2_tex")
OUT = os.path.join(ROOT, "assets-src", "samurai_v2.raw.glb")

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
rig = bpy.data.objects["Armature"]
scene.render.fps = 30

# ------------------------------------------------------------ drop everything that is not the web asset
keep = {"Armature", "KatanaAttach"}
for o in list(bpy.data.objects):
    if o.name in keep or o.name.startswith("Web_") or o.name.startswith("Web"):
        continue
    bpy.data.objects.remove(o)
for o in bpy.data.objects:
    o.hide_viewport = False
    o.hide_render = False
    o.hide_set(False)
col = bpy.data.collections.get("WEB")
if col:
    col.hide_render = False
    col.hide_viewport = False

# ------------------------------------------------------------ materials from atlases
def img(name, nc):
    im = bpy.data.images.load(os.path.join(TEX, name), check_existing=True)
    im.colorspace_settings.name = "Non-Color" if nc else "sRGB"
    return im

def gltf_group():
    g = bpy.data.node_groups.get("glTF Material Output")
    if g is None:
        g = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        g.interface.new_socket("Occlusion", socket_type="NodeSocketFloat")
    return g

def make_mat(name, base, norm, orm, rough_scale=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(b.outputs[0], out.inputs[0])
    tb = nt.nodes.new("ShaderNodeTexImage")
    tb.image = img(base, False)
    nt.links.new(tb.outputs["Color"], b.inputs["Base Color"])
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = img(norm, True)
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    to = nt.nodes.new("ShaderNodeTexImage")
    to.image = img(orm, True)
    sp = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(to.outputs["Color"], sp.inputs["Color"])
    nt.links.new(sp.outputs["Green"], b.inputs["Roughness"])
    nt.links.new(sp.outputs["Blue"], b.inputs["Metallic"])
    gn = nt.nodes.new("ShaderNodeGroup")
    gn.node_tree = gltf_group()
    nt.links.new(sp.outputs["Red"], gn.inputs["Occlusion"])
    return m

M_ARM = make_mat("Samurai_Armour", "armour_base.png", "armour_normal.png", "armour_orm.png")
M_CLO = make_mat("Samurai_Cloth", "cloth_base.png", "cloth_normal.png", "cloth_orm.png")

def clean_uv(o):
    me = o.data
    layers = list(me.uv_layers)
    if not layers:
        return
    keep = layers[0]
    for l in layers[1:]:
        me.uv_layers.remove(l)
    keep.name = "UVMap"
    for a in list(me.attributes):
        if a.name in ("grad", "rnd") or a.name.startswith("Color"):
            try:
                me.attributes.remove(a)
            except Exception:
                pass

LODOBJ = []
WSRC = bpy.data.objects["Web_waraji"]
for k in range(3):
    parts = []
    for nm, mat in (("Web_armour_LOD%d", M_ARM), ("Web_cloth_LOD%d", M_CLO), ("Web_crest_LOD%d", M_ARM)):
        o = bpy.data.objects[nm % k]
        o.data.materials.clear()
        o.data.materials.append(mat)
        clean_uv(o)
        for p in o.data.polygons:
            p.material_index = 0
        parts.append(o)
    w = WSRC
    wk = w.copy()
    wk.data = w.data.copy()
    bpy.data.collections["WEB"].objects.link(wk)
    wk.data.materials.clear()
    wk.data.materials.append(M_ARM)
    clean_uv(wk)
    parts.append(wk)
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    j = bpy.context.object
    j.name = "Samurai_LOD%d" % k
    j.data.name = "Samurai_LOD%d" % k
    me = j.data
    LODOBJ.append(j)
    print("LOD", k, "tris", sum(len(p.vertices) - 2 for p in me.polygons), "verts", len(me.vertices),
          "mats", [m.name for m in me.materials])

# ------------------------------------------------------------ animation clips
def lerp_val(a, b, t):
    if a is None or b is None:
        return b if t >= 0.5 else a
    if isinstance(a, (int, float)):
        return a + (b - a) * t
    return Vector(a).lerp(Vector(b), t)

def lerp_params(a, b, t):
    return {k: lerp_val(a[k], b[k], t) for k in a}

def add(p, **kw):
    q = dict(p)
    for k, v in kw.items():
        if isinstance(v, tuple) and k not in ("wristL", "wristR"):
            q[k] = tuple(a + b for a, b in zip(q[k], v))
        elif k in ("wristL", "wristR"):
            q[k] = Vector(q[k]) + Vector(v)
        else:
            q[k] = q[k] + v
    return q

ease = lambda t: t * t * (3 - 2 * t)
SCARF = [b.name for b in rig.data.bones if b.name.startswith("scarf_")]

def scarf_wave(t, amp=1.0, period=2.4, wind=1.0):
    for pb in rig.pose.bones:
        if not pb.name.startswith("scarf_"):
            continue
        tag, which, idx = pb.name.split("_")[0], pb.name.split("_")[1], int(pb.name.split("_")[2])
        ph = 0.0 if which == "a" else 1.7
        w = 2 * pi * (t / period) - idx * 0.9 + ph
        ax = radians(5.0 * amp * idx * 0.55) * sin(w)
        az = radians(7.0 * amp * (0.4 + idx * 0.25)) * sin(w * 1.0 + 0.8)
        q = Quaternion((1, 0, 0), ax) @ Quaternion((0, 0, 1), az * wind)
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = q

def key_all(frame):
    for pb in rig.pose.bones:
        if pb.rotation_mode != "QUATERNION":
            q = pb.rotation_euler.to_quaternion()
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = q
        pb.keyframe_insert("location", frame=frame)
        pb.keyframe_insert("rotation_quaternion", frame=frame)

def clip(name, frames, params_at, period, amp=1.0):
    act = bpy.data.actions.new(name)
    rig.animation_data_create()
    rig.animation_data.action = act
    for f, p, tt in frames:
        PS.apply_pose(rig, p)
        scarf_wave(tt, amp, period)
        bpy.context.view_layer.update()
        key_all(f)
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, int(frames[0][0]), act)
    rig.animation_data.action = None
    print("CLIP", name, frames[0][0], "->", frames[-1][0])

idle = PS.pose_params("idle")
stand = PS.pose_params("standoff")
draw = PS.pose_params("draw")

# Idle_Wind: 2.4 s loop (frames 1..73)
fr = []
for i, f in enumerate((1, 19, 37, 55, 73)):
    ph = 2 * pi * i / 4
    p = add(idle, pelvis=(0.0, 0.0, 0.004 * sin(ph)), twist=1.4 * sin(ph + 0.7), head_yaw=1.6 * sin(ph), lean=0.8 * sin(ph + 1.5))
    fr.append((f, p, (f - 1) / 30.0))
clip("Idle_Wind", fr, None, 2.4)

# Standoff: 2.0 s loop
fr = []
for i, f in enumerate((1, 16, 31, 46, 61)):
    ph = 2 * pi * i / 4
    p = add(stand, pelvis=(0.0, 0.0, 0.006 * sin(ph)), twist=1.2 * sin(ph + 0.5), lean=0.8 * sin(ph))
    fr.append((f, p, (f - 1) / 30.0))
clip("Standoff", fr, None, 2.4, 1.2)

# Draw: 1.2 s one shot (frames 1..37): idle -> coil -> draw -> settle
coil = add(idle, twist=-6.0, lean=2.0, pelvis=(0.0, 0.0, -0.05))
coil["wristR"] = Vector(idle["wristR"]) + Vector((-0.01, 0.01, -0.01))
peak = lerp_params(idle, draw, 1.0)
overshoot = add(draw, twist=3.0)
fr = [(1, idle, 0.0), (8, lerp_params(idle, coil, 1.0), 0.23), (16, lerp_params(idle, draw, 0.55), 0.5),
      (24, overshoot, 0.77), (37, draw, 1.2)]
clip("Draw", fr, None, 2.4, 1.6)

# leave the bind (A) pose
PS.apply_pose(rig, "rest")
for pb in rig.pose.bones:
    pb.rotation_mode = "QUATERNION"
    pb.location = (0, 0, 0)
    pb.rotation_quaternion = (1, 0, 0, 0)

# ------------------------------------------------------------ export
for o in bpy.data.objects:
    o.select_set(False)
sel = [rig, bpy.data.objects["KatanaAttach"]] + LODOBJ
for o in sel:
    o.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_skins=True, export_yup=True,
                          export_apply=False, export_cameras=False, export_lights=False,
                          export_image_format="AUTO", export_all_influences=False, export_morph=False,
                          export_force_sampling=True, export_optimize_animation_size=True)
print("EXPORTED", OUT, os.path.getsize(OUT))

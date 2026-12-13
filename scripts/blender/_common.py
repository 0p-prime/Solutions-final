"""Shared Blender helpers for the Solutions 2K27 asset scripts.

All geometry is authored in **glTF space** (x right, y UP, z toward the viewer) and
converted to Blender's Z-up space when the mesh is created, so what you type is what
the website sees. Export uses +Y up.

Usage from a script in this folder:
    import sys, os
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from _common import *
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MODELS_DIR = os.path.join(ROOT, "public", "models")
INTRO_DIR = os.path.join(ROOT, "public", "images", "intro")
SRC_DIR = os.path.join(ROOT, "assets-src")
SCRATCH = "C:/Users/Ritik/AppData/Local/Temp/claude/s/102573886337/scratchpad/models"


def hexcol(h, alpha=1.0):
    """'#C8102E' -> linear RGBA tuple (Blender wants linear)."""
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c]
    return (lin[0], lin[1], lin[2], alpha)


def V(x, y, z):
    """glTF-space point (y up) -> Blender-space Vector (z up)."""
    return Vector((x, -z, y))


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.objects):
        for b in list(coll):
            coll.remove(b)


# ---------------------------------------------------------------- materials
_MATS = {}


def material(name, color="#808080", metallic=0.0, rough=0.6, emit=None, emit_strength=1.0,
             coat=0.0, alpha=None, base_image=None, emit_image=None):
    """Get or create a Principled BSDF material by name."""
    if name in _MATS and name in bpy.data.materials:
        return _MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hexcol(color)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    if coat:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.05
    if emit:
        bsdf.inputs["Emission Color"].default_value = hexcol(emit)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    if base_image is not None:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = base_image
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    if emit_image is not None:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = emit_image
        nt.links.new(t.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    m.diffuse_color = hexcol(color)
    _MATS[name] = m
    return m


# ---------------------------------------------------------------- mesh builder
class MB:
    """Accumulates verts/faces (glTF space) and builds one Blender mesh object."""

    def __init__(self):
        self.v = []      # (x,y,z) glTF space
        self.f = []      # tuples of vertex indices
        self.m = []      # material slot per face
        self.s = []      # smooth per face
        self.uv = []     # per-face list of (u,v) or None
        self.mats = []   # material objects (slot order)

    def slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def add(self, verts, faces, mat, smooth=False, uvs=None):
        """verts: list of xyz; faces: list of index tuples (CCW seen from outside);
        uvs: optional list (per face) of per-corner (u,v)."""
        base = len(self.v)
        self.v.extend(verts)
        s = self.slot(mat)
        for i, f in enumerate(faces):
            self.f.append(tuple(base + k for k in f))
            self.m.append(s)
            self.s.append(smooth)
            self.uv.append(uvs[i] if uvs else None)

    # ---- primitives
    def box(self, c, size, mat, ry=0.0, smooth=False, bottom=True, uvs=None, taper=None):
        """Axis box centred at c, size (sx,sy,sz), rotated ry radians about Y.
        taper=(tx,tz): top face scale factors (frustum)."""
        sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2
        tx, tz = taper if taper else (1.0, 1.0)
        pts = [(-sx, -sy, -sz), (sx, -sy, -sz), (sx, -sy, sz), (-sx, -sy, sz),
               (-sx * tx, sy, -sz * tz), (sx * tx, sy, -sz * tz), (sx * tx, sy, sz * tz), (-sx * tx, sy, sz * tz)]
        co, si = math.cos(ry), math.sin(ry)
        vs = [(c[0] + p[0] * co + p[2] * si, c[1] + p[1], c[2] - p[0] * si + p[2] * co) for p in pts]
        faces = [(3, 2, 6, 7), (1, 0, 4, 5), (2, 1, 5, 6), (0, 3, 7, 4), (7, 6, 5, 4)]
        if bottom:
            faces.append((0, 1, 2, 3))
        self.add(vs, faces, mat, smooth, uvs)

    def ring(self, c, r, seg, axis="y", phase=0.0, rx=None):
        """Ring of points around axis through c, CCW when seen from +axis.
        r = radius along first basis (y:z, x:y, z:x), rx = radius along second (y:x, x:z, z:y)."""
        rx = r if rx is None else rx
        out = []
        for i in range(seg):
            a = phase + 2 * math.pi * i / seg
            p, q = math.cos(a) * r, math.sin(a) * rx
            if axis == "y":
                out.append((c[0] + q, c[1], c[2] + p))
            elif axis == "x":
                out.append((c[0], c[1] + p, c[2] + q))
            else:
                out.append((c[0] + p, c[1] + q, c[2]))
        return out

    def loft(self, rings, mat, smooth=True, cap_start=True, cap_end=True, closed=True, uvs=None):
        """Connect equal-length point rings listed in +travel direction, each CCW seen
        from the +travel end (gives outward normals)."""
        n = len(rings[0])
        verts = [p for r in rings for p in r]
        faces = []
        for k in range(len(rings) - 1):
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                a, b = k * n + i, k * n + j
                faces.append((a, b, (k + 1) * n + j, (k + 1) * n + i))
        if cap_start:
            faces.append(tuple(reversed(range(n))))
        if cap_end:
            base = (len(rings) - 1) * n
            faces.append(tuple(range(base, base + n)))
        self.add(verts, faces, mat, smooth)

    def cyl(self, c, r, h, seg, mat, axis="y", r2=None, smooth=True, caps=True, phase=0.0, rx=None):
        """Cylinder/frustum from c along +axis by h. r2 = end radius (scales rx too)."""
        r2 = r if r2 is None else r2
        b = list(c)
        b["xyz".index(axis)] += h
        k = r2 / max(r, 1e-9)
        r_a = self.ring(list(c), r, seg, axis, phase, rx)
        r_b = self.ring(b, r2, seg, axis, phase, None if rx is None else rx * k)
        self.loft([r_a, r_b], mat, smooth, caps, caps)

    def build(self, name):
        me = bpy.data.meshes.new(name)
        verts = [V(*p) for p in self.v]
        me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in self.f])
        for m in self.mats:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", self.m)
        me.polygons.foreach_set("use_smooth", self.s)
        if any(u is not None for u in self.uv):
            uvl = me.uv_layers.new(name="UVMap")
            for p, uv in zip(me.polygons, self.uv):
                if uv is None:
                    continue
                for li, (u, v) in zip(p.loop_indices, uv):
                    uvl.data[li].uv = (u, v)
        me.update()
        me.validate()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def recalc_normals(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


def tri_count(ob):
    me = ob.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)


def total_tris(objs=None):
    objs = objs or [o for o in bpy.data.objects if o.type == "MESH"]
    return sum(tri_count(o) for o in objs)


def report(objs=None):
    objs = objs or [o for o in bpy.data.objects if o.type == "MESH"]
    for o in objs:
        print("NODE %-12s tris=%6d mats=%s" % (o.name, tri_count(o), [m.name for m in o.data.materials]))
    print("TOTAL TRIS", total_tris(objs))


# ---------------------------------------------------------------- export
def export_glb(name, objs=None):
    os.makedirs(MODELS_DIR, exist_ok=True)
    os.makedirs(SRC_DIR, exist_ok=True)
    objs = objs or [o for o in bpy.data.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    raw = os.path.join(SRC_DIR, name + ".raw.glb")
    bpy.ops.export_scene.gltf(filepath=raw, export_format="GLB", use_selection=True,
                              export_yup=True, export_apply=True, export_materials="EXPORT",
                              export_cameras=False, export_lights=False,
                              export_image_format="AUTO")
    try:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SRC_DIR, name + ".blend"))
    except Exception as e:
        print("blend save failed", e)
    print("EXPORTED", raw, os.path.getsize(raw))
    return raw


# ---------------------------------------------------------------- render
def setup_render(w=1280, h=720, samples=48, transparent=False, engine=None):
    sc = bpy.context.scene
    eng = engine
    if eng is None:
        eng = os.environ.get("SOL_ENGINE", "BLENDER_EEVEE")
    try:
        sc.render.engine = eng
    except Exception:
        sc.render.engine = "CYCLES"
    if sc.render.engine == "CYCLES":
        sc.cycles.device = "CPU"
        sc.cycles.samples = min(samples, 32)
        sc.cycles.use_denoising = True
    else:
        try:
            sc.eevee.taa_render_samples = samples
        except Exception:
            pass
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    try:
        sc.view_settings.view_transform = "Standard"
    except Exception:
        pass
    return sc


def set_world(color_top="#07080B", color_bottom=None, strength=1.0):
    sc = bpy.context.scene
    if sc.world is None:
        sc.world = bpy.data.worlds.new("World")
    wd = sc.world
    wd.use_nodes = True
    nt = wd.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = hexcol(color_top)
    bg.inputs["Strength"].default_value = strength
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    return bg


def add_light(kind, loc, color="#ffffff", energy=1000, size=1.0, target=None, rot=None):
    """loc/target in glTF space."""
    ld = bpy.data.lights.new("L", kind)
    ld.color = hexcol(color)[:3]
    ld.energy = energy
    if kind == "AREA":
        ld.size = size
    elif kind == "POINT":
        ld.shadow_soft_size = size
    elif kind == "SUN":
        ld.angle = math.radians(size)
    ob = bpy.data.objects.new("L", ld)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = V(*loc)
    if target is not None:
        look_at(ob, target)
    return ob


def look_at(ob, target):
    d = V(*target) - ob.location
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def add_camera(loc, target, lens=50, clip=(0.1, 5000), sensor=36):
    cd = bpy.data.cameras.new("Cam")
    cd.lens = lens
    cd.sensor_width = sensor
    cd.clip_start, cd.clip_end = clip
    ob = bpy.data.objects.new("Cam", cd)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = V(*loc)
    look_at(ob, target)
    bpy.context.scene.camera = ob
    return ob


def render_to(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sc = bpy.context.scene
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("RENDERED", path)


def review_sheet(name, loc, target, lens=50, objs=None, w=1280, h=720, floor=False, key_energy=800, light_scale=1.0):
    """3/4 beauty shot on a dark background into the scratchpad folder."""
    sc = setup_render(w, h, 48)
    set_world("#1b2233", strength=1.0)
    for o in list(bpy.data.objects):
        if o.type in ("LIGHT", "CAMERA"):
            bpy.data.objects.remove(o)
    add_camera(loc, target, lens)
    t = Vector(target)
    k = light_scale
    e = key_energy * k * k
    add_light("AREA", (t.x + 3 * k, t.y + 4 * k, t.z + 5 * k), "#fff4e8", e, 4 * k, target)
    add_light("AREA", (t.x - 5 * k, t.y + 2 * k, t.z - 3 * k), "#ff3a2a", e * 0.8, 3 * k, target)
    add_light("AREA", (t.x - 4 * k, t.y + 1 * k, t.z + 4 * k), "#6a8cff", e * 0.35, 4 * k, target)
    render_to(os.path.join(SCRATCH, name + ".png"))


# ---------------------------------------------------------------- night scene for renders (moon, sky, lights)
MOON_POS = (0.0, 160.0, -1800.0)
MOON_R = 399.0


def night_world(top="#04050a", mid="#240a10", horizon="#6a1612", fog=0.0):
    sc = bpy.context.scene
    if sc.world is None:
        sc.world = bpy.data.worlds.new("World")
    wd = sc.world
    wd.use_nodes = True
    nt = wd.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tc = nt.nodes.new("ShaderNodeNewGeometry")
    nrm = nt.nodes.new("ShaderNodeVectorMath")
    nrm.operation = "NORMALIZE"
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(tc.outputs["Position"], nrm.inputs[0])
    nt.links.new(nrm.outputs["Vector"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    cr = ramp.color_ramp
    cr.elements[0].position = 0.0
    cr.elements[0].color = hexcol(horizon)
    cr.elements[1].position = 0.85
    cr.elements[1].color = hexcol(top)
    e = cr.elements.new(0.22)
    e.color = hexcol(mid)
    bg.inputs["Strength"].default_value = 1.0
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    if fog > 0:
        vs = nt.nodes.new("ShaderNodeVolumeScatter")
        vs.inputs["Color"].default_value = hexcol("#6a3430")
        vs.inputs["Density"].default_value = fog
        vs.inputs["Anisotropy"].default_value = 0.4
        nt.links.new(vs.outputs["Volume"], out.inputs["Volume"])


def add_moon(strength=1.0, core="#D8402A", rim="#8B0A1F", pos=None, radius=None):
    """Blood-red moon: emissive sphere, core colour fading to a darker crimson rim."""
    me = bpy.data.meshes.new("MoonMesh")
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=radius or MOON_R)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    mat = bpy.data.materials.new("MoonMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.5
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = hexcol(core)
    ramp.color_ramp.elements[1].position = 0.95
    ramp.color_ramp.elements[1].color = hexcol(rim)
    nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    me.materials.append(mat)
    ob = bpy.data.objects.new("Moon", me)
    ob.location = V(*(pos or MOON_POS))
    bpy.context.scene.collection.objects.link(ob)
    ob.visible_shadow = False
    return ob


def night_lights(sun_energy=3.0, fill_energy=0.5):
    """Moon key (red-orange, from the moon side), cold fill from the camera side, gold rim."""
    for loc, col, en, ang in (((0, 160, -1800), "#ff5a2a", sun_energy, 3.0),
                              ((200, 600, 900), "#7f95c4", fill_energy, 20.0),
                              ((-300, 120, -700), "#ffb04a", sun_energy * 0.35, 6.0)):
        ld = bpy.data.lights.new("S", "SUN")
        ld.color = hexcol(col)[:3]
        ld.energy = en
        ld.angle = math.radians(ang)
        ob = bpy.data.objects.new("S", ld)
        bpy.context.scene.collection.objects.link(ob)
        ob.location = V(*loc)
        look_at(ob, (0, 0, 0))

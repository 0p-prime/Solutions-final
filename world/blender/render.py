"""Stage 7: import the generated GLBs into Blender and render night shots with Cycles (GPU).
usage: blender -b --factory-startup -P world/blender/render.py -- <outdir> <shot[:WxH[:samples]]> ...
Shots: hero, aerial, street, plus lite plates via env (see plates())."""
import bpy, bmesh, sys, os, math, glob, json
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
GLB = os.path.join(ROOT, "world", "data", "glb"); TEX = os.path.join(ROOT, "world", "data", "tex")
args = sys.argv[sys.argv.index("--") + 1:]; OUT = args[0]; SHOTS = args[1:]
os.makedirs(OUT, exist_ok=True)
def V(x, y, z): return Vector((x, -z, y))              # site (y-up) -> Blender (z-up)
def lin(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

bpy.ops.wm.read_factory_settings(use_empty=True)
GROUPS = {}
for f in sorted(glob.glob(os.path.join(GLB, "*.glb"))):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f)
    GROUPS[os.path.basename(f)[:-4]] = [o for o in bpy.data.objects if o not in before]
print("imported", len(bpy.data.objects), "objects")

# ---- material fixes: vertex colour multiply; outer atlas; emission
def bsdf_of(m): return next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
def img(name):
    return bpy.data.images.load(os.path.join(TEX, name), check_existing=True)
for m in bpy.data.materials:
    if not m.use_nodes: continue
    nt = m.node_tree; b = bsdf_of(m)
    if b is None: continue
    if m.name != "Facade" and not m.name.startswith("Screen"):
        pass
    # vertex colour multiply into base colour (importer may skip it)
    if not any(n.type in ("VERTEX_COLOR", "ATTRIBUTE") for n in nt.nodes) and m.name not in ("Lamp", "SignalRed", "SignalGreen", "Beacon", "Sign", "Screen", "Water"):
        va = nt.nodes.new("ShaderNodeVertexColor"); va.layer_name = ""
        mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1.0
        src = b.inputs["Base Color"]
        if src.links:
            nt.links.new(src.links[0].from_socket, mx.inputs[6]); 
        else:
            mx.inputs[6].default_value = src.default_value
        nt.links.new(va.outputs["Color"], mx.inputs[7]); nt.links.new(mx.outputs[2], src)
    if m.name == "OuterFacade":
        tb = nt.nodes.new("ShaderNodeTexImage"); tb.image = img("outer_base.png"); tb.interpolation = "Linear"
        te = nt.nodes.new("ShaderNodeTexImage"); te.image = img("outer_emissive.png")
        mx = [n for n in nt.nodes if n.type == "MIX"]
        if mx: nt.links.new(tb.outputs["Color"], mx[0].inputs[6])
        else: nt.links.new(tb.outputs["Color"], b.inputs["Base Color"])
        nt.links.new(te.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1.2
    if m.name in ("Asphalt", "Pavement"): b.inputs["Specular IOR Level"].default_value = 0.8

# ---- world: gradient sky + haze + moon
def world():
    sc = bpy.context.scene; wd = bpy.data.worlds.new("W"); sc.world = wd; wd.use_nodes = True; nt = wd.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld"); bg = nt.nodes.new("ShaderNodeBackground")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); ramp = nt.nodes.new("ShaderNodeValToRGB")
    nm = nt.nodes.new("ShaderNodeVectorMath"); nm.operation = "NORMALIZE"; ng = nt.nodes.new("ShaderNodeNewGeometry")
    nt.links.new(ng.outputs["Incoming"], nm.inputs[0]); nt.links.new(nm.outputs["Vector"], sep.inputs["Vector"])
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = "MULTIPLY"; inv.inputs[1].default_value = -1.0
    nt.links.new(sep.outputs["Z"], inv.inputs[0]); nt.links.new(inv.outputs[0], ramp.inputs["Fac"])
    cr = ramp.color_ramp
    stops = [(0.0, "#7a2a1a"), (0.04, "#52181a"), (0.12, "#2a0f1c"), (0.3, "#100c22"), (0.6, "#080a1a"), (1.0, "#03040c")]
    cr.elements[0].position = stops[0][0]; cr.elements[0].color = lin(stops[0][1]); cr.elements[1].position = stops[-1][0]; cr.elements[1].color = lin(stops[-1][1])
    for pos, col in stops[1:-1]: e = cr.elements.new(pos); e.color = lin(col)
    bg.inputs["Strength"].default_value = float(os.environ.get("SKY", "0.9"))
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"]); nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    me = bpy.data.meshes.new("FogBox"); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bm.to_mesh(me); bm.free()
    fb = bpy.data.objects.new("FogBox", me); bpy.context.scene.collection.objects.link(fb); fb.location = (0, 0, 190); fb.scale = (2400, 2400, 420)
    fm = bpy.data.materials.new("Fog"); fm.use_nodes = True; fn = fm.node_tree; fn.nodes.clear(); fo = fn.nodes.new("ShaderNodeOutputMaterial")
    vs = fn.nodes.new("ShaderNodeVolumeScatter"); vs.inputs["Color"].default_value = lin("#a8604c"); vs.inputs["Density"].default_value = float(os.environ.get("FOG", "0.0019")); vs.inputs["Anisotropy"].default_value = 0.45
    fn.links.new(vs.outputs["Volume"], fo.inputs["Volume"]); me.materials.append(fm); fb.visible_shadow = False
MOON_R_DEG = float(os.environ.get("MOONDEG", "5.4")); MOON_DIST = 7000.0
def moon(strength=float(os.environ.get("MOONSTR", "1.35"))):
    R = MOON_DIST * math.tan(math.radians(MOON_R_DEG))
    me = bpy.data.meshes.new("Moon"); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=R); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    mat = bpy.data.materials.new("MoonMat"); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission"); lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.4
    ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].position = 0.3; ramp.color_ramp.elements[0].color = lin("#D8402A")
    ramp.color_ramp.elements[1].position = 0.98; ramp.color_ramp.elements[1].color = lin("#8B0A1F")
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.5 / R, 0.5 / R, 1.0); mp.inputs["Location"].default_value = (0.5, 0.5, 0.0)
    tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = bpy.data.images.load(os.path.join(TEX, "moon_disc.png")); tx.extension = "CLIP"; tx.image.colorspace_settings.name = "Non-Color"
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], tx.inputs["Vector"])
    ma = nt.nodes.new("ShaderNodeMapRange"); ma.inputs[1].default_value = 0.0; ma.inputs[2].default_value = 1.0; ma.inputs[3].default_value = 0.28; ma.inputs[4].default_value = 1.25
    nt.links.new(tx.outputs["Color"], ma.inputs[0])
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1.0
    gc = nt.nodes.new("ShaderNodeCombineColor"); [nt.links.new(ma.outputs[0], gc.inputs[i]) for i in range(3)]
    nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], mx.inputs[6]); nt.links.new(gc.outputs[0], mx.inputs[7])
    nt.links.new(mx.outputs[2], em.inputs["Color"]); em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"]); me.materials.append(mat)
    ob = bpy.data.objects.new("Moon", me); bpy.context.scene.collection.objects.link(ob); ob.visible_shadow = False
    # soft halo disc behind the moon
    hm = bpy.data.meshes.new("Halo"); bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, radius=R * 4.2, segments=64); bm.to_mesh(hm); bm.free()
    hmat = bpy.data.materials.new("HaloMat"); hmat.use_nodes = True; hn = hmat.node_tree; hn.nodes.clear()
    ho = hn.nodes.new("ShaderNodeOutputMaterial"); he = hn.nodes.new("ShaderNodeEmission"); ht = hn.nodes.new("ShaderNodeBsdfTransparent"); hmix = hn.nodes.new("ShaderNodeMixShader")
    htc = hn.nodes.new("ShaderNodeTexCoord"); hv = hn.nodes.new("ShaderNodeVectorMath"); hv.operation = "LENGTH"; hd = hn.nodes.new("ShaderNodeMath"); hd.operation = "DIVIDE"; hd.inputs[1].default_value = R * 4.2
    hi = hn.nodes.new("ShaderNodeMath"); hi.operation = "SUBTRACT"; hi.inputs[0].default_value = 1.0; hp = hn.nodes.new("ShaderNodeMath"); hp.operation = "POWER"; hp.inputs[1].default_value = 3.2
    hn.links.new(htc.outputs["Object"], hv.inputs[0]); hn.links.new(hv.outputs["Value"], hd.inputs[0]); hn.links.new(hd.outputs[0], hi.inputs[1]); hn.links.new(hi.outputs[0], hp.inputs[0])
    hc = hn.nodes.new("ShaderNodeMath"); hc.operation = "MULTIPLY"; hc.inputs[1].default_value = float(os.environ.get("HALO", "0.55")); hn.links.new(hp.outputs[0], hc.inputs[0])
    he.inputs["Color"].default_value = lin("#d23a24"); he.inputs["Strength"].default_value = 3.0
    hn.links.new(hc.outputs[0], hmix.inputs[0]); hn.links.new(ht.outputs[0], hmix.inputs[1]); hn.links.new(he.outputs[0], hmix.inputs[2]); hn.links.new(hmix.outputs[0], ho.inputs["Surface"])
    hm.materials.append(hmat); halo = bpy.data.objects.new("Halo", hm); bpy.context.scene.collection.objects.link(halo); halo.visible_shadow = False
    # moonlight + cold fill
    for loc, col, en, ang in (((0, 0, 0), "#ff4a2a", float(os.environ.get("MOONL", "0.2")), 6.0), ((300, 900, 1200), "#6f86c0", float(os.environ.get("FILL", "0.03")), 25.0)):
        ld = bpy.data.lights.new("L", "SUN"); ld.color = lin(col)[:3]; ld.energy = en; ld.angle = math.radians(ang)
        o = bpy.data.objects.new("L" + ("M" if en > 0.1 else ""), ld); bpy.context.scene.collection.objects.link(o); o.location = V(*loc)
    return ob
def place_moon(loc=None, bl=None):
    """Put the moon (and halo) at site-space loc (default: 13 deg up, 15 m east, 7 km north-west of the tower cluster, i.e. -Z) facing the camera."""
    ob = bpy.data.objects["Moon"]; halo = bpy.data.objects["Halo"]
    ob.location = bl if bl is not None else V(*loc) if loc else V(15, MOON_DIST * math.tan(math.radians(13)), -MOON_DIST)
    cam = bpy.context.scene.camera; d = (cam.location - ob.location).normalized() if cam else Vector((0, -1, 0))
    rot = d.to_track_quat("Z", "Y").to_euler(); ob.rotation_euler = rot; halo.rotation_euler = rot; halo.location = ob.location - d * 80.0
    sun = bpy.data.objects.get("LM")
    if sun: sun.rotation_euler = (-ob.location).to_track_quat("-Z", "Y").to_euler()
def gpu():
    sc = bpy.context.scene; sc.render.engine = "CYCLES"
    pr = bpy.context.preferences.addons["cycles"].preferences
    for t in ("OPTIX", "CUDA"):
        try:
            pr.compute_device_type = t; pr.get_devices(); break
        except Exception: continue
    for d in pr.devices: d.use = d.type != "CPU"
    sc.cycles.device = "GPU"; sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = "OPTIX"
    except Exception: pass
    sc.cycles.max_bounces = 6; sc.cycles.glossy_bounces = 4; sc.cycles.volume_bounces = 1; sc.cycles.transparent_max_bounces = 4
    sc.view_settings.view_transform = os.environ.get("VIEW", "Standard"); sc.view_settings.look = "None"; sc.view_settings.exposure = float(os.environ.get("EXPO", "0.0"))
SHOTCFG = {
 "hero":   dict(cam=(30, 38, 56), tgt=(-10, -3, -250), lens=20),
 "aerial": dict(cam=(140, 230, 760), tgt=(0, 95, -250), lens=26),
 "street": dict(cam=(-15, 3.6, 30), tgt=(10, 45, -300), lens=22),
}
def camera(cfg):
    for o in [o for o in bpy.data.objects if o.type == "CAMERA"]: bpy.data.objects.remove(o)
    cd = bpy.data.cameras.new("Cam"); cd.lens = cfg["lens"]; cd.clip_start = 0.3; cd.clip_end = 30000; cd.sensor_width = 36
    if cfg.get("dof"): cd.dof.use_dof = True; cd.dof.focus_distance = cfg["dof"]; cd.dof.aperture_fstop = 2.8
    o = bpy.data.objects.new("Cam", cd); bpy.context.scene.collection.objects.link(o); o.location = V(*cfg["cam"])
    o.rotation_euler = (V(*cfg["tgt"]) - o.location).to_track_quat("-Z", "Y").to_euler(); bpy.context.scene.camera = o; bpy.context.view_layer.update()
world(); mo = moon(); place_moon(); gpu()
LAMPS = json.load(open(os.path.join(ROOT, "world", "data", "lamps.json")))
def add_screen_lights():
    for o in bpy.data.objects:
        if o.name.startswith("Screen_") and o.type == "MESH":
            me = o.data; c = sum((o.matrix_world @ v.co for v in me.vertices), Vector()) / len(me.vertices); n = (o.matrix_world.to_3x3() @ me.polygons[0].normal).normalized()
            w = max((o.matrix_world @ a.co - o.matrix_world @ b.co).length for a in me.vertices for b in me.vertices)
            ld = bpy.data.lights.new("lamp_scr", "AREA"); ld.color = lin("#7fa8ff")[:3]; ld.energy = float(os.environ.get("SCRW", "2500")); ld.size = w * 0.8; ld.spread = math.radians(140)
            L = bpy.data.objects.new("lamp_scr", ld); bpy.context.scene.collection.objects.link(L); L.location = c + n * 4.0; L.rotation_euler = (-n).to_track_quat("-Z", "Y").to_euler()
def add_lamps(center, radius=140.0, power=float(os.environ.get("LAMPW", "1500"))):
    n = 0
    for x, y, z in LAMPS:
        if (x - center[0]) ** 2 + (z - center[2]) ** 2 > radius ** 2: continue
        ld = bpy.data.lights.new("lamp", "POINT"); ld.color = lin("#ffb870")[:3]; ld.energy = power; ld.shadow_soft_size = 0.25
        o = bpy.data.objects.new("lamp", ld); bpy.context.scene.collection.objects.link(o); o.location = V(x, y - 0.3, z); n += 1
    for (x, y, z, col, en) in ((-14, 12, -10, "#ffc58a", 9000), (16, 12, -12, "#ffc58a", 9000), (-12, 12, 14, "#ffd0a0", 9000), (14, 12, 12, "#ffd0a0", 9000), (0, 14, 0, "#9fb8ff", 5000), (30, 10, 0, "#ff9a70", 4000), (-30, 10, 0, "#ff9a70", 4000)):
        ld = bpy.data.lights.new("lamp_x", "POINT"); ld.color = lin(col)[:3]; ld.energy = en * float(os.environ.get("XL", "1.0")); ld.shadow_soft_size = 1.0
        o = bpy.data.objects.new("lamp_x", ld); bpy.context.scene.collection.objects.link(o); o.location = V(x, y, z)
    return n
def plates():
    far = [o for k, v in GROUPS.items() if k.startswith("outer_") for o in v]
    inner = GROUPS["inner"]
    mid = [o for o in inner if o.name.split(".")[0] in ("Buildings", "Signs", "Props", "Beacons", "Structures", "Rail") or o.name.startswith("Screen_")]
    near = [o for o in inner if o not in mid]
    layers = {"far": far, "mid": mid, "near": near}; allobj = far + mid + near
    sc = bpy.context.scene
    for ar, (w, h, lens) in (("16x9", (1920, 1080, 22)), ("9x16", (1080, 1920, 26))):
        cfg = dict(SHOTCFG["street"]); cfg["lens"] = lens; camera(cfg); sc.render.resolution_x, sc.render.resolution_y = w, h
        print("lamps", add_lamps(cfg["cam"])); add_screen_lights()
        mo.hide_render = True; bpy.data.objects['Halo'].hide_render = True; bpy.data.objects['FogBox'].hide_render = True; sc.render.film_transparent = True; sc.cycles.samples = int(os.environ.get("PSAMP", "96"))
        for name, objs in (layers.items() if not os.environ.get("KEYONLY") else []):
            for o in allobj: o.hide_render = o not in objs
            sc.render.filepath = os.path.join(PLATES, "plate-%s-%s.png" % (name, ar)); sc.render.image_settings.color_mode = "RGBA"; bpy.ops.render.render(write_still=True); print("RENDERED", sc.render.filepath)
        # key art: everything, opaque, moon placed upper-right of the title space, airship above-left of the moon
        for o in allobj: o.hide_render = False
        mo.hide_render = False; bpy.data.objects['Halo'].hide_render = False; bpy.data.objects['FogBox'].hide_render = False; sc.render.film_transparent = False; sc.render.image_settings.color_mode = "RGB"
        from bpy_extras.object_utils import world_to_camera_view
        kc = dict(cfg); kc["tgt"] = (10, 70, -300); camera(kc); cam = sc.camera; fx, fy = (0.60, 0.74) if ar == "16x9" else (0.62, 0.80)
        def ray(nx, ny):
            lens = cam.data.lens; w_, h_ = sc.render.resolution_x, sc.render.resolution_y
            if w_ >= h_: cx = (nx - 0.5) * 2 * 18.0 / lens; cy = (ny - 0.5) * 2 * 18.0 / lens * (h_ / w_)
            else: cy = (ny - 0.5) * 2 * 18.0 / lens; cx = (nx - 0.5) * 2 * 18.0 / lens * (w_ / h_)
            return (cam.matrix_world.to_3x3() @ Vector((cx, cy, -1.0))).normalized()
        place_moon(bl=cam.location + ray(fx, fy) * 7000.0)
        ship = bpy.data.objects.get("AirshipRoot")
        for o in [o for o in bpy.data.objects if o.name.startswith("Airship_")]: bpy.data.objects.remove(o)
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "assets-src", "airship.raw.glb")); new = [o for o in bpy.data.objects if o not in before]
        for o in new:
            o.name = "Airship_" + o.name
            if o.parent is None: o.location = cam.location + ray(fx - 0.19, fy + 0.13) * 1500.0; o.scale = (3.4, 3.4, 3.4); o.rotation_euler = (0, 0, math.radians(-18))
        print("MOON", mo.location, mo.hide_render, cam.location, mo.scale); sc.render.filepath = os.path.join(PLATES, "keyart-%s.png" % ar); bpy.ops.render.render(write_still=True); print("RENDERED", sc.render.filepath)
        for o in new: bpy.data.objects.remove(o)
        place_moon()
if SHOTS == ["plates"]:
    PLATES = os.path.join(ROOT, "assets-src", "plates"); os.makedirs(PLATES, exist_ok=True); plates(); SHOTS = []
for s in SHOTS:
    parts = s.split(":"); name = parts[0]; w, h = (int(v) for v in parts[1].split("x")) if len(parts) > 1 else (1280, 720); samples = int(parts[2]) if len(parts) > 2 else 96
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.cycles.samples = samples
    cfg = dict(SHOTCFG[name.split("_")[0]]); 
    if os.environ.get("CAM"): cfg["cam"] = tuple(float(v) for v in os.environ["CAM"].split(","))
    if os.environ.get("TGT"): cfg["tgt"] = tuple(float(v) for v in os.environ["TGT"].split(","))
    if os.environ.get("LENS"): cfg["lens"] = float(os.environ["LENS"])
    for o in [o for o in bpy.data.objects if o.name.startswith('lamp')]: bpy.data.objects.remove(o)
    print('lamps', add_lamps(cfg['cam'])); add_screen_lights()
    camera(cfg); place_moon(); sc.render.filepath = os.path.join(OUT, name + ".png"); sc.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True); print("RENDERED", sc.render.filepath)
if os.environ.get("DBG"):
    dg = bpy.context.evaluated_depsgraph_get()
    def hit(pos, tgt):
        o = V(*pos); d = (V(*tgt) - o).normalized(); r = bpy.context.scene.ray_cast(dg, o, d); return round((r[1] - o).length) if r[0] else 9999
    for y in (3.0, 105.0):
        for z in (30, 60, 100, 150, 250, 400):
            print("SCAN y=%d z=%d:" % (y, z), [hit((x, y, z), (x * 0.3, y + 4, -400)) for x in range(-60, 61, 15)])
if os.environ.get("DBG2"):
    dg = bpy.context.evaluated_depsgraph_get(); tgt = V(5, 1.0, 0)
    for y in (22, 35, 50, 70):
        for z in (50, 80, 110, 150, 200):
            row = ""
            for x in range(-120, 121, 15):
                o = V(x, y, z); d = tgt - o; L = d.length; r = bpy.context.scene.ray_cast(dg, o, d.normalized()); 
                inside = bpy.context.scene.ray_cast(dg, o, Vector((0, 0, 1)))[0] and False
                row += "." if (not r[0] or (r[1] - o).length > L - 6) else "#"
            print("VIS y=%d z=%d %s" % (y, z, row))

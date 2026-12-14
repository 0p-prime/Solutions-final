"""Render the source passes for the illustrated card art (docs/02, Playing cards).

Original work: every picture is a render of the site's own 3D world (the samurai, the
katana, the crossing, the airship, the card, the red moon), then turned into an
engraving by scripts/cards/engrave_card_art.py. Nothing is traced from any reference.

  blender -b -P scripts/cards/render_card_art.py -- <outdir> <shot,shot,...|all> [scale]

For every shot it writes four passes, all from the same camera:
  <shot>_lum.png  the scene lit for print: hard key light, cast shadows, weak fill. Its
                  luminance decides how dense the engraved lines are.
  <shot>_pos.npy  world position (float16 numpy, converted from EXR in Blender). Hatch lines are isolines of this, so they wrap
                  around the forms like a hand-cut engraving instead of lying flat.
  <shot>_nrm.npy  world normal (float16 numpy), for contour lines where the surface turns.
  <shot>_id.png   flat colour per part: red = lacquer red / silk / the moon,
                  gold = gilded fittings, white = everything else, black = empty sky.
Court plates (k_, q_, j_) are 72:112, the card's art panel; number plates (n<rank>_) are
the scene window inside the engraved frame (632:912).
"""
import bpy, os, sys, math
from math import radians, pi
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MODELS = os.path.join(ROOT, "public", "models")
HERO = os.path.join(ROOT, "assets-src", "samurai_v2_hero.blend")
sys.path.insert(0, os.path.join(ROOT, "scripts", "blender"))

args = sys.argv[sys.argv.index("--") + 1:]
OUTDIR = args[0]
SCALE = float(args[2]) if len(args) > 2 else 1.0
# Panel aspects (the card face, docs/02): court plates fill the 72 x 112 art panel; number
# plates are set inside an engraved frame, so their scene is a little wider.
COURT_ASPECT = 72 / 112
NUMBER_ASPECT = 632 / 912
W, H = int(720 * SCALE), int(1120 * SCALE)


def set_size(shot):
    global W, H
    a = NUMBER_ASPECT if shot.startswith("n") else COURT_ASPECT
    W, H = int(720 * SCALE), int(round(720 * SCALE / a))

# material name -> accent class
RED = {"S_silk_red", "S_scarf", "KatanaSageo", "CardBack", "CardFront", "SignalRed", "MoonRed"}
GOLD = {"S_gold_aged", "KatanaGold", "Beacon", "AirshipTrim", "KatanaWrapGold"}


# ---------------------------------------------------------------- scene helpers
def open_hero(pose="rest"):
    bpy.ops.wm.open_mainfile(filepath=HERO)
    for o in list(bpy.data.objects):
        if o.name.startswith("Web_armour"):
            bpy.data.objects.remove(o, do_unlink=True)
    for o in bpy.data.objects:
        if o.type == "LIGHT" or o.type == "CAMERA":
            bpy.data.objects.remove(o, do_unlink=True)
    if pose != "rest":
        import samurai_v2_poses as PS
        PS.apply_pose(bpy.data.objects["Armature"], pose)
        bpy.context.view_layer.update()


def empty_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_glb(rel, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, rel))
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    for r in roots:
        r.location = Vector(loc) + r.location
        r.rotation_euler = rot
        r.scale = r.scale * scale  # quantized GLBs carry their dequantising scale here
    bpy.context.view_layer.update()
    return new


def moon_disk(loc, radius, facing):
    """The red moon: a flat disk facing the camera (accent class red), mottled like maria
    and craters so the engraving has something to cut."""
    bpy.ops.mesh.primitive_circle_add(vertices=128, fill_type="NGON", radius=radius, location=loc)
    o = bpy.context.object
    o.rotation_euler = (Vector(facing) - Vector(loc)).to_track_quat("Z", "Y").to_euler()
    m = bpy.data.materials.new("MoonRed")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 2.6 / radius  # object space is metres
    nz.inputs["Detail"].default_value = 6
    nz.inputs["Roughness"].default_value = 0.45
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.40
    ramp.color_ramp.elements[0].color = (0.30, 0.30, 0.30, 1)
    ramp.color_ramp.elements[1].position = 0.60
    ramp.color_ramp.elements[1].color = (0.95, 0.95, 0.95, 1)
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Emission Strength"].default_value = 0.9
    o.data.materials.append(m)
    return o


def ground(size=60, col=(0.1, 0.1, 0.1)):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0))
    g = bpy.context.object
    m = bpy.data.materials.new("Ground")
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*col, 1)
    g.data.materials.append(m)
    return g


def city(far=True):
    """The crossing. The site's copies are meshopt-compressed, which Blender's importer
    cannot decode, so this reads the uncompressed builds of the same chunk (world/)."""
    src = os.path.join(ROOT, "world", "data", "glb")
    import_glb(os.path.join(src, "crossing.glb"))
    if far:
        import_glb(os.path.join(src, "crossing_far.glb"))


def camera(loc, target, lens=50, roll=0.0):
    cd = bpy.data.cameras.new("cam")
    cd.lens = lens
    cd.sensor_fit = "VERTICAL"
    cd.sensor_height = 24
    cd.clip_start = 0.01
    cd.clip_end = 5000
    o = bpy.data.objects.new("cam", cd)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    q = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y")
    o.rotation_euler = q.to_euler()
    o.rotation_euler.rotate_axis("Z", radians(roll))
    bpy.context.scene.camera = o
    return o


def sun(direction_to, energy=4.0, angle=1.5):
    ld = bpy.data.lights.new("key", "SUN")
    ld.energy = energy
    ld.angle = radians(angle)
    o = bpy.data.objects.new("key", ld)
    bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = (-Vector(direction_to)).to_track_quat("Z", "Y").to_euler()
    return o


def area(loc, target, energy, size=2.0):
    ld = bpy.data.lights.new("fill", "AREA")
    ld.energy = energy
    ld.size = size
    o = bpy.data.objects.new("fill", ld)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def world(strength=0.08):
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (1, 1, 1, 1)
    bg.inputs["Strength"].default_value = strength
    bpy.context.scene.world = w


# ---------------------------------------------------------------- passes
def _emission_mat(name, build):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    build(nt, em)
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def _geo_mat(name, socket):
    def build(nt, em):
        g = nt.nodes.new("ShaderNodeNewGeometry")
        nt.links.new(g.outputs[socket], em.inputs["Color"])
    return _emission_mat(name, build)


def _flat_mat(name, rgb):
    def build(nt, em):
        em.inputs["Color"].default_value = (*rgb, 1)
    return _emission_mat(name, build)


def _swap_all(fn):
    """Replace every material slot by fn(original_material_name)."""
    saved = {}
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or not o.data:
            continue
        saved[o.name] = [s.material for s in o.material_slots]
        if not o.material_slots:
            o.data.materials.append(None)
        for s in o.material_slots:
            s.link = "OBJECT"
            s.material = fn(s.material.name if s.material else "")
    return saved


def _restore(saved):
    for name, mats in saved.items():
        o = bpy.data.objects[name]
        for s, m in zip(o.material_slots, mats):
            s.material = m
            s.link = "OBJECT"


GREY_MIX = 0.62  # how far base colours move toward grey in the luminance pass


def _grey_materials():
    """Insert a mix toward mid grey before every Principled base colour; returns undo info."""
    undo = []
    for m in bpy.data.materials:
        if not m.use_nodes or not m.node_tree:
            continue
        nt = m.node_tree
        for b in [n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"]:
            sock = b.inputs["Base Color"]
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            # the airship is painted near-black: lift it further or it prints as a blot
            mix.inputs["Factor"].default_value = 0.88 if m.name.startswith("Airship") else GREY_MIX
            mix.inputs[7].default_value = (0.42, 0.42, 0.42, 1)  # B
            if sock.is_linked:
                src = sock.links[0].from_socket
                nt.links.new(src, mix.inputs[6])  # A
            else:
                mix.inputs[6].default_value = sock.default_value
            nt.links.new(mix.outputs[2], sock)
            undo.append((m, b, mix, sock.default_value[:]))
            # the airship's metal skin only mirrors the black sky: print it as painted
            if m.name.startswith("Airship") and not b.inputs["Metallic"].is_linked:
                b.inputs["Metallic"].default_value = 0.0
    return undo


def _ungrey(undo):
    for m, b, mix, val in undo:
        nt = m.node_tree
        src = mix.inputs[6].links[0].from_socket if mix.inputs[6].is_linked else None
        nt.nodes.remove(mix)
        if src is not None:
            nt.links.new(src, b.inputs["Base Color"])
        else:
            b.inputs["Base Color"].default_value = val


def _exr_to_npy(path):
    """Float passes go to .npy (rows top-down, float16 RGB) so plain numpy can read them."""
    import numpy as np
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[::-1, :, :3].astype(np.float16)
    np.save(path[:-4] + ".npy", a)
    bpy.data.images.remove(img)
    os.remove(path)


def render_passes(shot):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    try:
        sc.eevee.taa_render_samples = 16
        sc.eevee.use_shadows = True
    except Exception:
        pass
    base = os.path.join(OUTDIR, shot)

    # 1. luminance: the scene's own materials, base colours pulled toward mid grey so the
    #    form is carried by the light (black lacquer would otherwise print as one blot)
    _greyed = _grey_materials()
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "16"
    sc.render.filepath = base + "_lum.png"
    bpy.ops.render.render(write_still=True)
    _ungrey(_greyed)

    # 2./3. position and normal (float)
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "32"
    pos = _geo_mat("P_pos", "Position")
    saved = _swap_all(lambda n: pos)
    sc.render.filepath = base + "_pos.exr"
    bpy.ops.render.render(write_still=True)
    _restore(saved)
    _exr_to_npy(base + "_pos.exr")
    nrm = _geo_mat("P_nrm", "Normal")
    saved = _swap_all(lambda n: nrm)
    sc.render.filepath = base + "_nrm.exr"
    bpy.ops.render.render(write_still=True)
    _restore(saved)
    _exr_to_npy(base + "_nrm.exr")

    # 4. accent ids (flat colours, no lights involved)
    red = _flat_mat("P_red", (1, 0, 0))
    gold = _flat_mat("P_gold", (1, 1, 0))
    white = _flat_mat("P_white", (1, 1, 1))
    saved = _swap_all(lambda n: red if n.split(".")[0] in RED else gold if n.split(".")[0] in GOLD else white)
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_depth = "8"
    sc.render.filepath = base + "_id.png"
    bpy.ops.render.render(write_still=True)
    _restore(saved)
    print("PASSES", shot)


# ---------------------------------------------------------------- shots
# Every shot builds its own scene. Blender space (z up); the city's crossing is at the
# origin and the intro looks down +Y toward the towers (the city chunk is cut to that).
def hero_light(key=(0.6, 0.8, -0.5), rim=((1.6, 1.2, 2.0), 160), fill=30):
    world(0.06)
    sun(key, 4.0)
    area(rim[0], (0, 0, 1.4), rim[1], 1.5)
    area((-1.8, -1.6, 1.5), (0, 0, 1.4), fill, 3.0)
    area((0.2, -1.4, 1.0), (0, 0, 1.55), 12, 1.0)  # low front fill: lets the mask read


def city_light(key=(0.5, 0.7, -0.35)):
    world(0.45)  # enough sky light that shaded walls hatch instead of printing solid
    sun(key, 3.5, 1.0)


def shot_k_spades():
    """King of spades: helmet and mask, three-quarter from the right, the crest as crown."""
    open_hero("idle")
    hero_light()
    camera((0.58, -1.44, 1.64), (0.0, -0.05, 1.62), 50, roll=-2)


def shot_k_hearts():
    """King of hearts: the helmet in profile against the red moon."""
    open_hero("idle")
    hero_light(key=(-0.3, 0.9, -0.4), rim=((-1.5, 1.4, 2.2), 200))
    moon_disk((-6.2, 0.45, 2.05), 1.35, (1.55, -0.15, 1.65))
    camera((1.55, -0.15, 1.65), (0.0, -0.03, 1.62), 50, roll=1)


def shot_k_diamonds():
    """King of diamonds: from below, the crest towering, the mask looking down."""
    open_hero("idle")
    hero_light(key=(0.2, 0.9, -0.6), rim=((-1.2, 1.6, 2.4), 180))
    camera((-0.45, -1.15, 1.15), (0.0, -0.05, 1.66), 44, roll=3)


def shot_k_clubs():
    """King of clubs: straight on, symmetrical, like a court card's frontal king."""
    open_hero("idle")
    hero_light(key=(0.45, 0.85, -0.45), rim=((1.6, 1.2, 2.0), 140))
    camera((0.0, -1.6, 1.66), (0.0, 0.0, 1.62), 50, roll=0)


def shot_q_spades():
    """Queen of spades: the mask and the brim of the helmet, very close, from the left."""
    open_hero("idle")
    hero_light(key=(-0.5, 0.8, -0.5), rim=((1.6, 1.0, 2.0), 160))
    camera((-0.4, -0.86, 1.52), (0.0, -0.05, 1.5), 50, roll=2)


def shot_q_hearts():
    """Queen of hearts: drawing the blade, chest up, the red moon behind."""
    open_hero("draw")
    hero_light(key=(0.5, 0.7, -0.6), rim=((-1.6, 1.8, 2.0), 260))
    moon_disk((-3.2, 9.0, 3.6), 2.6, (0.95, -1.75, 1.35))
    camera((0.95, -1.75, 1.3), (0.0, 0.0, 1.42), 44, roll=-1)


def shot_q_diamonds():
    """Queen of diamonds: the standoff, three-quarter from the left, the armour lacing."""
    open_hero("standoff")
    hero_light(key=(0.7, 0.6, -0.5), rim=((1.8, 1.0, 2.0), 180))
    camera((-1.0, -1.45, 1.4), (0.0, 0.0, 1.4), 50, roll=-2)


def shot_q_clubs():
    """Queen of clubs: from behind the right shoulder, the neck guard and the scarf."""
    open_hero("idle")
    hero_light(key=(-0.6, 0.7, -0.5), rim=((-1.8, -1.0, 2.0), 180))
    camera((1.25, 0.75, 1.62), (0.0, 0.0, 1.5), 50, roll=2)


def katana_only(sheath=False):
    import_glb("katana_v2.glb")
    for o in bpy.data.objects:
        if o.name.startswith("Sheath"):
            o.hide_render = not sheath


def shot_j_spades():
    """Jack of spades: the katana, tsuba and hilt close, laid on the diagonal."""
    empty_scene()
    katana_only()
    world(0.08)
    sun((0.4, 0.6, -0.7), 4.0, 2.0)
    area((-0.6, 0.6, 0.5), (0, 0, 0.05), 40, 0.6)
    camera((0.34, -0.42, 0.10), (-0.01, 0.0, 0.06), 46, roll=38)


def shot_j_hearts():
    """Jack of hearts: the blade's point crossing the red moon."""
    empty_scene()
    katana_only()
    world(0.08)
    sun((0.5, 0.5, -0.6), 4.0, 2.0)
    area((-0.4, -0.5, 0.9), (0, 0, 0.6), 30, 0.5)
    moon_disk((-0.6, 3.0, 0.73), 0.62, (0.45, -1.5, 0.46))  # on the line of sight
    camera((0.45, -1.5, 0.46), (0.1, 0.0, 0.55), 50, roll=-14)


def shot_j_diamonds():
    """Jack of diamonds: the tsuba and the collar, close."""
    empty_scene()
    katana_only()
    world(0.08)
    sun((0.4, 0.7, -0.6), 4.0, 2.0)
    area((-0.3, -0.3, 0.3), (0, 0, 0), 20, 0.3)
    camera((0.20, -0.24, 0.10), (-0.01, 0.0, -0.01), 50, roll=20)


def shot_j_clubs():
    """Jack of clubs: the hand resting on the hilt at the hip."""
    open_hero("idle")
    hero_light(key=(0.5, 0.8, -0.6), rim=((1.5, 1.2, 1.6), 140))
    camera((0.75, -1.05, 1.08), (0.12, -0.05, 0.98), 44, roll=-6)


def shot_n10_spades():
    """Ten of spades: the empty street running into the crossing."""
    empty_scene()
    city()
    city_light((0.65, 0.5, -0.3))
    moon_disk((120, 1500, 330), 170, (30, -56, 38))
    camera((30, -56, 38), (-10, 250, 10), 40, roll=0)  # the intro's own hero view


def shot_n10_hearts():
    """Ten of hearts: the red moon over the rooftops."""
    empty_scene()
    city()
    city_light((0.5, 0.6, -0.4))
    moon_disk((260, 1700, 420), 300, (40, -150, 160))
    camera((40, -150, 160), (150, 900, 260), 34, roll=0)


def shot_n10_diamonds():
    """Ten of diamonds: the drawn blade across the panel."""
    empty_scene()
    import_glb("katana_v2.glb")
    for o in bpy.data.objects:
        if o.name.startswith("Sheath"):
            o.hide_render = True
    world(0.08)
    sun((0.3, 0.7, -0.6), 4.0, 2.0)
    area((-0.6, 0.6, 0.6), (0, 0, 0.2), 60, 0.8)
    camera((0.55, -1.25, 0.22), (-0.04, 0.0, 0.2), 38, roll=-32)


def shot_n10_clubs():
    """Ten of clubs: the samurai from behind, facing the towers (the intro's end)."""
    open_hero("idle")
    city()
    world(0.45)
    sun((0.45, 0.55, -0.5), 3.5, 1.0)
    camera((0.55, -3.3, 1.05), (-0.6, 60, 13.0), 34, roll=0)


def shot_n9_spades():
    """Nine of spades: the samurai drawing, from behind, the towers ahead."""
    open_hero("draw")
    city()
    world(0.45)
    sun((0.5, 0.45, -0.55), 3.5, 1.0)
    area((1.5, 2.0, 2.0), (0, 0, 1.3), 160, 1.5)
    camera((-0.5, -3.4, 0.6), (0.25, 6, 2.2), 34, roll=-2)


def shot_n9_hearts():
    """Nine of hearts: the card on the tower, the red moon behind it."""
    empty_scene()
    city()
    import_glb("card.glb", loc=(0, 95, 33), rot=(0, 0, radians(172)), scale=11)  # back (red) to the street
    city_light((0.55, 0.65, -0.4))
    moon_disk((-120, 1400, 820), 230, (-6, -9, 1.7))
    camera((-6, -9, 1.7), (0, 95, 40), 34, roll=-1)


def shot_n9_diamonds():
    """Nine of diamonds: the airship from below, alone in the sky."""
    empty_scene()
    import_glb("airship.glb", rot=(0, 0, radians(-35)))
    world(0.35)
    sun((0.3, 0.6, -0.75), 3.0, 1.0)
    sun((-0.4, 0.5, 0.75), 3.2, 3.0)  # light off the city below, so the hull is not a blot
    camera((105, -185, -70), (-14, 0, -8), 38, roll=-8)


def shot_n9_clubs():
    """Nine of clubs: street level, the towers ahead (the intro's low pass)."""
    empty_scene()
    city()
    city_light((0.6, 0.55, -0.4))
    moon_disk((-120, 1400, 560), 170, (-12, -30, 4))
    camera((-12, -30, 4), (5, 300, 35), 36, roll=0)


def shot_n8_diamonds():
    """Eight of diamonds: the airship over the towers."""
    empty_scene()
    city()
    import_glb("airship.glb", loc=(-118, 470, 372), rot=(0, 0, radians(-24)), scale=1.4)
    city_light((0.5, 0.6, -0.45))
    camera((10, -12, 1.8), (-55, 500, 262), 32, roll=-1)


def shot_n7_diamonds():
    """Seven of diamonds: the helmet's crescent crest, close, from below."""
    open_hero("idle")
    hero_light(key=(0.4, 0.8, -0.5), rim=((-1.2, 1.4, 2.4), 200))
    camera((0.3, -1.25, 1.6), (0.0, -0.05, 1.86), 46, roll=4)


def shot_n6_diamonds():
    """Six of diamonds: the card on the tower and the airship beyond, from a rooftop."""
    empty_scene()
    city()
    import_glb("card.glb", loc=(0, 95, 33), rot=(0, 0, radians(160)), scale=11)
    import_glb("airship.glb", loc=(60, 380, 150), rot=(0, 0, radians(20)), scale=1.4)
    city_light((0.5, 0.6, -0.45))
    camera((-40, -50, 40), (10, 150, 55), 36, roll=1)


SHOTS = {
    "k_spades": shot_k_spades,
    "k_hearts": shot_k_hearts,
    "k_diamonds": shot_k_diamonds,
    "k_clubs": shot_k_clubs,
    "q_spades": shot_q_spades,
    "q_hearts": shot_q_hearts,
    "q_diamonds": shot_q_diamonds,
    "q_clubs": shot_q_clubs,
    "j_spades": shot_j_spades,
    "j_hearts": shot_j_hearts,
    "j_diamonds": shot_j_diamonds,
    "j_clubs": shot_j_clubs,
    "n10_spades": shot_n10_spades,
    "n10_hearts": shot_n10_hearts,
    "n10_diamonds": shot_n10_diamonds,
    "n10_clubs": shot_n10_clubs,
    "n9_spades": shot_n9_spades,
    "n9_hearts": shot_n9_hearts,
    "n9_diamonds": shot_n9_diamonds,
    "n9_clubs": shot_n9_clubs,
    "n8_diamonds": shot_n8_diamonds,
    "n7_diamonds": shot_n7_diamonds,
    "n6_diamonds": shot_n6_diamonds,
}

if __name__ == "__main__":
    names = list(SHOTS) if args[1] == "all" else args[1].split(",")
    os.makedirs(OUTDIR, exist_ok=True)
    for n in names:
        set_size(n)
        SHOTS[n]()
        render_passes(n)

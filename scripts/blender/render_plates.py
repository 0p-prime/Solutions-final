"""Render the lite-tier plates, cut-outs and key art to assets-src/plates/*.png.
Then run scripts/blender/plates_to_webp.sh to produce public/images/intro/*.webp.
usage: blender -b --factory-startup -P render_plates.py -- [city|models|all]"""
import sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import *

OUT = os.path.join(SRC_DIR, "plates")
os.makedirs(OUT, exist_ok=True)
which = [a for a in sys.argv[sys.argv.index("--") + 1:]] if "--" in sys.argv else ["all"]
which = which or ["all"]


def open_asset(name):
    bpy.ops.wm.open_mainfile(filepath=os.path.join(SRC_DIR, name + ".blend"))


def clear_extras():
    for o in list(bpy.data.objects):
        if o.type in ("LIGHT", "CAMERA"):
            bpy.data.objects.remove(o)


def finish(path):
    render_to(os.path.join(OUT, path))


# ------------------------------------------------------------------ city plates + key art
def load_airship(loc):
    path = os.path.join(SRC_DIR, "airship.blend")
    with bpy.data.libraries.load(path) as (src, dst):
        dst.objects = [n for n in src.objects]
    out = []
    for o in dst.objects:
        if o is None:
            continue
        bpy.context.scene.collection.objects.link(o)
        o.location = V(*loc)
        o.rotation_euler.z = math.radians(-18)
        out.append(o)
    return out


def city_jobs():
    open_asset("city")
    clear_extras()
    objs = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    night_world(fog=0.0)
    moon = add_moon()
    night_lights()
    layers = {"far": ("CityFar", "Landmark"), "mid": ("CityMid", "Neon"), "near": ("CityNear", "Road")}
    for ar, (w, h, lens) in (("16x9", (1920, 1080, 20)), ("9x16", (1080, 1920, 28.3))):
        for o in list(bpy.data.objects):
            if o.type == "CAMERA":
                bpy.data.objects.remove(o)
        add_camera((0, 6, 40), (0, 40, -400), lens, clip=(0.5, 6000))
        setup_render(w, h, 32, transparent=True)
        moon.hide_render = True
        for layer, names in layers.items():
            for n, o in objs.items():
                o.hide_render = n not in names
            finish("plate-%s-%s.png" % (layer, ar))
        # key art: everything, opaque, with the moon and the airship above-left of it
        for o in objs.values():
            o.hide_render = False
        ship = load_airship((-98, 261, -700) if ar == "16x9" else (-98, 318, -700))
        moon.hide_render = False
        setup_render(w, h, 48, transparent=False)
        finish("keyart-%s.png" % ar)
        for o in ship:
            bpy.data.objects.remove(o)


# ------------------------------------------------------------------ cut-out lighting rig
def rim_rig(scale=1.0, tgt=(0, 0, 0)):
    night_world(top="#0a0c14", mid="#2a0f14", horizon="#5a1c14")
    for loc, col, en, size in (((-3, 2, -3), "#ff5a2a", 1500, 3), ((4, 3, -2), "#ffb04a", 900, 3),
                               ((2, 1, 5), "#8aa0d0", 350, 6), ((-4, 3, 3), "#ff3a3a", 250, 4)):
        add_light("AREA", tuple(c * scale for c in loc), col, en * scale * scale, size * scale, tgt)


def hide_all_but(names):
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.hide_render = o.name not in names


def model_jobs():
    # ---- katana (drawn blade, diagonal)
    open_asset("katana")
    clear_extras()
    setup_render(1600, 900, 48, transparent=True)
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.rotation_euler.y = math.radians(-50)
    hide_all_but({"Blade", "Habaki", "Tsuba", "Handle", "Pommel"})
    rim_rig(1.0, (-0.12, 0.12, 0))
    add_camera((0.30, 0.3, 1.95), (-0.12, 0.12, 0.0), 50)
    finish("katana.png")

    # ---- card halves, orthographic, same frame for both
    open_asset("card")
    clear_extras()
    W, H = 1024, 1434
    # procedural face: ink, gold frame, red moon disc
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    img = np.zeros((H, W, 4), np.float32)
    img[..., :3] = (0.075, 0.085, 0.11)
    img[..., 3] = 1
    def rect_line(m, inset, thick, col):
        x0, y0, x1, y1 = inset, inset, W - inset, H - inset
        edge = ((np.abs(xx - x0) < thick) | (np.abs(xx - x1) < thick)) & (yy > y0 - thick) & (yy < y1 + thick)
        edge |= ((np.abs(yy - y0) < thick) | (np.abs(yy - y1) < thick)) & (xx > x0 - thick) & (xx < x1 + thick)
        m[edge, :3] = col
    gold = (0.55, 0.36, 0.12)
    rect_line(img, 54, 4, gold)
    rect_line(img, 78, 2, gold)
    cx, cy = W / 2, H / 2
    r = np.hypot(xx - cx, yy - cy)
    img[r < 250, :3] = (0.62, 0.05, 0.12)
    img[(r > 262) & (r < 270), :3] = gold
    # corner diamonds
    for (px, py) in ((130, 150), (W - 130, 150), (130, H - 150), (W - 130, H - 150)):
        img[(np.abs(xx - px) + np.abs(yy - py)) < 34, :3] = gold
    im = bpy.data.images.new("CardFace", W, H)
    im.pixels.foreach_set(np.flipud(img).ravel())
    front = bpy.data.materials["CardFront"]
    nt = front.node_tree
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = im
    nt.links.new(tex.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    rim_rig(1.6, (0, 0, 0))
    cd = bpy.data.cameras.new("OrthoCam")
    cd.type = "ORTHO"
    cd.ortho_scale = 3.7
    cam = bpy.data.objects.new("Cam", cd)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = V(0, 0, 12)
    look_at(cam, (0, 0, 0))
    bpy.context.scene.camera = cam
    setup_render(800, 1120, 48, transparent=True)
    for nm, fn in (("CardLeft", "card-left.png"), ("CardRight", "card-right.png")):
        hide_all_but({nm})
        finish(fn)

    # ---- samurai silhouette
    open_asset("samurai")
    clear_extras()
    setup_render(900, 1500, 48, transparent=True)
    rim_rig(1.5, (0, 0.9, 0))
    add_camera((2.4, 1.2, 5.6), (0.05, 0.92, 0), 50)
    finish("samurai.png")

    # ---- airship 3/4
    open_asset("airship")
    clear_extras()
    setup_render(1600, 640, 48, transparent=True)
    night_world(top="#05060a", mid="#240a10", horizon="#6a1612")
    for loc, col, en, size in (((-60, 70, -140), "#ff4a26", 5200000, 60), ((90, 50, -120), "#c8182a", 2400000, 50),
                               ((60, -30, 160), "#6a7ca8", 200000, 120)):
        add_light("AREA", loc, col, en, size, (0, -2, 0))
    add_camera((90, -18, 120), (-2, -3, 0), 50)
    finish("airship.png")


if "city" in which or "all" in which:
    city_jobs()
if "models" in which or "all" in which:
    model_jobs()

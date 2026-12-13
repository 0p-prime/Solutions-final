"""Samurai v2 animation: an iaido draw (nukitsuke) and resheath (noto) driven by the sword's path.

  blender -b --factory-startup -P scripts/blender/samurai_v2_anim.py -- [--render OUTDIR] [--no-export]

Reads assets-src/samurai_v2_web.blend (the rig). Writes assets-src/samurai_v2_anim.raw.glb: the
armature only (no meshes) with clips Idle_Wind, Standoff, Draw, Sheathe and two control bones:

  SwordCtrl  child of pelvis; the blade assembly (blade, habaki, tsuba, handle, pommel) rides it
  SayaCtrl   child of pelvis; the scabbard rides it

Both rest exactly on KatanaAttach (origin = tsuba / scabbard mouth, +Y = blade direction,
+X = edge). The web app puts the katana's parts on these bones, so the blade can only leave and
enter through the scabbard mouth, and the hands are posed from the sword, not the other way round.

Technique (what any iaido draw video shows; seitei-style):
  Draw     koiguchi no kirikata (left thumb frees the guard), nukitsuke: the right hand draws the
           hilt forward while the left hand pulls the scabbard back and turns it edge-outward
           (saya-biki); the blade stays on the scabbard axis until the tip clears the mouth, then
           sweeps around the outside of the left side into a horizontal cut; zanshin.
  Sheathe  chiburi (a sharp flick to the right), noto: the back of the blade is laid on the left
           hand at the scabbard mouth, slides across it until the tip finds the mouth, drops in
           and is pushed home while the left hand brings the scabbard onto it and turns it back
           edge-up; the guard seats.
Legs and hips hold the Standoff stance in every clip (the site layers the legs from Standoff).
"""
import bpy, os, sys, math
from math import radians, pi, sin, cos
from mathutils import Vector, Matrix, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import samurai_v2_poses as PS

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
BLEND = os.path.join(ROOT, "assets-src", "samurai_v2_web.blend")
OUT = os.path.join(ROOT, "assets-src", "samurai_v2_anim.raw.glb")
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
RENDER = argv[argv.index("--render") + 1] if "--render" in argv else None
EXPORT = "--no-export" not in argv

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
scene.render.fps = 30
rig = bpy.data.objects["Armature"]
att = bpy.data.objects["KatanaAttach"]
# keep only the web asset (as samurai_v2_export.py does): rig, attach empty, Web_* LOD meshes
for o in list(bpy.data.objects):
    if o.name in ("Armature", "KatanaAttach") or o.name.startswith("Web"):
        continue
    bpy.data.objects.remove(o)
for o in bpy.data.objects:
    o.hide_viewport = o.hide_render = False
    o.hide_set(False)

# katana dimensions in its own frame (tsuba at 0, +Y toward the tip), from katana_v2.raw.glb
BLADE = 0.691          # tsuba -> kissaki
GRIP = 0.085           # tsuba -> right-hand grip centre on the tsuka
POMMEL = 0.278
SAYA = 0.711
MOUTH = 0.004          # scabbard mouth sits right at the guard

# ------------------------------------------------------------ rest frame of the sheathed sword
# KatanaAttach is bone-parented to pelvis; its world matrix here is the bind pose.
bpy.context.view_layer.update()
M_ATT_BIND = att.matrix_world.copy()
PELVIS_BIND = (rig.matrix_world @ rig.pose.bones["pelvis"].matrix).copy()


def frame(o, a, e):
    """4x4 with +Y = a (blade), +X = e (edge, made orthogonal), origin o."""
    a = Vector(a).normalized()
    e = (Vector(e) - a * Vector(e).dot(a)).normalized()
    z = e.cross(a)
    return Matrix(((e.x, a.x, z.x, o[0]), (e.y, a.y, z.y, o[1]), (e.z, a.z, z.z, o[2]), (0, 0, 0, 1)))


def axes(M):
    return M.translation.copy(), Vector(M.col[1][:3]).normalized(), Vector(M.col[0][:3]).normalized()


def roll(e, a, ang):
    """Rotate edge e about blade axis a by ang (positive turns the edge outward, his left)."""
    q = Quaternion(a.normalized(), ang)
    return q @ e


def slerp_v(a, b, t):
    return Quaternion((1, 0, 0, 0)).slerp(a.rotation_difference(b), t) @ a


def lerp(a, b, t):
    return a + (b - a) * t


def sstep(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def seg(u, a, b):
    return min(max((u - a) / (b - a), 0.0), 1.0)


# ------------------------------------------------------------ control bones
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
eb = rig.data.edit_bones
o, a, e = axes(M_ATT_BIND)
for nm in ("SwordCtrl", "SayaCtrl"):
    b = eb.new(nm)
    b.head = o
    b.tail = o + a * 0.12
    b.align_roll(e.cross(a))   # bone Z = X x Y, so bone X = edge
    b.parent = eb["pelvis"]
    b.use_deform = False
bpy.ops.object.mode_set(mode="OBJECT")

# ------------------------------------------------------------ body parameters
idle = PS.pose_params("idle")
stand = PS.pose_params("standoff")
LEGS = ("pelvis", "pelvis_yaw", "footL", "footR", "yawL", "yawR", "kneeL", "kneeR")


def body(upper, **over):
    p = dict(upper)
    for k in LEGS:
        p[k] = stand[k]
    p.update(over)
    return p


def mix(a, b, t):
    out = {}
    for k in a:
        va, vb = a[k], b[k]
        if va is None or vb is None:
            out[k] = vb if t >= 0.5 else va
        elif isinstance(va, (int, float)):
            out[k] = va + (vb - va) * t
        else:
            out[k] = tuple(Vector(va).lerp(Vector(vb), t)) if not isinstance(va, Vector) else Vector(va).lerp(Vector(vb), t)
    return out


UP_IDLE = body(idle)
UP_DRAW = body(idle, twist=34.0, lean=9.0, side=3.0, head_yaw=-26.0, head_pitch=1.0)
UP_CUT = body(idle, twist=22.0, lean=7.0, side=1.0, head_yaw=-16.0, head_pitch=0.0)
UP_CHIBURI = body(idle, twist=12.0, lean=6.0, side=-1.0, head_yaw=-8.0)
UP_NOTO = body(idle, twist=24.0, lean=8.0, side=2.0, head_yaw=-20.0, head_pitch=3.0)

# apply once to get the posed rest frame of the sheathed sword (hips in the standoff stance)
PS.apply_pose(rig, UP_IDLE)
PELVIS_NOW = rig.matrix_world @ rig.pose.bones["pelvis"].matrix
M_REST = PELVIS_NOW @ PELVIS_BIND.inverted() @ M_ATT_BIND
K0, A0, E0 = axes(M_REST)
print("REST tsuba", [round(v, 3) for v in K0], "blade", [round(v, 3) for v in A0], "edge", [round(v, 3) for v in E0])


def shoulder_r():
    return PS.head(rig, "upperarm_r")


# ------------------------------------------------------------ hand targets from the sword
def hands(p, sword, saya, grip_r=True, left="saya", contact=None):
    """Fill wristR/fingR from the sword grip and wristL/fingL from the scabbard mouth."""
    t, a, e = axes(sword)
    P = t - a * GRIP
    h = -a
    f = (e.cross(h) * 0.95 - e * 0.30).normalized()
    if grip_r:
        p["wristR"] = P - f * 0.05
        p["fingR"] = tuple(f)
        p["curlR"] = 1.0
    k, sa, se = axes(saya)
    Q = k + sa * 0.06
    fl = (se.cross(sa) * 0.95 - se * 0.30).normalized()
    p["wristL"] = Q - fl * 0.07 + se * 0.03
    p["fingL"] = tuple(fl)
    p["curlL"] = 0.9
    return p


# ------------------------------------------------------------ the draw (nukitsuke), 40 frames
PULL = Vector((0.035, 0.17, 0.0))     # saya-biki: the mouth goes back along the hip
ROLL_OUT = radians(80)                 # scabbard turned edge-outward for the horizontal cut


def release_pose():
    """Blade axis and hand at the instant the tip clears the mouth: hand forward, reachable."""
    K = K0 + PULL
    PS.apply_pose(rig, hands(dict(UP_DRAW), M_REST, M_REST))
    S = shoulder_r()
    best = None
    reach = 0.465
    for i in range(-40, 41):
        for j in range(-30, 31):
            # candidate grip on a sphere around the shoulder
            yaw, pitch = radians(i * 2.0) - pi / 2, radians(j * 1.5)
            G = S + Vector((cos(pitch) * cos(yaw), cos(pitch) * sin(yaw), sin(pitch))) * reach
            if abs((G - K).length - (BLADE + GRIP)) > 0.01:
                continue
            score = -G.y * 2.0 - abs(G.z - (K.z + 0.22)) * 1.5 - abs(G.x + 0.02)
            if best is None or score > best[0]:
                best = (score, G)
    if best is None:
        raise SystemExit("no reachable release pose: pull the scabbard back further")
    G = best[1]
    a = (K - G).normalized()
    return K, a, G


K_REL, A_REL, G_REL = release_pose()
print("RELEASE mouth", [round(v, 3) for v in K_REL], "hand", [round(v, 3) for v in G_REL], "blade", [round(v, 3) for v in A_REL])
E_REL = roll(E0, A0, ROLL_OUT)
E_REL = (E_REL - A_REL * E_REL.dot(A_REL)).normalized()

G_END = None  # set from the shoulder at the cut pose
SWEEP = radians(-172)                  # tip swings from his left, across the front, to the right-front


def extraction(te, roll_t):
    """Blade on the scabbard axis, tip te of the way out (0 = seated, 1 = kissaki at the mouth)."""
    x = (BLADE + 0.004) * te
    w = sstep(te)
    K = lerp(K0, K_REL, w)
    a = slerp_v(A0, A_REL, w)
    e_s = roll(E0, A0, ROLL_OUT * roll_t)
    e_s = (e_s - a * e_s.dot(a)).normalized()
    return frame(K - a * x, a, e_s), frame(K, a, e_s)


def draw_state(u):
    """(body params, sword frame, saya frame) at clip time u in [0, 1]."""
    # koiguchi 0-.15 | extraction .15-.55 | sweep .55-.78 | zanshin .78-1
    tk = sstep(seg(u, 0.0, 0.15))
    te = seg(u, 0.15, 0.55)
    ts = seg(u, 0.55, 0.78)
    tz = sstep(seg(u, 0.78, 1.0))
    # slow start, fastest as the tip leaves the mouth, so the cut follows without a stop
    x = 0.025 * tk + (BLADE + 0.004 - 0.025) * te ** 1.8
    sword, saya = extraction(x / (BLADE + 0.004), sstep(seg(u, 0.12, 0.5)))
    up = mix(UP_IDLE, UP_DRAW, sstep(seg(u, 0.05, 0.55)))
    if ts > 0:
        # free blade: the hand arcs from the release point to the right-front, blade level
        s = 1 - (1 - ts) ** 2.2            # explosive, then decelerating
        q = Quaternion((0, 0, 1), SWEEP * s)
        a2 = q @ A_REL
        a2 = Vector((a2.x, a2.y, a2.z * (1 - s) + 0.03 * s)).normalized()
        e2 = q @ E_REL
        mid = (G_REL + G_END) * 0.5 + Vector((0.0, -0.10, 0.03))
        G = (1 - s) ** 2 * G_REL + 2 * (1 - s) * s * mid + s * s * G_END
        sword = frame(G + a2 * GRIP, a2, e2)
        up = mix(UP_DRAW, UP_CUT, sstep(ts))
    if tz > 0:
        t_, a_, e_ = axes(sword)
        sword = frame(t_ + Vector((0.0, 0.01, -0.012)) * tz, a_, e_)
    p = hands(dict(up), sword, saya)
    p["poleR"] = tuple(Vector((-0.5, 0.7, -0.6)).lerp(Vector((-0.6, 0.1, -0.8)), sstep(seg(u, 0.1, 0.6))))
    p["poleL"] = (0.7, 0.6, -0.3)
    return p, sword, saya


# cut end: arm out to the right-front at shoulder height
PS.apply_pose(rig, hands(dict(UP_CUT), M_REST, M_REST))
S = shoulder_r()
G_END = S + Vector((-0.42, -0.36, -0.05)).normalized() * 0.455
print("CUT END hand", [round(v, 3) for v in G_END])

# ------------------------------------------------------------ the resheath (chiburi + noto), 64 frames
_, A_CUT_END, E_CUT_END = axes(draw_state(1.0)[1])
T_CUT_END = draw_state(1.0)[1].translation.copy()
G_CUT_END = T_CUT_END - A_CUT_END * GRIP
K_NOTO = K0 + Vector((-0.05, -0.15, 0.03))      # left hand brings the mouth forward, by the navel
A_NOTO = Vector((0.9, -0.4, 0.12)).normalized()  # blade laid across the left hand, tip forward-left
C0 = 0.09                                        # contact starts just past the habaki
G_NOTO = K_NOTO - A_NOTO * (C0 + GRIP)
G_CHI = G_CUT_END + Vector((-0.05, 0.06, -0.16))     # flick: hand drops a little to the right
A_CHI = Vector((-0.40, -0.86, -0.32)).normalized()
E_CHI = Vector((-0.9, 0.35, -0.2)).normalized()


def sheathe_state(u):
    # chiburi 0-.2 | to the left hand .2-.36 | slide .36-.66 | insert .66-.94 | seat .94-1
    tc = seg(u, 0.0, 0.2)
    tb = sstep(seg(u, 0.2, 0.36))
    tsl = sstep(seg(u, 0.36, 0.66))
    ti = seg(u, 0.66, 0.94)
    # scabbard: from the draw's pulled-back, turned state, forward to the navel, then back to release
    _, saya_cut = extraction(1.0, 1.0)
    kc, ac, ec = axes(saya_cut)
    fwd = sstep(seg(u, 0.12, 0.34))
    K = lerp(kc, K_NOTO, fwd)
    a_s = slerp_v(ac, A0, fwd)
    rl = ROLL_OUT * (1 - 0.5 * fwd)
    if tsl > 0:
        K = lerp(K_NOTO, K_REL, tsl)
        a_s = slerp_v(A0, A_REL, tsl)
        rl = ROLL_OUT * (0.5 + 0.5 * tsl)
    e_s = roll(E0, A0, rl)
    e_s = (e_s - a_s * e_s.dot(a_s)).normalized()
    saya = frame(K, a_s, e_s)
    # chiburi: a sharp flick out to the right, then settle
    f = tc ** 2.4
    G = G_CUT_END.lerp(G_CHI, f)
    a = slerp_v(A_CUT_END, A_CHI, f)
    e = slerp_v(E_CUT_END, E_CHI, f)
    up = mix(UP_CUT, UP_CHIBURI, sstep(tc))
    if tb > 0:
        # bring the back of the blade, by the habaki, onto the left hand at the mouth
        G = G_CHI.lerp(G_NOTO, tb) + Vector((0.0, -0.12, 0.05)) * sin(pi * tb)
        a = slerp_v(A_CHI, A_NOTO, tb)
        e = slerp_v(E_CHI, Vector((0, 0, 1)), tb)
        up = mix(up, UP_NOTO, tb)
    if tsl > 0:
        # the right hand draws out to the right-front: the blade slides across the left hand
        # until the kissaki reaches the mouth (the draw's release pose, mirrored in time)
        G = G_NOTO.lerp(G_REL, tsl) + Vector((-0.04, -0.10, 0.03)) * sin(pi * tsl)
        a = (K - G).normalized()
        e = slerp_v(Vector((0, 0, 1)), e_s, tsl)
        up = mix(UP_NOTO, UP_DRAW, tsl)
    sword = frame(G + a * GRIP, a, e)
    if ti > 0:
        # tip drops in; the left hand brings the scabbard home onto the blade, turning it edge-up
        v = 1 - ti
        sword, saya = extraction(v ** 1.3, sstep(v))
        up = mix(UP_DRAW, UP_IDLE, sstep(ti))
    p = hands(dict(up), sword, saya)
    p["poleR"] = tuple(Vector((-0.6, 0.1, -0.8)).lerp(Vector((-0.5, 0.7, -0.6)), sstep(seg(u, 0.6, 1.0))))
    p["poleL"] = (0.7, 0.6, -0.3)
    return p, sword, saya


# ------------------------------------------------------------ keying
SCARF = [b.name for b in rig.data.bones if b.name.startswith("scarf_")]


def scarf_wave(t, amp=1.0, period=2.4):
    for pb in rig.pose.bones:
        if not pb.name.startswith("scarf_"):
            continue
        which, idx = pb.name.split("_")[1], int(pb.name.split("_")[2])
        ph = 0.0 if which == "a" else 1.7
        w = 2 * pi * (t / period) - idx * 0.9 + ph
        ax = radians(5.0 * amp * idx * 0.55) * sin(w)
        az = radians(7.0 * amp * (0.4 + idx * 0.25)) * sin(w * 1.0 + 0.8)
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = Quaternion((1, 0, 0), ax) @ Quaternion((0, 0, 1), az)


def set_ctrl(sword, saya):
    for nm, M in (("SwordCtrl", sword), ("SayaCtrl", saya)):
        pb = rig.pose.bones[nm]
        pb.rotation_mode = "QUATERNION"
        pb.matrix = rig.matrix_world.inverted() @ M
    bpy.context.view_layer.update()


def key_all(f):
    for pb in rig.pose.bones:
        if pb.rotation_mode != "QUATERNION":
            q = pb.rotation_euler.to_quaternion()
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = q
        pb.keyframe_insert("location", frame=f)
        pb.keyframe_insert("rotation_quaternion", frame=f)


def reach_err(p):
    out = []
    for side, W in (("r", p.get("wristR")), ("l", p.get("wristL"))):
        if W is None:
            continue
        got = PS.head(rig, "hand_" + side)
        out.append((W - got).length)
    return out


def pose_at(state):
    p, sword, saya = state
    PS.apply_pose(rig, p)
    set_ctrl(sword, saya)
    return p


def clip(name, n, fn, period, amp):
    """Solve every frame with no animation evaluated (tracks muted, no action), then key them."""
    rig.animation_data_create()
    rig.animation_data.action = None
    for tr in rig.animation_data.nla_tracks:
        tr.mute = True
    frames, worst = [], (0, 0)
    for i in range(n):
        p = pose_at(fn(i / (n - 1)))
        scarf_wave(i / 30.0, amp, period)
        bpy.context.view_layer.update()
        err = max(reach_err(p))
        if err > worst[0]:
            worst = (err, i)
        snap = {}
        for pb in rig.pose.bones:
            q = pb.rotation_quaternion.copy() if pb.rotation_mode == "QUATERNION" else pb.rotation_euler.to_quaternion()
            snap[pb.name] = (pb.location.copy(), q)
        frames.append(snap)
    act = bpy.data.actions.new(name)
    rig.animation_data.action = act
    for i, snap in enumerate(frames):
        for pb in rig.pose.bones:
            pb.rotation_mode = "QUATERNION"
            pb.location, pb.rotation_quaternion = snap[pb.name]
            pb.keyframe_insert("location", frame=i + 1)
            pb.keyframe_insert("rotation_quaternion", frame=i + 1)
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 1, act)
    rig.animation_data.action = None
    tr.mute = True
    print("CLIP", name, n, "frames; worst wrist miss %.3f m at frame %d" % worst)


def rest_state(params):
    def fn(u):
        return hands(dict(params), M_REST, M_REST), M_REST, M_REST
    return fn


def loop_params(base, i, n, kind):
    ph = 2 * pi * i / (n - 1)
    p = dict(base)
    if kind == "idle":
        p["twist"] += 1.4 * sin(ph + 0.7)
        p["head_yaw"] += 1.6 * sin(ph)
        p["lean"] += 0.8 * sin(ph + 1.5)
    else:
        p["twist"] += 1.2 * sin(ph + 0.5)
        p["lean"] += 0.8 * sin(ph)
    return p


def idle_fn(u):
    i = round(u * 72)
    return hands(loop_params(UP_IDLE, i, 73, "idle"), M_REST, M_REST), M_REST, M_REST


STAND_UP = body(stand)


def stand_fn(u):
    i = round(u * 60)
    p = loop_params(STAND_UP, i, 61, "stand")
    p = hands(p, M_REST, M_REST)
    p["wristR"], p["fingR"] = stand["wristR"], stand["fingR"]   # right hand out toward the opponent
    return p, M_REST, M_REST


clip("Idle_Wind", 73, idle_fn, 2.4, 1.0)
clip("Standoff", 61, stand_fn, 2.4, 1.2)
clip("Draw", 40, draw_state, 2.4, 1.6)
clip("Sheathe", 64, sheathe_state, 2.4, 1.3)
for tr in rig.animation_data.nla_tracks:
    tr.mute = False

# ------------------------------------------------------------ check renders
if RENDER:
    os.makedirs(RENDER, exist_ok=True)
    import bmesh

    def box(name, y0, y1, w, d, bone, color):
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        for x in (-w, w):
            for y in (y0, y1):
                for z in (-d, d):
                    bm.verts.new((x, y, z))
        bm.verts.ensure_lookup_table()
        import itertools
        bmesh.ops.convex_hull(bm, input=bm.verts)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(name, me)
        scene.collection.objects.link(ob)
        con = ob.constraints.new("CHILD_OF")
        con.target = rig
        con.subtarget = bone
        con.set_inverse_pending = False
        con.inverse_matrix = Matrix.Identity(4)
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = color
        ob.data.materials.append(mat)
        return ob

    box("StandInBlade", 0.0, BLADE, 0.014, 0.003, "SwordCtrl", (0.85, 0.88, 0.95, 1))
    box("StandInHandle", -POMMEL, 0.0, 0.015, 0.012, "SwordCtrl", (0.7, 0.05, 0.1, 1))
    box("StandInSaya", 0.0, SAYA, 0.02, 0.013, "SayaCtrl", (0.05, 0.05, 0.05, 1))
    for o in bpy.data.objects:
        if o.type == "MESH" and ("LOD1" in o.name or "LOD2" in o.name):
            o.hide_render = True
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.render.resolution_x, scene.render.resolution_y = 640, 720
    cams = {"front": (Vector((0.9, -3.6, 1.35)), Vector((0.05, -0.2, 1.0))),
            "left": (Vector((3.2, -1.2, 1.3)), Vector((0.1, -0.2, 1.0))),
            "top": (Vector((0.4, -1.2, 3.6)), Vector((0.05, -0.25, 1.0)))}
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.lens = 50
    picks = {"Draw": [0, 6, 12, 16, 19, 22, 25, 28, 31, 39], "Sheathe": [0, 8, 13, 22, 28, 35, 43, 48, 54, 63]}
    print("OBJECTS", [(o.name, o.type, o.hide_render) for o in bpy.data.objects])
    for name, frames in picks.items():
        for tr in rig.animation_data.nla_tracks:
            tr.mute = tr.name != name
        for f in frames:
            scene.frame_set(f + 2)
            scene.frame_set(f + 1)
            for cn, (pos, look) in cams.items():
                cam.location = pos
                cam.rotation_euler = (look - pos).to_track_quat("-Z", "Y").to_euler()
                scene.render.filepath = os.path.join(RENDER, "%s_%s_%02d.png" % (name, cn, f))
                bpy.ops.render.render(write_still=True)
    print("RENDERED", RENDER)
    for nm in ("StandInBlade", "StandInHandle", "StandInSaya", "Cam"):
        bpy.data.objects.remove(bpy.data.objects[nm])

# ------------------------------------------------------------ export the armature only
if EXPORT:
    PS.apply_pose(rig, "rest")
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
    for o in list(bpy.data.objects):
        if o.name != "Armature":
            bpy.data.objects.remove(o)
    for o in bpy.data.objects:
        o.select_set(False)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_animations=True,
                              export_animation_mode="NLA_TRACKS", export_skins=True, export_yup=True,
                              export_apply=False, export_cameras=False, export_lights=False,
                              export_force_sampling=True, export_optimize_animation_size=True)
    print("EXPORTED", OUT, os.path.getsize(OUT))

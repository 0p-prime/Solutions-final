"""Samurai v2 posing: target-driven FK/IK on the MPFB game_engine rig.

apply_pose(rig, name | dict) sets the pose bones; pose_params(name) gives the parameters so that
the animation script can interpolate them.  World space: Z up, figure faces -Y, his left is +X.
"""
import bpy, math
from math import radians, pi
from mathutils import Vector, Matrix, Quaternion

ARM_L, ARM_R = ("upperarm_l", "lowerarm_l", "hand_l"), ("upperarm_r", "lowerarm_r", "hand_r")
LEG_L, LEG_R = ("thigh_l", "calf_l", "foot_l", "ball_l"), ("thigh_r", "calf_r", "foot_r", "ball_r")
FINGERS = ("index", "middle", "ring", "pinky", "thumb")

# sword (sheathed at the left hip, edge up): tsuba centre T, hilt direction D (tsuba -> kashira)
SWORD_T = Vector((0.225, -0.165, 1.045))
SWORD_D = Vector((-0.30, -0.94, 0.14)).normalized()

BASE = dict(
    pelvis=(0.0, 0.0, 0.0),            # translation of the hips
    pelvis_yaw=0.0,
    twist=0.0, lean=0.0, side=0.0,     # spine (deg): twist about Z (+ = turns to his left), lean fwd about X, side about Y
    head_yaw=0.0, head_pitch=0.0,
    footL=(0.19, -0.04, 0.0), footR=(-0.19, 0.06, 0.0), yawL=0.0, yawR=0.0,
    wristL=None, wristR=None, fingL=(0.0, -0.3, 0.0), fingR=(0.0, -0.3, 0.0),  # finger direction (world)
    poleL=(0.6, 0.5, -0.5), poleR=(-0.6, 0.5, -0.5),
    curlL=0.0, curlR=0.0, kneeL=(0.1, -1.0, 0.0), kneeR=(-0.1, -1.0, 0.0),
)


def _hand_targets(grip_on_hilt=True):
    # right hand wraps the tsuka just behind the tsuba; left hand rests on the saya
    G_r = SWORD_T + SWORD_D * 0.085
    G_l = SWORD_T - SWORD_D * 0.115
    return G_r, G_l


def pose_params(name):
    p = dict(BASE)
    G_r, G_l = _hand_targets()
    if name in ("rest", "A"):
        return None
    if name == "idle":      # still in the wind, right hand on the hilt, left hand on the saya
        p.update(pelvis=(0.0, 0.0, -0.025), twist=17.0, lean=4.0, head_yaw=-8.0, head_pitch=2.0,
                 footL=(0.20, -0.07, 0.0), footR=(-0.18, 0.10, 0.0), yawL=-8.0, yawR=14.0,
                 wristR=G_r + Vector((-0.045, 0.0, 0.0)), fingR=(0.95, 0.15, -0.25),
                 wristL=G_l + Vector((0.07, 0.0, 0.03)), fingL=(-0.9, -0.1, -0.3), curlL=0.9, curlR=1.0,
                 poleR=(-0.5, 0.7, -0.6), poleL=(0.7, 0.5, -0.3))
    elif name == "standoff":  # iai stance: right foot forward, feet ~0.6 m apart, knees soft
        p.update(pelvis=(0.0, -0.02, -0.08), twist=-6.0, lean=6.0, side=-1.0, head_yaw=6.0, head_pitch=3.0,
                 footL=(0.17, 0.24, 0.0), footR=(-0.13, -0.30, 0.0), yawL=28.0, yawR=-8.0,
                 kneeL=(0.25, -1.0, 0.0), kneeR=(-0.1, -1.0, 0.0),
                 wristR=Vector((0.0, -0.45, 1.12)), fingR=(0.7, -0.5, -0.4),
                 wristL=Vector((0.31, 0.02, 0.98)), fingL=(-0.9, -0.2, -0.3), curlL=0.9, curlR=1.0,
                 poleR=(-0.9, 0.2, -0.4), poleL=(0.8, 0.6, -0.2))
    elif name == "draw":      # right hand pulling the blade, left hand pulling the saya back
        p.update(pelvis=(0.02, -0.01, -0.12), twist=26.0, lean=7.0, side=2.0, head_yaw=-14.0, head_pitch=2.0,
                 footL=(0.28, -0.34, 0.0), footR=(-0.2, 0.28, 0.0), yawL=-10.0, yawR=40.0,
                 wristR=Vector((0.20, -0.52, 1.14)), fingR=(0.8, -0.3, -0.2),
                 wristL=Vector((0.33, 0.12, 1.00)), fingL=(-0.9, 0.1, -0.2), curlL=0.9, curlR=1.0,
                 poleR=(-0.5, 0.2, -0.8), poleL=(0.8, 0.7, -0.2))
    else:
        raise ValueError(name)
    return p


# ------------------------------------------------------------------ helpers
def _upd():
    bpy.context.view_layer.update()


def _hide_meshes(rig, state):
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.hide_viewport = state


def reset(rig):
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.scale = (1, 1, 1)
    _upd()


def _W(rig, pb):
    return rig.matrix_world @ pb.matrix


def head(rig, name):
    return rig.matrix_world @ rig.pose.bones[name].head


def tail(rig, name):
    return rig.matrix_world @ rig.pose.bones[name].tail


def set_world(rig, pb, mw):
    pb.matrix = rig.matrix_world.inverted() @ mw
    _upd()


def rotate_about(rig, name, axis, angle, pivot=None):
    pb = rig.pose.bones[name]
    mw = _W(rig, pb)
    piv = pivot if pivot is not None else head(rig, name)
    R = Matrix.Rotation(angle, 4, Vector(axis).normalized())
    set_world(rig, pb, Matrix.Translation(piv) @ R @ Matrix.Translation(-piv) @ mw)


def translate(rig, name, d):
    pb = rig.pose.bones[name]
    set_world(rig, pb, Matrix.Translation(d) @ _W(rig, pb))


def aim(rig, name, target):
    pb = rig.pose.bones[name]
    h, t = head(rig, name), tail(rig, name)
    cur = (t - h).normalized()
    tgt = (Vector(target) - h).normalized()
    q = cur.rotation_difference(tgt)
    mw = _W(rig, pb)
    set_world(rig, pb, Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ mw)


def two_bone(rig, upper, lower, end, target, pole, l1, l2):
    S = head(rig, upper)
    T = Vector(target)
    d = T - S
    dist = min(d.length, (l1 + l2) * 0.999)
    dirn = d.normalized()
    a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = max(l1 * l1 - a * a, 0.0) ** 0.5
    pv = Vector(pole)
    pv = (pv - dirn * pv.dot(dirn)).normalized()
    elbow = S + dirn * a + pv * h
    aim(rig, upper, elbow)
    wrist = head(rig, lower) + (elbow - head(rig, lower))  # (upper moved: lower head == elbow)
    aim(rig, lower, S + dirn * dist)
    return elbow


# ------------------------------------------------------------------ main entry
def apply_pose(rig, pose, curl_sign=1.0):
    p = pose_params(pose) if isinstance(pose, str) else pose
    _hide_meshes(rig, True)
    reset(rig)
    if p is None:
        _hide_meshes(rig, False)
        return None
    bones = rig.pose.bones
    rest = {b.name: (rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local) for b in rig.data.bones}
    L = lambda a, b: (rest[a][1] - rest[a][0]).length

    # hips
    translate(rig, "pelvis", Vector(p["pelvis"]))
    if p.get("pelvis_yaw"):
        rotate_about(rig, "pelvis", (0, 0, 1), radians(p["pelvis_yaw"]))
    # spine: distribute twist / lean / side over the three spine bones
    for nm, f in (("spine_01", 0.25), ("spine_02", 0.35), ("spine_03", 0.40)):
        if p["twist"]:
            rotate_about(rig, nm, (0, 0, 1), radians(p["twist"] * f))
        if p["lean"]:
            rotate_about(rig, nm, (1, 0, 0), radians(p["lean"] * f))   # lean forward (toward -Y) = rotate about +X
        if p["side"]:
            rotate_about(rig, nm, (0, 1, 0), radians(p["side"] * f))
    # head / neck
    for nm, f in (("neck_01", 0.4), ("head", 0.6)):
        if p["head_yaw"]:
            rotate_about(rig, nm, (0, 0, 1), radians(p["head_yaw"] * f))
        if p["head_pitch"]:
            rotate_about(rig, nm, (1, 0, 0), radians(p["head_pitch"] * f))
        # counter-lean so the face keeps looking forward-ish
    if p["lean"]:
        rotate_about(rig, "neck_01", (1, 0, 0), radians(-p["lean"] * 0.45))
    # arms
    for arm, W, fing, pole, tag in ((ARM_L, p["wristL"], p["fingL"], p["poleL"], "l"), (ARM_R, p["wristR"], p["fingR"], p["poleR"], "r")):
        if W is None:
            continue
        up, lo, ha = arm
        two_bone(rig, up, lo, ha, W, pole, L(up, up), L(lo, lo))
        h = head(rig, ha)
        aim(rig, ha, h + Vector(fing).normalized() * 0.1)
    # legs
    for leg, F, yaw, kn, tag in ((LEG_L, p["footL"], p["yawL"], p["kneeL"], "l"), (LEG_R, p["footR"], p["yawR"], p["kneeR"], "r")):
        th, ca, fo, ba = leg
        ankle = Vector((F[0], F[1], rest[fo][0].z))
        two_bone(rig, th, ca, fo, ankle, kn, L(th, th), L(ca, ca))
        yawq = Matrix.Rotation(radians(yaw), 3, "Z")
        flen = (rest[ba][0] - rest[fo][0])
        flen = Vector((flen.x * 0.0, flen.y, flen.z))
        aim(rig, fo, head(rig, fo) + yawq @ Vector((0.0, flen.y, flen.z)))
    # fingers: curl about the local X of each phalanx. In this rig +X closes the hand (checked
    # with close-up renders); -X folded the fingers back through the hand and crumpled the mesh.
    for side, c in (("l", p["curlL"]), ("r", p["curlR"])):
        if not c:
            continue
        for f in FINGERS:
            for i in (1, 2, 3):
                nm = "%s_0%d_%s" % (f, i, side)
                if nm in bones:
                    ang = radians((55 if i == 1 else 70 if i == 2 else 50)) * c * (0.6 if f == "thumb" else 1.0)
                    bones[nm].rotation_mode = "XYZ"
                    bones[nm].rotation_euler = (curl_sign * ang, 0, 0)
    _upd()
    _hide_meshes(rig, False)
    return p


def sword_frame():
    """(origin, blade_dir, edge_up) of the sheathed sword in world space."""
    return SWORD_T.copy(), -SWORD_D, Vector((0, 0, 1))

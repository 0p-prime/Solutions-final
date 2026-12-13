"""Samurai v2 extras (S3 + S6): hakama (cloth sim, draped + applied), scarf (cloth sim relax with wind),
scarf bone chains, katana stand-in and the KatanaAttach empty.

  blender -b -P samurai_v2_extras.py     (reads/writes assets-src/samurai_v2_hero.blend)
"""
import bpy, bmesh, math, os, sys, random
from math import pi, sin, cos, sqrt, radians
from mathutils import Vector, Matrix, kdtree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import samurai_v2_lib as L
from samurai_v2_lib import *
import samurai_v2_poses as PS

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
BLEND = os.path.join(ROOT, "assets-src", "samurai_v2_hero.blend")
bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
rig = bpy.data.objects["Armature"]
body = bpy.data.objects["Body"]
HD = {b.name: rig.matrix_world @ b.head_local for b in rig.data.bones}
TL = {b.name: rig.matrix_world @ b.tail_local for b in rig.data.bones}
scene.frame_start, scene.frame_end = 1, 80


def bind_weights_from_body(obj):
    """Copy skin weights from the nearest body vertex (cloth under the armour)."""
    kd = kdtree.KDTree(len(body.data.vertices))
    for v in body.data.vertices:
        kd.insert(v.co, v.index)
    kd.balance()
    names = {g.index: g.name for g in body.vertex_groups}
    for n in names.values():
        if n not in obj.vertex_groups:
            obj.vertex_groups.new(name=n)
    for v in obj.data.vertices:
        _, bi, _ = kd.find(v.co)
        for g in body.data.vertices[bi].groups:
            obj.vertex_groups[names[g.group]].add([v.index], g.weight, "REPLACE")
    obj.parent = rig
    obj.matrix_parent_inverse = rig.matrix_world.inverted()
    m = obj.modifiers.new("Armature", "ARMATURE")
    m.object = rig


def simulate(obj, frames, name_pin="pin"):
    dg = bpy.context.evaluated_depsgraph_get()
    for f in range(1, frames + 1):
        scene.frame_set(f)
    scene.frame_set(frames)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = obj.data
    obj.data = me
    for m in list(obj.modifiers):
        obj.modifiers.remove(m)
    bpy.data.meshes.remove(old)
    scene.frame_set(1)
    return obj


# ============================================================ hakama
def hakama():
    cloth_mat = mat_cloth("S_hakama", "#10131c", 0.9, 1.1, "#1d2234")
    me = bpy.data.meshes.new("Hakama")
    bm = bmesh.new()
    NZ, NA = 46, 56
    pin = []
    for sx, s in ((1, "l"), (-1, "r")):
        W = Vector((sx * 0.105, -0.02, 1.03))
        K = HD["calf_" + s]
        A = K.lerp(HD["foot_" + s], 0.45)
        rows = []
        for i in range(NZ + 1):
            t = i / NZ
            c = W.lerp(K, t / 0.5) if t < 0.5 else K.lerp(A, (t - 0.5) / 0.5)
            r = 0.150 + 0.045 * sin(min(t, 1) * pi * 0.80) - 0.035 * t
            row = []
            for j in range(NA):
                th = 2 * pi * j / NA
                sp = sin(14 * th + 0.4)
                pl = 1 + 0.075 * math.copysign(abs(sp) ** 0.55, sp) * (0.25 + t) + 0.02 * sin(5 * th + 2 * t)
                x = c.x + r * pl * cos(th) * (1.05 if True else 1)
                y = c.y + r * pl * sin(th)
                row.append(bm.verts.new((x, y, c.z)))
            rows.append(row)
        for i in range(NZ):
            for j in range(NA):
                bm.faces.new((rows[i][j], rows[i][(j + 1) % NA], rows[i + 1][(j + 1) % NA], rows[i + 1][j]))
        pin += [v.index for v in rows[0]]
    bm.verts.ensure_lookup_table()
    pin = [v for v in bm.verts if v.co.z > 1.0]
    pidx = [v.index for v in pin]
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("Hakama", me)
    scene.collection.objects.link(o)
    o.data.materials.append(cloth_mat)
    for p in o.data.polygons:
        p.use_smooth = True
    vg = o.vertex_groups.new(name="pin")
    vg.add(pidx, 1.0, "REPLACE")
    cl = o.modifiers.new("Cloth", "CLOTH")
    cs = cl.settings
    cs.quality = 8
    cs.mass = 0.25
    cs.tension_stiffness = 12
    cs.compression_stiffness = 12
    cs.shear_stiffness = 8
    cs.bending_stiffness = 1.5
    cs.air_damping = 1.2
    cs.vertex_group_mass = "pin"
    cl.collision_settings.use_collision = True
    cl.collision_settings.distance_min = 0.012
    cl.collision_settings.collision_quality = 4
    cl.collision_settings.use_self_collision = False
    col = body.modifiers.new("Collision", "COLLISION")
    col.settings.thickness_outer = 0.01
    col.settings.use_culling = False
    simulate(o, 60)
    body.modifiers.remove(col)
    bind_weights_from_body(o)
    print("HAKAMA verts", len(o.data.vertices))
    return o


# ============================================================ scarf
def scarf():
    mat = mat_scarf()
    made = []
    specs = [("ScarfA", Vector((-0.02, 0.075, 1.50)), 2.05, 0.16, 0.0, Vector((0.55, 1.0, 0.14)), 0.16),
             ("ScarfB", Vector((0.03, 0.08, 1.47)), 1.45, 0.115, 1.9, Vector((0.42, 1.0, 0.10)), 0.08)]
    for name, start, length, width, phase, wind, lift in specs:
        NU, NV = 18, 80
        wind = wind.normalized()
        pts, dirs = [], []
        for i in range(NV + 1):
            t = i / NV
            p = start + wind * (length * t * 0.97)
            p.z += lift * t + 0.07 * sin(t * 7.0 + phase) * t + 0.06 * t * t
            p.x += 0.10 * sin(t * 5.0 + phase * 1.3) * t
            pts.append(p)
        bm = bmesh.new()
        grid = []
        gl = bm.verts.layers.float.new("grad")
        for i, p in enumerate(pts):
            t = i / NV
            tdir = (pts[min(i + 1, NV)] - pts[max(i - 1, 0)]).normalized()
            up = Vector((0, 0, 1))
            roll = 0.9 * cos(t * 5 + phase) + 0.3
            side = tdir.cross(up).normalized()
            v = (up * cos(t * 6 + phase) + side * sin(t * 6 + phase) * 0.8)
            v = (v - tdir * v.dot(tdir)).normalized()
            w = width * (1 - 0.30 * t) * (1 + 0.10 * sin(t * 11 + phase))
            row = []
            for j in range(NU + 1):
                f = j / NU - 0.5
                nrm = tdir.cross(v).normalized()
                fold = (0.010 + 0.028 * t) * sin(2 * pi * (f * 1.6) + t * 11 + phase) * (1 - 0.6 * abs(f))
                fold += 0.012 * t * sin(t * 24 + phase + f * 4)
                vert = bm.verts.new(p + v * (f * w) + nrm * fold)
                vert[gl] = t
                row.append(vert)
            grid.append(row)
        for i in range(NV):
            for j in range(NU):
                bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
        # fork the tail (two tapered ends) by pulling the last rows apart
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(name, me)
        scene.collection.objects.link(o)
        o.data.materials.append(mat)
        for p in o.data.polygons:
            p.use_smooth = True
        gl_attr = o.data.attributes.new("grad", "FLOAT", "POINT") if "grad" not in o.data.attributes else o.data.attributes["grad"]
        made.append((o, pts, NU, NV))
    return made


def scarf_bones(made):
    """Bone chains (6 each) along each scarf, weights by position along the length."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb_names = []
    for k, (o, pts, NU, NV) in enumerate(made):
        tag = "scarf_%s" % "ab"[k]
        prev = rig.data.edit_bones["spine_03"]
        N = 6
        for b in range(N):
            i0, i1 = int(NV * b / N), int(NV * (b + 1) / N)
            eb = rig.data.edit_bones.new("%s_%02d" % (tag, b + 1))
            eb.head, eb.tail = pts[i0], pts[i1]
            eb.parent = prev
            eb.use_connect = False
            prev = eb
            eb_names.append(eb.name)
    bpy.ops.object.mode_set(mode="OBJECT")
    for k, (o, pts, NU, NV) in enumerate(made):
        tag = "scarf_%s" % "ab"[k]
        N = 6
        for b in range(N):
            o.vertex_groups.new(name="%s_%02d" % (tag, b + 1))
        for i in range(NV + 1):
            f = i / NV * N
            b0 = min(int(f), N - 1)
            w1 = f - b0
            for j in range(NU + 1):
                vi = i * (NU + 1) + j
                if b0 < N - 1 and w1 > 0.5:
                    o.vertex_groups["%s_%02d" % (tag, b0 + 1)].add([vi], 1.0 - w1 + 0.5 * 0, "REPLACE")
                    o.vertex_groups["%s_%02d" % (tag, b0 + 2)].add([vi], w1, "REPLACE")
                else:
                    o.vertex_groups["%s_%02d" % (tag, b0 + 1)].add([vi], 1.0 - (w1 if b0 > 0 and w1 < 0.5 else 0) * 0, "REPLACE")
        o.parent = rig
        o.matrix_parent_inverse = rig.matrix_world.inverted()
        m = o.modifiers.new("Armature", "ARMATURE")
        m.object = rig


def relax_scarves(made):
    """Cloth sim relax: pin the first rows at the neck, wind keeps the tail streaming back."""
    wind_dir = Vector((0.75, 1.0, 0.18)).normalized()
    bpy.ops.object.effector_add(type="WIND", location=(0, -2, 1.5))
    w = bpy.context.object
    w.rotation_euler = Vector((0, 0, 1)).rotation_difference(wind_dir).to_euler()
    w.field.strength = 9.0
    w.field.flow = 0.0
    w.field.noise = 0.4
    for o, pts, NU, NV in made:
        vg = o.vertex_groups.new(name="pin")
        vg.add([i for i in range(3 * (NU + 1))], 1.0, "REPLACE")
        cl = o.modifiers.new("Cloth", "CLOTH")
        cs = cl.settings
        cs.quality = 6
        cs.mass = 0.05
        cs.tension_stiffness = 20
        cs.compression_stiffness = 20
        cs.bending_stiffness = 0.6
        cs.air_damping = 2.0
        cs.vertex_group_mass = "pin"
        cl.collision_settings.use_collision = False
    # simulate both ribbons together
    for f in range(1, 36):
        scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    for o, pts, NU, NV in made:
        ev = o.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(ev)
        # keep the 'grad' attribute (copy by index)
        old = o.data
        gvals = [a.value for a in old.attributes["grad"].data] if "grad" in old.attributes else None
        o.data = me
        for m in list(o.modifiers):
            if m.type == "CLOTH":
                o.modifiers.remove(m)
        if "grad" not in me.attributes:
            me.attributes.new("grad", "FLOAT", "POINT")
        if gvals:
            for i, v in enumerate(gvals):
                me.attributes["grad"].data[i].value = v
        me.materials.clear()
        me.materials.append(mat_scarf())
        for p in me.polygons:
            p.use_smooth = True
        bpy.data.meshes.remove(old)
    scene.frame_set(1)
    bpy.data.objects.remove(w)


# ============================================================ katana stand-in + attach
def katana_stand_in():
    T, D = PS.SWORD_T, PS.SWORD_D
    B = -D                                # blade direction
    up = Vector((0, 0, 1))
    side = B.cross(up).normalized()
    up2 = side.cross(B).normalized()
    P = PartBuilder(99)
    P.bm.loops.layers  # noqa
    def along(a, b, rx, ry, mat, n=14, taper=1.0):
        ax = (b - a)
        e = ax.length
        axn = ax / e
        s = axn.cross(up).normalized()
        u2 = s.cross(axn).normalized()
        r0, r1 = [], []
        for k in range(n):
            th = 2 * pi * k / n
            off = s * cos(th) * rx + u2 * sin(th) * ry
            r0.append(P.bm.verts.new(a + off))
            r1.append(P.bm.verts.new(b + off * taper))
        fs = []
        for k in range(n):
            fs.append(P.bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k])))
        fs.append(P.bm.faces.new(r0[::-1]))
        fs.append(P.bm.faces.new(r1))
        bmesh.ops.recalc_face_normals(P.bm, faces=fs)
        for f in fs:
            f.material_index = mat
            f.smooth = True
    along(T + D * 0.012, T + D * 0.285, 0.0185, 0.0150, MAT_SILK, taper=1.0)     # tsuka (red silk wrap)
    along(T + D * 0.282, T + D * 0.300, 0.0200, 0.0165, MAT_GOLD)                 # kashira
    along(T - D * 0.012, T + D * 0.012, 0.043, 0.036, MAT_GOLD, n=24)             # tsuba
    along(T - D * 0.012, T - D * 0.045, 0.026, 0.0185, MAT_GOLD)                  # habaki / koiguchi
    along(T - D * 0.040, T - D * 0.80, 0.0235, 0.0150, MAT_LACQUER, taper=0.78)    # saya
    along(T - D * 0.76, T - D * 0.80, 0.019, 0.013, MAT_GOLD)                     # kojiri
    along(T - D * 0.14, T - D * 0.17, 0.027, 0.0185, MAT_GOLD)                    # sageo ring
    # sageo cord hanging in a loop
    c0 = T - D * 0.155 + side * 0.026 * -1
    for k in range(6):
        a = c0 + Vector((0, 0, -0.03 * k)) + B * (0.02 * k)
        along(a, a + Vector((0, 0, -0.03)) + B * 0.02, 0.0045, 0.0045, MAT_SILK, n=6)
    o = P.to_object("KatanaStandIn", armour_mats(), bevel=False, smooth=False)
    vg = o.vertex_groups.new(name="pelvis")
    vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    o.parent = rig
    o.matrix_parent_inverse = rig.matrix_world.inverted()
    m = o.modifiers.new("Armature", "ARMATURE")
    m.object = rig
    # --- KatanaAttach empty: glTF node origin = tsuba, local +Y = blade direction, local +X = edge (up)
    emp = bpy.data.objects.new("KatanaAttach", None)
    emp.empty_display_type = "ARROWS"
    emp.empty_display_size = 0.1
    scene.collection.objects.link(emp)
    yax = B.normalized()
    xax = (up - yax * up.dot(yax)).normalized()     # edge up
    zax = xax.cross(yax).normalized()
    Mw = Matrix(((xax.x, yax.x, zax.x, T.x), (xax.y, yax.y, zax.y, T.y), (xax.z, yax.z, zax.z, T.z), (0, 0, 0, 1)))
    emp.matrix_world = Mw
    emp.parent = rig
    emp.parent_type = "BONE"
    emp.parent_bone = "pelvis"
    # parent inverse so the world transform stays: bone-parent matrix = bone tail matrix
    pb = rig.pose.bones["pelvis"]
    bone_mat = rig.matrix_world @ pb.matrix @ Matrix.Translation((0, pb.length, 0))
    emp.matrix_parent_inverse = bone_mat.inverted()
    emp.matrix_world = Mw if False else emp.matrix_world
    return o, emp



# ============================================================ kimono / hitatare under-layer
def tube_mesh(name, rings, mat, smooth=True):
    """rings = list of lists of Vector; closed in each ring."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vr = [[bm.verts.new(p) for p in ring] for ring in rings]
    for i in range(len(vr) - 1):
        n = len(vr[i])
        for j in range(n):
            bm.faces.new((vr[i][j], vr[i][(j + 1) % n], vr[i + 1][(j + 1) % n], vr[i + 1][j]))
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = smooth
    return o


def kimono():
    out = []
    sleeve_mat = mat_cloth("S_kimono", "#252b3d", 0.92, 1.2, "#394159")
    collar_mat = mat_cloth("S_collar", "#c9c2b0", 0.9, 1.0, "#a9a290")
    skirt_mat = mat_cloth("S_skirt", "#1c2030", 0.92, 1.2, "#2c3348")
    NA = 20
    # sleeves: shoulder -> elbow -> wrist(+cuff)
    for sx, s in ((1, "l"), (-1, "r")):
        sh, el, wr = HD["upperarm_" + s], HD["lowerarm_" + s], HD["hand_" + s]
        ext = wr + (wr - el).normalized() * 0.045
        path = [sh + (sh - el).normalized() * 0.0, sh.lerp(el, 0.5), el, el.lerp(wr, 0.5), wr, ext]
        radii = [0.066, 0.070, 0.066, 0.058, 0.054, 0.064]
        # sample a smooth polyline
        pts, rad = [], []
        for k in range(len(path) - 1):
            for q in range(6):
                f = q / 6
                pts.append(path[k].lerp(path[k + 1], f))
                rad.append(radii[k] * (1 - f) + radii[k + 1] * f)
        pts.append(path[-1]); rad.append(radii[-1])
        rings = []
        for i, (c, r) in enumerate(zip(pts, rad)):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            e1 = (Vector((0, -1, 0)) - d * d.dot(Vector((0, -1, 0)))).normalized()
            e2 = d.cross(e1)
            ring = []
            for j in range(NA):
                th = 2 * pi * j / NA
                w = 1 + 0.06 * sin(7 * th + i * 0.5)
                ring.append(c + (e1 * cos(th) + e2 * sin(th)) * r * w)
            rings.append(ring)
        o = tube_mesh("KimonoSleeve_" + s.upper(), rings, sleeve_mat)
        bind_weights_from_body(o)
        out.append(o)
    # collar (juban + kimono, layered V)
    rings = []
    for i in range(7):
        t = i / 6
        z = 1.425 + 0.085 * t
        r = 0.082 - 0.016 * t
        ring = []
        for j in range(NA * 2):
            th = 2 * pi * j / (NA * 2)
            ring.append(Vector((r * 1.05 * cos(th), -0.03 + r * sin(th) * 0.95, z + 0.004 * sin(6 * th))))
        rings.append(ring)
    o = tube_mesh("KimonoCollar", rings, collar_mat)
    bind_weights_from_body(o)
    out.append(o)
    # skirt panel under the kusazuri (hip wrap), indigo
    rings = []
    for i in range(9):
        t = i / 8
        z = 1.06 - 0.38 * t
        r = 0.185 + 0.050 * t
        ring = []
        for j in range(NA * 3):
            th = 2 * pi * j / (NA * 3)
            pl = 1 + 0.035 * sin(12 * th) * (0.3 + t)
            ring.append(Vector((r * 1.04 * cos(th) * pl, -0.05 + r * 0.78 * sin(th) * pl, z)))
        rings.append(ring)
    o = tube_mesh("KimonoSkirt", rings, skirt_mat)
    bind_weights_from_body(o)
    out.append(o)
    return out

hk = hakama()
km = kimono()
made = scarf()
scarf_bones(made)
# scarf is art-directed (no droopy relax sim)
ks, emp = katana_stand_in()
print("EMPTY world", emp.matrix_world.translation)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print("SAVED extras")

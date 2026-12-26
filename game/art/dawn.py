"""Build the close cast from the original packed rig, offline. Blender 4.3."""

import bpy, bmesh
from mathutils import Vector as V, Matrix as M
from mathutils.bvhtree import BVHTree
from math import sin, cos, tau, pi, hypot
from pathlib import Path
import random, json, sys

D = Path(__file__).resolve().parent
ROOT = D.parents[1]
OUT = ROOT / "Unreal/Import"
preview = "--study" in sys.argv
data = json.loads((D / "landmarks.json").read_text())
motion = json.loads((D / "moves.json").read_text())["data"]
bpy.ops.wm.open_mainfile(
    filepath=str(ROOT / "Blender/Sahyadri-Rig.blend"), load_ui=False, use_scripts=False
)
scene = bpy.context.scene
scene.frame_set(1)
scene.render.use_persistent_data = True
A = M.Rotation(pi / 2, 4, "X")
joints = "Pelvis Spine Head Thigh_L Shin_L Thigh_R Shin_R Arm_L Forearm_L Arm_R Forearm_R Tulwar Dhal Sash Harness".split()


def basis(t, key):
    offset = (15 * (t - 1) + joints.index(key)) * 16
    return A @ M([motion[i : i + 4] for i in range(offset, offset + 16, 4)]).transposed() @ A.inverted()


def sat(x):
    return min(1.0, max(0.0, x))


def active(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def piece(label, points, polys, materials):
    m = bpy.data.meshes.new(label)
    m.from_pydata(points, [], polys)
    for mat in materials:
        m.materials.append(bpy.data.materials[mat])
    for poly in m.polygons:
        poly.use_smooth = True
    ob = bpy.data.objects.new(label, m)
    scene.collection.objects.link(ob)
    return ob


def wear():
    for m in list(bpy.data.materials):
        if not m.users or "metal" not in m:
            continue
        nodes = m.node_tree.nodes
        link = m.node_tree.links.new
        bs = nodes["Principled BSDF"]
        facial = m.name.endswith("Face")
        metal = m["metal"] > 0.55
        if facial:
            bs.inputs["Subsurface Weight"].default_value = 0.115
            bs.inputs["Subsurface Scale"].default_value = 0.002
            bs.inputs["Subsurface Radius"].default_value = (1, 0.42, 0.22)
            bs.inputs["Roughness"].default_value = 0.48
            wet = m.copy()
            wet.name = "Tear" + m.name
            wet["rough"] = 0.195
            lens = wet.node_tree.nodes["Principled BSDF"]
            lens.inputs["Roughness"].default_value = 0.195
            lens.inputs["Subsurface Weight"].default_value = 0
            lens.inputs["Coat Weight"].default_value = 0.32
            lens.inputs["Coat Roughness"].default_value = 0.11
        # All wear is bound to rest coordinates, so folds never swim in animation.
        co = nodes.new("ShaderNodeTexCoord")
        for node in list(nodes):
            if node.type == "VECT_MATH" and node.operation == "SCALE":
                link(co.outputs["Generated"], node.inputs[0])

        def texture(freq):
            t = nodes.new("ShaderNodeTexNoise")
            t.inputs["Scale"].default_value = freq
            t.inputs["Detail"].default_value = 5
            t.inputs["Roughness"].default_value = 0.68
            link(co.outputs["Generated"], t.inputs[0])
            return t.outputs[0]

        micro = texture(1300 if facial else 330)
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.36 if facial else 0.6
        bump.inputs["Distance"].default_value = 0.00028 if facial else 0.0015
        link(micro, bump.inputs["Height"])
        if bs.inputs["Normal"].links:
            link(bs.inputs["Normal"].links[0].from_socket, bump.inputs["Normal"])
        link(bump.outputs[0], bs.inputs["Normal"])
        ramp = nodes.new("ShaderNodeValToRGB")
        link(texture(26 if not facial else 85), ramp.inputs[0])
        for node, pos, value in zip(
            ramp.color_ramp.elements,
            [0.31, 0.68],
            ([0.26, 0.72] if metal else [0.35, 0.67] if facial else [0.45, 0.91]),
        ):
            node.position = pos
            node.color = (value, value, value, 1)
        link(ramp.outputs[0], bs.inputs["Roughness"])
        if facial:
            continue
        # The dye is broken up at the scale of thread and at the scale of stains.
        # Bump alone would disappear in shade.
        thread = nodes.new("ShaderNodeValToRGB")
        link(micro, thread.inputs[0])
        for node, pos, level in zip(thread.color_ramp.elements, [0.37, 0.63], [0.17, 1.18]):
            node.position = pos
            node.color = (level, level, level, 1)
        fibre = nodes.new("ShaderNodeMixRGB")
        fibre.blend_type = "MULTIPLY"
        fibre.inputs[0].default_value = 0.54
        link(thread.outputs[0], fibre.inputs[1])
        link(ramp.outputs[0], fibre.inputs[2])
        dye = nodes.new("ShaderNodeMixRGB")
        dye.blend_type = "MULTIPLY"
        dye.inputs[0].default_value = 0.91
        if bs.inputs[0].links:
            link(bs.inputs[0].links[0].from_socket, dye.inputs[1])
        else:
            dye.inputs[1].default_value = m.diffuse_color
        link(fibre.outputs[0], dye.inputs[2])
        link(dye.outputs[0], bs.inputs[0])
        if not metal and "hide" not in m.name:
            bs.inputs["Sheen Weight"].default_value = 0.048
            bs.inputs["Sheen Roughness"].default_value = 0.66


def face(name, frame):
    source = data[name]
    atlas = {"Guard": 0, "Captain": 1, "Scout": 2}.get(name)
    tag = "OfficerFace" if atlas is None else "ColumnFace"
    p = source["points"]
    mid = (p[468][0] + p[473][0]) * 0.5
    width = 0.246 if name == "Officer" else 0.231

    def local(u, v, d):
        return V(((mid - u) * width, 0.114 - d * 0.244, 0.081 + (0.41 - v) * 0.232))

    pts = [local(*x) for x in p[:468]]
    eyes = [p[i] for i in (468, 473)]

    def distance(u, v, c):
        return hypot((u - c[0]) / 0.068, (v - c[1] - 0.002) / 0.021)

    # Round corneas through their contacts, keeping the eyelid contours.
    for i, (u, v, d) in enumerate(p[:468]):
        r = min(distance(u, v, c) for c in eyes)
        pts[i].y += 0.004 * max(0, 1 - r * r)
    # Close the rear skull under the cloth with a shaded return at the temples.
    cells = [list(reversed(t)) for t in source["cells"]]
    face = piece(name + " portrait", [frame @ a for a in pts], cells, [tag, "Tear" + tag])
    mesh = face.data
    uv = mesh.uv_layers.new()
    for loop in mesh.loops:
        u, v, _ = p[loop.vertex_index]
        uv.data[loop.index].uv = (u if atlas is None else (u + atlas) / 3, 1 - v)
    for f in mesh.polygons:
        u, v, _ = [sum(p[i][j] for i in f.vertices) / 3 for j in range(3)]
        if min(distance(u, v, c) for c in eyes) < 1.08:
            f.material_index = 1
    groups = {k: face.vertex_groups.new(name=k) for k in ["Head", "Lid_L", "Lid_R", "Jaw"]}
    for i, (u, v, d) in enumerate(p[:468]):
        c = min(eyes, key=lambda pt: abs(u - pt[0]))
        lid = sat(1.25 - abs(v - c[1] + 0.016) / 0.034) * sat((0.083 - abs(u - c[0])) / 0.025)
        jaw = sat((v - 0.728) * 14) * sat((0.34 - abs(u - mid)) * 9)
        for group, w in [("Lid_L" if u > mid else "Lid_R", lid), ("Jaw", jaw), ("Head", 1 - lid - jaw)]:
            if w > 0:
                groups[group].add([i], w, "REPLACE")
    active(face)
    sub = face.modifiers.new("Portrait refinement", "SUBSURF")
    sub.levels = 2 if name == "Officer" else 1
    sub.uv_smooth = "PRESERVE_BOUNDARIES"
    bpy.ops.object.modifier_apply(modifier=sub.name)
    # Sample hair roots on the actual final skin surface in head space.
    tree = BVHTree.FromPolygons(
        [frame.inverted() @ v.co for v in mesh.vertices], [tuple(f.vertices) for f in mesh.polygons]
    )
    return face, tree


def detail(name, frame, tree):
    rng = random.Random(1661 + len(name))
    rand = rng.uniform
    points, faces, slots, groups = [], [], [], {}
    labels = [
        "Hair",
        "Hair | chestnut",
        "Woven cotton | umber",
        "Chased brass",
        "Skin",
        "Buffalo hide",
        "Blued iron",
        "Antique brass",
    ]

    def tube(path, radii, slot, group="Head", sides=3):
        prev = V((0, 1, 0))
        for j, (v, r) in enumerate(zip(path, radii)):
            t = (path[min(len(path) - 1, j + 1)] - path[max(0, j - 1)]).normalized()
            b = t.cross(prev).normalized()
            if b.length < 0.1:
                b = t.cross(V((0, 0, 1))).normalized()
            prev = b.cross(t).normalized()
            n = len(points)
            for k in range(sides):
                a = tau * k / sides
                q = v + (b * cos(a) + prev * sin(a)) * r
                groups.setdefault(group, []).append(len(points))
                points.append(frame @ q)
                if j:
                    z = (k + 1) % sides
                    faces.append((n + k - sides, n + z - sides, n + z, n + k))
                    slots.append(slot)

    def lining(rows, slot, group="Head"):
        start = len(points)
        for j, (z, width, depth, offset) in enumerate(rows):
            for k in range(48):
                a = k * tau / 48
                i = len(points)
                n = start + j * 48 + (k + 1) % 48
                groups.setdefault(group, []).append(i)
                points.append(frame @ V((width * sin(a), depth * cos(a) + offset, z)))
                if j:
                    faces.append((i - 48, i, n, n - 48))
                    slots.append(slot)

    # A cap under the aventail closes the silhouette in profile.
    lining(
        [
            (-0.079, 0.075, 0.077, -0.021),
            (-0.013, 0.093, 0.096, -0.020),
            (0.074, 0.10, 0.098, -0.014),
            (0.109, 0.112, 0.104, -0.013),
            (0.137, 0.119, 0.127, -0.007),
            (0.175, 0.091, 0.102, -0.014),
            (0.212, 0.041, 0.057, -0.013),
        ],
        0,
    )
    if name in ("Guard", "Captain"):
        lining(
            [(0.108, 0.111, 0.10, -0.004), (0.13, 0.126, 0.138, -0.004), (0.156, 0.11, 0.126, -0.004)], 5
        )
        lining(
            [
                (-0.117, 0.135, 0.14, 0.015),
                (-0.084, 0.127, 0.138, 0.007),
                (-0.044, 0.106, 0.103, 0.002),
                (-0.015, 0.09, 0.086, 0),
            ],
            5,
            "Spine",
        )

    def skin(x, z):
        return tree.ray_cast(V((x, 0.24, z)), V((0, -1, 0)))[0]

    # Beard, brows and curved whiskers. Keep irregular break-up at the silhouette.
    hero = name == "Officer"
    for side in [-1, 1]:
        for region, count in [
            ("chin", 1050 if hero else 360),
            ("lip", 430 if hero else 225),
            ("brow", 140 if hero else 60),
        ]:
            for _ in range(count):
                t = rng.random()
                if region == "chin":
                    x = t * 0.078
                    z = rand(-0.043, -0.026) + 0.048 * t**2.7
                    if name in ("Scout", "Guard") and t < 0.76:
                        continue
                    span = (0.034 if hero else 0.033 if name == "Captain" else 0.008) * rand(0.46, 1.04)
                    delta = V((-side * (0.005 + 0.011 * t), 0.008, -span))
                elif region == "brow":
                    x = 0.008 + t * 0.05
                    z = 0.091 + 0.012 * sin(t * 2.4) + rand(-0.003, 0.004)
                    delta = V((side * 0.009, 0.002, rand(-0.003, 0.005)))
                else:
                    x = 0.001 + 0.045 * t
                    z = 0.023 - 0.018 * t**1.7 + rand(-0.004, 0.004)
                    delta = V(
                        (side * rand(0.008, 0.017), 0.005, -0.012 + 0.02 * t**3 * (name != "Guard"))
                    )
                root = skin(side * x, z)
                if root is None:
                    continue
                phase = rand(0, 6.28)
                path = []
                for j in range(5):
                    u = j / 4
                    v = root + delta * u
                    v.y += 0.0004 + sin(pi * u) * rand(0.001, 0.003)
                    v.x += 0.0011 * sin(phase + u * 6.3) * u
                    path.append(v)
                grey = name == "Captain" and rng.random() < 0.34
                w = rand(0.00008, 0.00031) if region != "chin" else rand(0.00015, 0.00046)
                tube(
                    path,
                    [w * 0.6, w, w * 0.76, w * 0.52, 0.000035],
                    2 if grey else int(rng.random() < 0.26),
                    "Jaw" if region == "chin" else "Head",
                )
        if hero:
            # Lay locks from under the headdress behind each ear, with varied ends.
            for i in range(280):
                path = []
                a = rand(-0.27, 0.9)
                end = rand(-0.102, -0.019)
                seed = rand(0, 6.28)
                for j in range(10):
                    u = j / 9
                    x = 0.088 + 0.019 * sin(u * 4 + seed) * 0.38 + 0.011 * sin(pi * u)
                    y = 0.097 * a - 0.035 - 0.029 * u + 0.008 * sin(6 * u + seed)
                    path.append(V((side * x * (1 - 0.15 * u * u), y, 0.168 * (1 - u) + end * u)))
                w = rand(0.001, 0.003)
                tube(path, [w * (1 - (j / 9) ** 3) + 0.00008 for j in range(10)], int(i % 6 == 0))
            for j in range(3):
                # Gilt couching follows the wrapped linen.
                path = []
                for k in range(75):
                    a = k / 74 * pi * 0.53
                    h = 0.142 + 0.026 * sin(a * side - 0.55) + 0.011 * cos(2 * a) + 0.003 * j
                    path.append(V((side * 0.126 * sin(a), 0.145 * cos(a) - 0.009, h)))
                tube(path, [0.00062] * len(path), 7)
        # Ear helix and a curved antihelix tucked behind the temple.
        for inner in (0, 1):
            path = []
            for j in range(24):
                a = -0.6 + j * 0.237
                path.append(
                    V(
                        (
                            side * (0.09 + (0.012 - 0.006 * inner) * sin(a)),
                            0.019 + 0.012 * cos(a) - 0.006 * inner,
                            0.058 + (0.032 - inner * 0.011) * cos(a),
                        )
                    )
                )
            tube(path, [0.0046 - inner * 0.0016] * 24, 4, sides=7)
        if name in ("Captain", "Guard"):
            # Overlapping metal links below the helmet at both temples.
            for j in range(21):
                for k in range(9):
                    x = side * (
                        0.105 + 0.009 * cos(k * 0.47) + 0.018 * min(1, j * 0.16) - 0.004 * sin(j * 0.35)
                    )
                    y = 0.085 - 0.015 * k + 0.006 * (j % 2)
                    z = 0.116 - j * 0.01 - 0.012 * sin(k * 0.44)
                    path = [
                        V((x + 0.003 * cos(a), y + 0.007 * cos(a), z + 0.009 * sin(a)))
                        for a in (tau * i / 8 for i in range(9))
                    ]
                    tube(path, [0.00125] * 9, 7 if j in (0, 18, 20) else 6)
    if name in ("Guard", "Captain"):
        for j in range(10):
            for k in range(30):
                a = (k + 0.5 * (j % 2) - 15) * 0.107
                r = 0.116 + 0.0046 * j
                z = -0.037 - 0.0092 * j + 0.013 * (1 - cos(a))
                path = [
                    V(
                        (
                            (r + 0.004 * cos(b)) * sin(a) + 0.007 * cos(b) * cos(a),
                            (r + 0.004 * cos(b)) * cos(a) - 0.007 * cos(b) * sin(a),
                            z + 0.008 * sin(b),
                        )
                    )
                    for b in (tau * i / 8 for i in range(9))
                ]
                tube(path, [0.00146] * 9, 7 if j == 9 else 6, "Spine")
    geo = piece(name + " detail", points, faces, labels)
    for f, i in zip(geo.data.polygons, slots):
        f.material_index = i
    for key, ids in groups.items():
        geo.vertex_groups.new(name=key).add(ids, 1, "REPLACE")
    return geo


def rig_controls(rig, mesh):
    active(rig)
    bones = rig.data.bones
    head = basis(1, "Head")
    feet = {}
    for side in ("L", "R"):
        name = "Shin_" + side
        ankle = V((0, 0, -0.425))
        feet[side] = basis(1, name) @ ankle
        vg = mesh.vertex_groups[name]
        foot = mesh.vertex_groups.new(name="Boot_" + side)
        ids = [
            v.index
            for v in mesh.data.vertices
            if v.co.z < feet[side].z + 0.085 and any(g.group == vg.index for g in v.groups)
        ]
        vg.remove(ids)
        foot.add(ids, 1, "REPLACE")
    bpy.ops.object.mode_set(mode="EDIT")
    edit = rig.data.edit_bones
    for k, position, parent in [
        ("Lid_L", head @ V((-0.035, 0.11, 0.082)), "Head"),
        ("Lid_R", head @ V((0.035, 0.11, 0.082)), "Head"),
        ("Jaw", head @ V((0, 0.03, 0.032)), "Head"),
    ] + [("Boot_" + s, feet[s], "Shin_" + s) for s in feet]:
        b = edit.new(k)
        b.parent = edit[parent]
        b.head = position
        b.tail = b.head + V((0, 0, 0.025))
    bpy.ops.object.mode_set(mode="OBJECT")
    pb = rig.pose.bones
    for t in range(1, 433):
        clip = (t - 1) // 24
        u = ((t - 1) % 24) / 23
        # Reconstruct the walk from the exact same world transforms as the runtime.
        if clip == 1:
            matrices = {"Root": bones["Root"].matrix_local.copy()}
            for key in joints:
                b = pb[key]
                parent = b.parent.name
                target = basis(t, key) @ basis(1, key).inverted() @ bones[key].matrix_local
                b.matrix_basis = (
                    bones[key].matrix_local.inverted()
                    @ bones[parent].matrix_local
                    @ matrices[parent].inverted()
                    @ target
                )
                matrices[key] = target
                for path in ("location", "rotation_quaternion"):
                    b.keyframe_insert(data_path=path, frame=t, group=key)
        for side in feet:
            key = "Boot_" + side
            shin = "Shin_" + side
            foot = pb[key]
            foot.rotation_mode = "QUATERNION"
            if clip == 1:
                # Keep soles level at ground contact.
                correction = basis(1, shin).to_3x3() @ basis(t, shin).to_3x3().inverted()
                rest = bones[key].matrix_local.to_3x3()
                foot.rotation_quaternion = (rest.inverted() @ correction @ rest).to_quaternion()
            else:
                foot.rotation_quaternion = (1, 0, 0, 0)
            foot.keyframe_insert(data_path="rotation_quaternion", frame=t, group=key)
            lid = pb["Lid_" + side]
            blink = (
                max(0.0, 1.0 - abs(u - (0.69 if clip == 0 else 0.36)) * 10) if clip in (0, 10, 14) else 0
            )
            lid.location = (0, -blink * 0.009, 0)
            lid.keyframe_insert(data_path="location", frame=t, group=lid.name)
        jaw = pb["Jaw"]
        jaw.location = (0, -sin(pi * u) ** 2 * (0.006 if clip in (2, 4, 5, 9, 14) else 0.0012), 0)
        jaw.keyframe_insert(data_path="location", frame=t, group="Jaw")
    for fc in rig.animation_data.action.fcurves:
        for point in fc.keyframe_points:
            point.interpolation = "LINEAR"
    for tick in range(25, 49):
        scene.frame_set(tick)
        for key in joints:
            expected = basis(tick, key).translation
            assert (pb[key].head - expected).length < 0.001, (key, tick, pb[key].head, expected)
    for tick in range(1, 25):
        scene.frame_set(tick)
        bone = pb["Head"]
        strength = sin((tick - 1) * pi / 23) ** 2
        side = 0.26 if rig.name.endswith("Guard") else -0.24
        bone.rotation_quaternion = (
            M.Rotation(side * strength, 4, "Y") @ bone.rotation_quaternion.to_matrix().to_4x4()
        ).to_quaternion()
        bone.keyframe_insert(data_path="rotation_quaternion", frame=tick, group="Head")
    scene.frame_set(1)


def upgrade(name):
    rig = bpy.data.objects["Rig_" + name]
    skin = bpy.data.objects["SK_" + name]
    rig.location = (0, 0, 0)
    scene.frame_set(1)
    head = basis(1, "Head")
    inverse = head.inverted()
    bm = bmesh.new()
    bm.from_mesh(skin.data)
    weights = bm.verts.layers.deform.active
    selected = skin.vertex_groups["Head"].index
    spine = skin.vertex_groups["Spine"].index
    inv_body = basis(1, "Spine").inverted()
    remove = []
    for v in bm.verts:
        if selected in v[weights]:
            mat = skin.data.materials[v.link_faces[0].material_index].name if v.link_faces else ""
            local = inverse @ v.co
            if mat.endswith("Face") or (
                mat.startswith("Hair")
                and (
                    local.y > 0.039
                    and local.z < 0.035
                    or (name == "Officer" and abs(local.x) > 0.085 and local.z < 0.139)
                )
            ):
                remove.append(v)
            elif mat == "Skin":
                local.x *= 0.87
                local.y += 0.012
                v.co = head @ local
            elif name == "Officer" and mat == "Chased brass" and local.z < 0.07:
                local.x *= 0.9
                v.co = head @ local
            elif name == "Officer" and mat in ("Saffron linen", "Burnt ochre", "Ochre edge"):
                local.x *= 0.98
                local.y *= 0.97
                local.z += 0.003 * sin(113 * local.x + 14 * local.y) * sin(101 * local.z)
                v.co = head @ local
            elif (
                name in ("Guard", "Captain")
                and local.y > 0.14
                and local.z < 0.12
                and abs(local.x) < 0.018
            ):
                local.z = 0.079 + (local.z - 0.032) * 0.52
                v.co = head @ local
        elif spine in v[weights]:
            q = inv_body @ v.co
            # Pull the scarf away from the chin and break up concentric folds.
            if q.z > 0.42 and q.length < 0.7:
                q.z -= 0.025 * sat((q.z - 0.44) / 0.12) * sat((q.y + 0.035) / 0.105)
            if skin.data.materials[v.link_faces[0].material_index].name == "Skin":
                q.x *= 0.84
                q.y *= 0.77
            if q.z < -0.07:
                q.y += sin(q.x * 57 + q.z * 15) * 0.007
            v.co = inv_body.inverted() @ q
    bmesh.ops.delete(bm, geom=remove, context="VERTS")
    bm.to_mesh(skin.data)
    bm.free()
    rig_controls(rig, skin)
    portrait, tree = face(name, head)
    strands = detail(name, head, tree)
    active(skin)
    for ob in (portrait, strands):
        ob.select_set(True)
    bpy.ops.object.join()
    bpy.ops.object.material_slot_remove_unused()
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    print(name, "vertices", len(skin.data.vertices), "joints", len(rig.data.bones), flush=True)
    if not preview:
        bpy.ops.export_scene.fbx(
            filepath=str(OUT / (name + ".fbx")),
            use_selection=True,
            object_types={"MESH", "ARMATURE"},
            axis_forward="-Y",
            axis_up="Z",
            add_leaf_bones=False,
            bake_anim=True,
            bake_anim_use_all_actions=False,
            bake_anim_use_nla_strips=False,
            bake_anim_simplify_factor=0,
            path_mode="STRIP",
            mesh_smooth_type="FACE",
        )


wear()
for name in ("Officer", "Guard", "Captain", "Scout"):
    if preview and name in ("Captain", "Scout"):
        continue
    upgrade(name)
if not preview:
    spec = json.loads((OUT / "manifest.json").read_text())
    for m in bpy.data.materials:
        if m.name.startswith("Tear"):
            spec["materials"][m.name] = [list(m.diffuse_color)[:3], 0, 0.195]
    (OUT / "manifest.json").write_text(json.dumps(spec, indent=2) + "\n")


def aim(ob, target):
    ob.rotation_euler = (V(target) - ob.location).to_track_quat("-Z", "Y").to_euler()


def light(name, pos, color, energy, size, at=(0, 0, 1.59)):
    data = bpy.data.lights.new(name, "AREA")
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    o.location = pos
    data.energy = energy
    data.color = color
    data.shape = "DISK"
    data.size = size
    aim(o, at)


scene.frame_set(10)
for name, x, y, angle in [
    ("Officer", 0.25, 0, 0.68),
    ("Guard", -0.284, -0.069, -0.51),
    ("Captain", -1.36, -1, 0.05),
    ("Scout", 1.42, -1, 0.3),
]:
    rig = bpy.data.objects["Rig_" + name]
    rig.location = (x, y, 0)
    rig.rotation_euler.z = angle
light("Sun through branches", (0.54, -1.28, 2.56), (1, 0.53, 0.21), 500, 0.41)
light("Sky", (-1.12, 1.37, 2.14), (0.51, 0.73, 1), 48, 0.91)
light("Bounce", (1.5, 0.64, 2.16), (1, 0.72, 0.48), 158, 0.68)
light("North rim", (-1.5, -0.74, 2.1), (0.42, 0.68, 1), 138, 0.64)
light("Catch", (0.15, 1.98, 1.61), (1, 0.83, 0.66), 8, 0.32)
bpy.ops.object.camera_add(location=(0, 2.39, 1.55))
cam = bpy.context.object
scene.camera = cam
aim(cam, (0, 0, 1.644))
cam.data.lens = 76
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = 2.256
cam.data.dof.aperture_fstop = 3.7
scene.world = bpy.data.worlds.new("Forest shade")
scene.world.color = (0.024, 0.043, 0.073)


# Use the western forest from the original Cycles landscape as a distant
# plate. Everything in the foreground is the actual animated geometry.
def forest():
    m = bpy.data.materials.new("The column")
    m.use_nodes = True
    ns = m.node_tree.nodes
    link = m.node_tree.links.new
    tex = ns.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(D.parent / "public/dawn.webp"))
    emission = ns.new("ShaderNodeEmission")
    emission.inputs["Strength"].default_value = 1.32
    link(tex.outputs[0], emission.inputs[0])
    link(emission.outputs[0], ns["Material Output"].inputs[0])
    o = piece("Foothills", [(-4, -9, -1), (4, -9, -1), (4, -9, 5), (-4, -9, 5)], [(0, 1, 2, 3)], [m.name])
    plane = o.data.uv_layers.new()
    for i, pt in enumerate([(0.61, 0.22), (0.01, 0.22), (0.01, 1), (0.61, 1)]):
        plane.data[i].uv = pt
    o.visible_shadow = False
    o.visible_diffuse = False
    m = bpy.data.materials.new("Pollen")
    m.use_nodes = True
    bs = m.node_tree.nodes["Principled BSDF"]
    bs.inputs["Emission Color"].default_value = (1, 0.55, 0.21, 1)
    bs.inputs["Emission Strength"].default_value = 5.0
    rng = random.Random(381)
    verts, faces = [], []
    for j in range(395):
        x, y, z = rng.uniform(-0.91, 0.91), rng.uniform(-3.19, 0.53), rng.uniform(1.21, 2.2)
        w = rng.uniform(0.00046, 0.00231)
        k = len(verts)
        verts.extend([(x, y, z), (x + w, y, z), (x + w, y, z + w), (x, y, z + w)])
        faces.append((k, k + 1, k + 2, k + 3))
    piece("Morning dust", verts, faces, [m.name])


forest()
scene.render.engine = "CYCLES"
scene.cycles.use_denoising = True
scene.cycles.samples = 4 if preview else 16
scene.cycles.max_bounces = 4
scene.render.resolution_x = 1080 if preview else 1920
scene.render.resolution_y = 600 if preview else 1080
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = -0.42
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = "/tmp/dawn.png" if preview else "//Dawn.png"
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_perspective = "CAMERA"
        area.spaces.active.overlay.show_overlays = False
        area.spaces.active.shading.color_type = "MATERIAL"
if not preview:
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "Blender/Dawn.blend"), compress=True)
if "--export-only" not in sys.argv:
    bpy.ops.render.render(write_still=True)

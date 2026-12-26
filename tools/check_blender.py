"""Run with blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/check_blender.py."""

import bpy
from pathlib import Path
import json
import runpy

root = Path(__file__).resolve().parents[1]
cast = runpy.run_path(str(root / 'Unreal/Content/Python/pass_cast.py'))
names = ["Officer", "Guard", "Captain", "Scout"]
clips = json.loads((root / "Unreal/Import/manifest.json").read_text())["clips"]
for variant in ["Rig", "Cast", "Dawn"]:
    path = root / "Blender" / ("Sahyadri-" + variant + ".blend")
    if variant == "Dawn":
        path = root / "Blender/Dawn.blend"
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    assert scene.render.fps == 24 and scene.frame_end == 432
    assert [(m.frame, m.name) for m in sorted(scene.timeline_markers, key=lambda m: m.frame)] == [
        (1 + 24 * j, n) for j, n in enumerate(clips)
    ]
    used = [im for im in bpy.data.images if im.source == "FILE" and im.users]
    assert used and all(im.packed_file for im in used)
    for name in names:
        arm = bpy.data.objects["Rig_" + name]
        assert len(arm.data.bones) == (21 if variant == "Dawn" else 16) and arm.animation_data.action
        mesh = bpy.data.objects["SK_" + name]
        assert mesh.parent == arm and any(
            m.type == "ARMATURE" and m.object == arm for m in mesh.modifiers
        )
        assert mesh.data.uv_layers.active
    print(variant, "packed images", len(used), "actors", len(names), "clips", len(clips))

for name in names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(root / "Unreal/Import" / (name + ".fbx")), use_anim=True)
    arm = next(o for o in bpy.context.selected_objects if o.type == "ARMATURE")
    mesh = next(o for o in bpy.context.selected_objects if o.type == "MESH")
    frames = arm.animation_data.action.frame_range
    assert len(arm.data.bones) == 21 and int(round(frames[1] - frames[0])) == 431
    assert 1.7 < mesh.dimensions.z < 2.5 and mesh.data.uv_layers.active
    tags = [m.name for m in mesh.data.materials]
    assert any(m.startswith("Tear") for m in tags), tags
    if name in cast['SOURCE']:
        for label in ('ColumnFace', 'TearColumnFace'):
            index = tags.index(label)
            uv = mesh.data.uv_layers.active.data
            values = [uv[j].uv.x - cast['SOURCE'][name] / 3. for poly in mesh.data.polygons
                      if poly.material_index == index for j in poly.loop_indices]
            # Guard band at each border so the face and wet eye strip can
            # both move to any of the three cells without crossing an edge.
            assert .01 < min(values) <= max(values) < 1/3 - .01, (name, label)
            print(name, label, len(values), 'UV corners safe for all three atlas columns')
    assert all(mesh.vertex_groups.get(k) for k in ["Lid_L", "Lid_R", "Jaw", "Boot_L", "Boot_R"])

    def height(frame):
        bpy.context.scene.frame_set(frame)
        return (arm.matrix_world @ arm.pose.bones["Head"].head).z

    start = int(round(frames[0]))
    heights = [height(t) for t in range(start + 24, start + 48)]
    print(name, "walking head range", min(heights), max(heights), flush=True)
    assert 1.4 < min(heights) and max(heights) - min(heights) < 0.037

    def sword(frame):
        bpy.context.scene.frame_set(frame)
        return arm.pose.bones["Tulwar"].matrix.translation.copy()

    assert (sword(52) - sword(1)).length > 0.05
    print("Reimport", name, len(arm.data.bones), "bones", list(frames), "frames")

# Sample the exported trail at non-grid points throughout the fight.
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(root / 'Unreal/Import/PassFloor.fbx'), colors_type='LINEAR')
surface = runpy.run_path(str(root / 'Unreal/Content/Python/pass_surface.py'))['surface']
floor = bpy.context.selected_objects[0]
assert len(floor.data.vertices) == 29202
assert len(floor.data.uv_layers) == 1 and len(floor.data.color_attributes) == 1
errors = []
for x in range(-50, 430):
    for y in range(-45, 46, 2):
        hit, point, _, _ = floor.ray_cast(Vector((x*.1, y*.1, 20)), Vector((0, 0, -1)))
        assert hit
        errors.append(abs(point.z - surface(x*.1, y*.1)[0]))
print(len(errors), 'terrain samples, max error in centimetres', max(errors)*100)
assert max(errors) < .01

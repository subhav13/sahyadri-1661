"""Run with blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/check_blender.py."""
import json
import re
from pathlib import Path

import bpy

root = Path(__file__).resolve().parents[1]
names = ['Officer','Guard','Captain','Scout']
manifest = json.loads((root/'Unreal/Import/manifest.json').read_text())
clips = manifest['clips']
material_keys = {re.sub('[^a-z0-9]', '', name.lower()) for name in manifest['materials']}
for variant in ['Rig', 'Cast', 'FirstLight']:
    path = root/'Blender'/('FirstLight.blend' if variant == 'FirstLight' else 'Sahyadri-' + variant + '.blend')
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    assert scene.render.fps == 24 and scene.frame_end == 432
    assert [(m.frame,m.name) for m in sorted(scene.timeline_markers,key=lambda m:m.frame)] == [(1+24*j,n) for j,n in enumerate(clips)]
    used = [im for im in bpy.data.images if im.source=='FILE' and im.users]
    assert used and all(im.packed_file for im in used)
    for name in names:
        arm = bpy.data.objects['Rig_'+name]
        assert len(arm.data.bones)==(26 if variant == 'FirstLight' else 16) and arm.animation_data.action
        mesh=bpy.data.objects['SK_'+name]
        assert mesh.parent==arm and any(m.type=='ARMATURE' and m.object==arm for m in mesh.modifiers)
        assert mesh.data.uv_layers.active
    print(variant,'packed images',len(used),'actors',len(names),'clips',len(clips))

for name in names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(root/'Unreal/Import'/(name+'.fbx')),use_anim=True)
    arm=next(o for o in bpy.context.selected_objects if o.type=='ARMATURE')
    mesh=next(o for o in bpy.context.selected_objects if o.type=='MESH')
    frames=arm.animation_data.action.frame_range
    assert len(arm.data.bones)==26 and int(round(frames[1]-frames[0]))==431
    assert 1.7 < mesh.dimensions.z < 2.5 and mesh.data.uv_layers.active
    for material in mesh.data.materials:
        label = re.sub(r'_skin[0-9]+$', '', material.name.lower())
        assert re.sub('[^a-z0-9]', '', label) in material_keys, (name, material.name)
    def sword(frame):
        bpy.context.scene.frame_set(int(frame))
        return arm.pose.bones['Tulwar'].matrix.translation.copy()
    assert (sword(52)-sword(1)).length>.05
    assert all(b in arm.data.bones for b in ['Blink_R','Gaze_L','Twist_L','Wrist_R','Foot_R'])
    def blink(frame):
        bpy.context.scene.frame_set(int(frame))
        return arm.pose.bones['Blink_R'].scale
    assert min(blink(frames[0]+10)) < .12 and min(blink(frames[0])) > .8
    print('Reimport',name,len(arm.data.bones),'bones',list(frames),'frames')

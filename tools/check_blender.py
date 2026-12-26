"""Run with blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/check_blender.py."""
import bpy
from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
names = ['Officer','Guard','Captain','Scout']
clips = json.loads((root/'Unreal/Import/manifest.json').read_text())['clips']
for variant in ['Rig', 'Cast']:
    path = root/'Blender'/('Sahyadri-' + variant + '.blend')
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    assert scene.render.fps == 24 and scene.frame_end == 432
    assert [(m.frame,m.name) for m in sorted(scene.timeline_markers,key=lambda m:m.frame)] == [(1+24*j,n) for j,n in enumerate(clips)]
    used = [im for im in bpy.data.images if im.source=='FILE' and im.users]
    assert used and all(im.packed_file for im in used)
    for name in names:
        arm = bpy.data.objects['Rig_'+name]
        assert len(arm.data.bones)==16 and arm.animation_data.action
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
    assert len(arm.data.bones)==16 and int(round(frames[1]-frames[0]))==431
    assert 1.7 < mesh.dimensions.z < 2.5 and mesh.data.uv_layers.active
    def sword(frame):
        bpy.context.scene.frame_set(frame)
        return arm.pose.bones['Tulwar'].matrix.translation.copy()
    assert (sword(52)-sword(1)).length>.05
    print('Reimport',name,len(arm.data.bones),'bones',list(frames),'frames')

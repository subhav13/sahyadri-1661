import bpy,sys,os,json,math
from pathlib import Path
D=Path(__file__).resolve().parent;P=D.parents[1]/'Unreal'/'Import'
P.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.open_mainfile(filepath=str(D/'actors.blend'))
sys.path.insert(0,str(D))
from smith import matrix,mov,M,V,faceUV
names='Pelvis Spine Head Thigh_L Shin_L Thigh_R Shin_R Arm_L Forearm_L Arm_R Forearm_R Tulwar Dhal Sash Harness'.split()
parents=[-1,0,1,0,3,0,5,1,7,1,9,10,8,1,1]
sc=bpy.context.scene
sc.render.fps=24;sc.frame_start=1;sc.frame_end=432
for j,label in enumerate(mov['clips']):sc.timeline_markers.new(label,frame=j*24+1)
for prefix in ['Officer','Guard','Scout','Captain']:
 objects=[ob for ob in sc.objects if ob.name.startswith(prefix+'_')]
 bpy.ops.object.select_all(action='DESELECT')
 bpy.ops.object.armature_add(enter_editmode=True)
 rig=bpy.context.object;rig.name='Rig_'+prefix
 bones=rig.data.edit_bones;root=bones[0];root.name='Root';root.head=(0,0,0);root.tail=(0,0,.2)
 for i,key in enumerate(names):
  b=bones.new(key);b.parent=bones[names[parents[i]]] if i else root
  b.head=matrix(0,i).translation
  if i==1:b.head.z+=.0001
  b.tail=b.head+V((0,0,.14))
 bpy.ops.object.mode_set(mode='OBJECT')
 rest=[rig.data.bones[k].matrix_local.copy() for k in names]
 for frame in range(432):
  transforms=[]
  for i,k in enumerate(names):
   b=rig.pose.bones[k]
   target=matrix(frame,i)@matrix(0,i).inverted()@rest[i]
   if i:
    p=parents[i];local=rest[i].inverted()@rest[p]@transforms[p].inverted()@target
   else:local=rest[i].inverted()@target
   transforms.append(target)
   b.rotation_mode='QUATERNION';b.matrix_basis=local
   for path in ['location','rotation_quaternion']:b.keyframe_insert(data_path=path,frame=frame+1,group=k)
 rig.animation_data.action.name=prefix+'_Moves'
 for fc in rig.animation_data.action.fcurves:
  for k in fc.keyframe_points:k.interpolation='LINEAR'
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:
  i=o['joint'];o.hide_render=False;o.select_set(True)
  vg=o.vertex_groups.new(name=names[i]);vg.add(list(range(len(o.data.vertices))),1,'REPLACE')
  uv=o.data.uv_layers.active or o.data.uv_layers.new()
  for loop in o.data.loops:
   v=o.data.vertices[loop.vertex_index].co;uv.data[loop.index].uv=faceUV(v.x,v.z,prefix) if i==2 else (v.x+v.y*.38,v.z-v.y*.34)
 bpy.context.view_layer.objects.active=objects[0]
 bpy.ops.object.join()
 skin=bpy.context.object;skin.name='SK_'+prefix
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 arm=skin.modifiers.new('Motion library','ARMATURE');arm.object=rig;skin.parent=rig
 rig.select_set(True);sc.frame_set(1)
 bpy.context.view_layer.objects.active=rig
 print('EXPORT',prefix,len(skin.data.vertices),len(rig.data.bones),flush=True)
 bpy.ops.export_scene.fbx(filepath=str(P/(prefix+'.fbx')),use_selection=True,object_types={'MESH','ARMATURE'},axis_forward='-Y',axis_up='Z',add_leaf_bones=False,bake_anim=True,bake_anim_use_all_actions=False,bake_anim_use_nla_strips=False,bake_anim_simplify_factor=0,path_mode='STRIP',mesh_smooth_type='FACE')
 for index in [1,32,61,135,270,430]:
  sc.frame_set(index)
  for j,n in enumerate(names):
   actual=rig.pose.bones[n].matrix@rest[j].inverted()@matrix(0,j)
   assert (actual.translation-matrix(index-1,j).translation).length<.001,(n,index,actual.translation,matrix(index-1,j).translation)
 sc.frame_set(1)
 rig.location.x={'Officer':0,'Guard':2,'Captain':-2,'Scout':4}[prefix]
mats={m.name:[list(m.diffuse_color)[:3],m['metal'],m['rough']] for m in bpy.data.materials if m.users and 'metal' in m}
json.dump(dict(materials=mats,clips=mov['clips']),open(P/'manifest.json','w'),indent=2)
sc.render.filepath="//Cast.png"
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  area.spaces.active.region_3d.view_distance=6
  area.spaces.active.region_3d.view_location=(1,0,1)
  area.spaces.active.overlay.show_overlays=False
  area.spaces.active.shading.color_type='MATERIAL'
  area.spaces.active.shading.show_cavity=True
  area.spaces.active.shading.cavity_type='BOTH'
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(D.parent/'Sahyadri-Rig.blend'),compress=True)

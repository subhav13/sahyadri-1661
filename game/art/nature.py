from pathlib import Path
import sys,os,bpy,shutil,struct,json
D=Path(__file__).resolve().parent
P=D.parents[1]/'Unreal'/'Import'
P.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.open_mainfile(filepath=str(D/'forest.blend'))
def export(name,idx,key,ratio):
 print('export',name,flush=True)
 src=bpy.data.objects[name+'__'+str(idx)]
 bpy.ops.object.select_all(action='DESELECT');src.select_set(True);bpy.context.view_layer.objects.active=src
 if key!='Tree':
  bpy.ops.export_scene.fbx(filepath=str(P/(key+'.fbx')),use_selection=True,axis_forward='-Y',axis_up='Z',add_leaf_bones=False,bake_anim=False,path_mode='STRIP',mesh_smooth_type='FACE')
  path=list((D/name/'textures').glob('*_diff_1k.*'))[0]
  shutil.copy(path,P/(key+'_D'+path.suffix))
  n=list((D/name/'textures').glob('*_nor_gl_1k.*'))[0];shutil.copy(n,P/(key+'_N'+n.suffix))
 if ratio:
  md=src.modifiers.new("Outline",'DECIMATE');md.ratio=ratio
  me=src.evaluated_get(bpy.context.evaluated_depsgraph_get()).data;me.calc_loop_triangles()
  buf=bytearray()
  for tri in me.loop_triangles:
   for li in tri.loops:
    v=me.vertices[me.loops[li].vertex_index];x,y,z=v.co;nx,ny,nz=v.normal;u,w=me.uv_layers.active.data[li].uv
    buf.extend(struct.pack('<3f3f2f',x,z,-y,nx,nz,-ny,u,w))
  (D.parent/'src'/'assets'/(key+'.mesh')).write_bytes(buf)
  print(key,len(buf)//96,flush=True)
export('namaqualand_cliff_01',0,'Cliff',.013)
export('fern_02',0,'Fern',.19)
export('rock_moss_set_01',0,'Stone',.037)
export('dead_tree_trunk_02',0,'Trunk',.015)
export('grass_medium_01',4,'Grass',.42)
for name in ['tree_small_02','island_tree_01']:
 dest=P/name;shutil.copytree(D/name,dest,dirs_exist_ok=True)
shutil.copy(D/'maps/forest_ground_05_Diffuse.jpg',P/'Trail_D.jpg')
shutil.copy(D/'maps/forest_ground_05_nor_gl.jpg',P/'Trail_N.jpg')
for slot, tex in [('Cotton','quatrefoil_jacquard_fabric'), ('Metal','rusty_metal_03'),
                  ('Hide','brown_leather'), ('Mud','brown_mud_03'), ('Trail','forest_ground_05')]:
 for channel,suffix in [('Diffuse','D'),('Rough','R'),('nor_gl','N')]:
  shutil.copy(D/'maps'/f'{tex}_{channel}.jpg',P/f'{slot}_{suffix}.jpg')
# Nanite cannot draw translucent leaf cards. Retain the original opacity maps.
for tree in ('tree_small_02', 'island_tree_01'):
 path=P/tree/'model.gltf'
 path.write_text(path.read_text().replace('"alphaMode": "BLEND"', '"alphaMode": "MASK",\n      "alphaCutoff": 0.38'))

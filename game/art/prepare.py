import bpy,os,sys
from pathlib import Path
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
for name in ['fern_02','grass_medium_01','rock_moss_set_01','dead_tree_trunk_02','namaqualand_cliff_01','tree_small_02','island_tree_01']:
 bpy.ops.object.select_all(action='DESELECT')
 bpy.ops.import_scene.gltf(filepath=str(root/name/'model.gltf'))
 obs=list(bpy.context.selected_objects)
 for j,o in enumerate(obs):
  o.name=name+'__'+str(j)
  o.location=(0,0,0)
  print(o.name,o.dimensions[:],len(o.data.polygons))
  for s in o.material_slots:
   m=s.material
   print(m.name)
   for n in m.node_tree.nodes:
    if n.type=='TEX_IMAGE':n.image.filepath=bpy.path.abspath(n.image.filepath)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'forest.blend'),compress=True)

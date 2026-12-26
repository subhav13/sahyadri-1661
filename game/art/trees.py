import bpy
from mathutils import Vector as V
from pathlib import Path
D=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(D/'forest.blend'))
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=4;sc.cycles.use_denoising=True;sc.cycles.max_bounces=2
sc.world=bpy.data.worlds.new('Forest');sc.world.color=(.63,.69,.8)
sc.render.resolution_percentage=100;sc.render.resolution_x=896;sc.render.resolution_y=1024
sc.render.film_transparent=True
for o in sc.objects:o.hide_render=True
bpy.ops.object.light_add(type='SUN',location=(3,4,4));sun=bpy.context.object;sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler();sun.data.energy=3;sun.data.color=(1,.65,.34)
bpy.ops.object.camera_add(location=(0,-8,2.55));cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=5.7;cam.rotation_euler=(1.5707963,0,0);sc.camera=cam
for i,name in enumerate(['tree_small_02','island_tree_01']):
 ob=sc.objects[name+'__0'];ob.hide_render=False
 cam.location.z=2.82
 sc.render.filepath=str(D/('tree%d.png'%i));bpy.ops.render.render(write_still=True)
 ob.hide_render=True

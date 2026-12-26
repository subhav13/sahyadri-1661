"""Studio light setup for the four playable and non-player rigs."""
import bpy, bmesh
from pathlib import Path
from mathutils import Vector

D=Path(__file__).resolve().parent.parent
bpy.ops.wm.open_mainfile(filepath=str(D/'Sahyadri-Rig.blend'))
sc=bpy.context.scene
sc.frame_set(7)
for name,x,y,z,angle in [('Scout',1.415,-.43,.035,-.35),('Officer',.455,.26,0,.43),('Captain',-.52,.016,.019,.03),('Guard',-1.42,-.48,0,.29)]:
 o=bpy.data.objects['Rig_'+name];o.location=(x,y,z);o.rotation_euler.z=angle
 # Close the small circular seam on the fingertip end of each glove for macro shots.
 skin=bpy.data.objects['SK_'+name]
 mesh=skin.data
 bm=bmesh.new();bm.from_mesh(mesh)
 edges=[edge for edge in bm.edges if edge.is_boundary and edge.calc_length()<.012 and edge.link_faces[0].material_index==mesh.materials.find('Chestnut hide')]
 bmesh.ops.holes_fill(bm,edges=edges,sides=24)
 bm.to_mesh(mesh);bm.free();mesh.update()
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,pos,color,power,size,target=(0,0,1.55)):
 data=bpy.data.lights.new(name,'AREA');obj=bpy.data.objects.new(name,data)
 sc.collection.objects.link(obj);obj.location=pos;data.energy=power;data.color=color;data.shape='DISK';data.size=size
 aim(obj,target)
light('Amber rim',(1.,-2.3,3.1),(1,.48,.16),820,1.55)
light('Silk key',(2.35,2.15,2.71),(1,.71,.48),169,2.0)
light('Cool bounce',(-2.15,2.4,2.4),(.56,.69,1.),104,2.15)
light('Edge',(-2,-1.38,1.95),(.55,.78,1.),220,1.1)
light('Eyes',(.5,2.1,1.34),(1.,.89,.76),24,1.2)
bpy.ops.object.camera_add(location=(0,6.1,1.45))
cam=bpy.context.object;sc.camera=cam
aim(cam,(0,0,1.435));cam.data.lens=57
sc.world=bpy.data.worlds.new('Midnight');sc.world.color=(.019,.024,.03)
sc.render.engine='CYCLES';sc.cycles.use_denoising=True;sc.cycles.samples=10;sc.cycles.max_bounces=4
sc.render.resolution_x=2048;sc.render.resolution_y=838;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=-.54
sc.render.filepath='//Cast.png'
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  area.spaces.active.region_3d.view_perspective='CAMERA'
  area.spaces.active.overlay.show_overlays=False
  area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Sahyadri-Cast.blend'),compress=True)
bpy.ops.render.render(write_still=True)

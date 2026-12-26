import bpy,os,sys,math,random
from pathlib import Path
from mathutils import Matrix as M,Vector as V
from math import sin,cos,pi,tau
D=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(D/'shot.blend'))
sys.path.insert(0,str(D));from smith import grid,sweep
sc=bpy.context.scene;cam=sc.camera
def get(n):return bpy.data.objects[n]
def basic(name,geo,m,parent=None):
 me=bpy.data.meshes.new(name);me.from_pydata(geo[0],[],geo[1]);me.materials.append(bpy.data.materials[m])
 ob=bpy.data.objects.new(name,me);sc.collection.objects.link(ob);ob.parent=parent
 for p in me.polygons:p.use_smooth=True
 return ob
def aim(light,at):light.rotation_euler=(V(at)-light.location).to_track_quat('-Z','Y').to_euler()
rng=random.Random(133)
root=get('Maratha officer');root.rotation_euler.z=-.26;root.location.x=.73
get('Officer_02').rotation_euler.z=.19
# Face the hand away from the guard, tip raised toward the pass.
blade=get('Officer_11');blade.rotation_euler=(V((.33,.72,.71))).to_track_quat('Z','Y').to_euler()
shield=get('Officer_12');shield.location.y-=.047;shield.location.x-=.018;shield.location.z+=.026;shield.scale*=.958
def scarf(u,v):
 z=.57-.57*v+.007*sin(26*v+u*11)
 return (.116+.218*sin(v*1.49)+(.077+.036*v)*(u-.5)+.033*sin(v*7),-.094-.077*sin(v*pi*.85)+.032*sin(v*8+u*.9)+.012*sin(u*pi*7+v*7),z)
ob=basic('Shoulder wrap',grid(scarf,34,65,False),'Madder silk',get('Officer_01'))
for u in [.04,.12,.92,.98]:
 basic('Braid',sweep([scarf(u,j/70) for j in range(71)],.0019,5),'Chased brass',ob)
# Additional fine forged-wear variation from object-space microstructure.
for m in list(bpy.data.materials):
 if not m.use_nodes or 'metal' not in m:continue
 ns=m.node_tree.nodes;link=m.node_tree.links.new;b=ns.get('Principled BSDF')
 if not b:continue
 for node in list(ns):
  if node.type=='BUMP':node.inputs['Strength'].default_value=.73
 if m['metal']<.5:continue
 for node in list(ns):
  if node.type=='TEX_IMAGE':node.projection_blend=.06
 tex=ns.new('ShaderNodeTexCoord');noise=ns.new('ShaderNodeTexNoise')
 link(tex.outputs['Object'],noise.inputs[0]);noise.inputs['Scale'].default_value=55;noise.inputs['Detail'].default_value=6;noise.inputs['Roughness'].default_value=.74
 ramp=ns.new('ShaderNodeValToRGB');link(noise.outputs[0],ramp.inputs[0]);ramp.color_ramp.elements[0].position=.34;ramp.color_ramp.elements[0].color=(.11,.11,.11,1);ramp.color_ramp.elements[1].position=.64;ramp.color_ramp.elements[1].color=(.76,.76,.76,1)
 link(ramp.outputs[0],b.inputs['Roughness'])
 tint=ns.new('ShaderNodeMixRGB');tint.blend_type='MULTIPLY';tint.inputs[0].default_value=.84
 tint.inputs[1].default_value=m.diffuse_color
 link(ramp.outputs[0],tint.inputs[2]);link(tint.outputs[0],b.inputs[0])
# More irregular spacing, a few loose lengths of tied fabric and pike heads.
for o in list(sc.objects):
 if o.name.startswith('Pike'):
  p=basic('Lance head',sweep([(0,0,2.91),(0,0,3.07),(0,0,3.27)],[.018,.043,.0002],4),'Honed steel',o)
 if o.name.startswith('Standard'):
  o.scale.z=rng.uniform(.82,1.34)
  for v in [.03,.95]:basic('Flag trim',sweep([(u*.995,.115*u*sin(8*u+v*1.9),v*.625+.044*sin(8*u+.4)+.03*v-.23*u) for u in [j/32 for j in range(33)]],.009,4),'Ochre edge',o)
for ob in list(sc.objects):
 if ob.name.startswith('Imperial guard') and ob.data.name=='Guard2' and ob.location.y<17:
  basic('Beard',grid(lambda u,v:(.105*sin(u*tau)*sin(pi*v),.053+.081*cos(u*tau)*sin(pi*v),.044-.154*v),12,8),'Hair',ob)
  for sign in [-1,1]:
   basic('Brows',sweep([(sign*.012,.118,.088),(sign*.049,.114,.09),(sign*.086,.083,.092)],.007,4),'Hair',ob)
# Denser value range in deep shade, rim from the opposite direction.
vol=next(n for n in get('Teak haze').data.materials[0].node_tree.nodes if n.type=='VOLUME_SCATTER')
vol.inputs['Color'].default_value=(.68,.81,1,1);vol.inputs['Density'].default_value=.015;vol.inputs['Anisotropy'].default_value=.38
get('Dawn').location=(7,30,7.6);aim(get('Dawn'),(0,0,0));get('Dawn').data.energy=11.5;get('Dawn').data.color=(1,.64,.34)
get('Warm edge').location=(2,1.8,5.1);aim(get('Warm edge'),(.75,0,3.6));get('Warm edge').data.energy=462
get('Open sky').data.energy=108;get('Open sky').data.color=(.61,.73,1)
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.29,.49,.78,1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value=.69
# Thinly lit dust in the path of the beam.
mat=bpy.data.materials.new('Dust glint');mat.use_nodes=True
b=mat.node_tree.nodes.get('Principled BSDF');b.inputs['Emission Color'].default_value=(1,.48,.11,1);b.inputs['Emission Strength'].default_value=2.7
verts=[];faces=[]
for _ in range(375):
 x=rng.uniform(-5,6);y=rng.uniform(-.4,13);z=rng.uniform(.2,6);r=rng.uniform(.0011,.0054);i=len(verts)
 verts.extend([(x-r,y,z),(x+r,y,z),(x,y,z+r*1.75)]);faces.append((i,i+1,i+2))
basic('Dust in sunrise',(verts,faces),'Dust glint')
cam.data.dof.aperture_fstop=8;cam.data.lens=36.5;cam.location.z=3.83
sc.view_settings.look='AgX - High Contrast';sc.view_settings.exposure=.28
sc.cycles.samples=12;sc.cycles.adaptive_threshold=.055
sc.render.resolution_x=1536;sc.render.resolution_y=864
sc.render.filepath=str(D.parent/'First-Light.png')
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(D.parent/'Sahyadri-Pass.blend'),compress=True)
bpy.ops.render.render(write_still=True)

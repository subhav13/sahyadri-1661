import os,sys,bpy,math,random,json
from mathutils import Vector as V, Matrix as M
from pathlib import Path
from math import sin,cos,tau,pi
D=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(D/'actors.blend'))
sys.path.insert(0,str(D))
from smith import matrix,material,grid
from mathutils.noise import fractal
r=random.Random(21);U=r.uniform
sc=bpy.context.scene
def col(name):
 c=bpy.data.collections.new(name);sc.collection.children.link(c);return c
woods=col('01   The forest');stone=col('02   Basalt');field=col('03   Undergrowth');army=col('04   Column');torch=col('05   Atmosphere');actor=col('06   Foreground')
def add(group,me,label):
 ob=bpy.data.objects.new(label,me);group.objects.link(ob);return ob
def newmesh(name,vs,fs,m,group):
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.materials.append(m)
 for p in me.polygons:p.use_smooth=True
 return add(group,me,name)
def look(ob,point):ob.rotation_euler=(V(point)-ob.location).to_track_quat('-Z','Y').to_euler()
def sun(name,ty,loc,ev,rgb,size,point):
 data=bpy.data.lights.new(name,ty);o=add(torch,data,name);o.location=loc;look(o,point);data.energy=ev;data.color=rgb
 if ty=='SUN':data.angle=size
 elif ty=='POINT':data.shadow_soft_size=size
 else:data.size=size
 return o
def groupmat(x,y,h,a=0,s=1):return M.Translation((x,y,h))@M.Rotation(a,4,'Z')@M.Scale(s,4)
# Articulated instances share geometry but vary pose and footing.
leads=[o for o in sc.objects if o.name.startswith('Officer')]
men=[o for o in sc.objects if o.name.startswith('Guard')]
root=add(actor,None,'Maratha officer');root.matrix_world=groupmat(.78,0,2.22,.4,1.04)
for o in leads:
 o.parent=root
 if o['joint']==2:o.matrix_basis=o.matrix_basis@M.Rotation(.25,4,'Z')
 if o['joint']==12:o.matrix_basis=o.matrix_basis@M.Rotation(-.19,4,'Z')
 if o['joint']==11:o.matrix_basis=o.matrix_basis@M.Rotation(.95,4,'X')
with bpy.data.libraries.load(str(D/'forest.blend'),link=False) as (a,b):b.objects=[j for j in a.objects if '__' in j]
bank={o.name:o.data for o in b.objects}
def put(group,n,j,x,y,z,s,a,tilt=0):
 ob=add(group,bank[n+'__'+str(j)],n);ob.rotation_euler=(tilt,0,a);ob.location=(x,y,z);ob.scale=(s,s,s) if isinstance(s,(float,int)) else s;return ob
def noise(x,y):return fractal(V((x,y,.38)),.89,2.1,5,noise_basis='PERLIN_NEW')
def height(x,y):return .017*y+.18*noise(.23*x,.24*y)+.068*noise(.94*x,.83*y)+max(0,abs(x)-4.6)**1.49*.22
soil=material('Trail | litter','e3b992',0,.9,'forest_ground_05',.39)
def ground(u,v):
 x=u*38-19;y=v*91-6;return x,y,height(x,y)
newmesh('Ravine',*grid(ground,168,345,False),soil,stone)
# Trees at the lip of the path frame the soldiers. Mesh data is instanced.
for sign in [-1,1]:
 for j in range(30):
  y=U(-4,2)+j*2.75;x=sign*U(8.8,15.4)
  h=U(2.6,5.6)
  put(woods,'tree_small_02' if j%3 else 'island_tree_01',0,x,y,height(x,y)-.37,(h*.73,h*.73,h),U(-pi,pi),U(-.18,.18))
  jx=x*.74
  if j%3==0:put(woods,'tree_small_02',0,jx,y,height(jx,y)-.17,U(1.3,2.2),U(-pi,pi))
 for j in range(16):
  x=sign*U(13.2,20);y=j*6
  put(stone,'namaqualand_cliff_01',0,x,y,-.6,(U(1.6,3.4),U(1.2,2.3),U(3.4,6.2)),-sign*pi/2+U(-.4,.4))
 for j in range(125):
  x=sign*U(4.2,9);y=U(0,55)
  put(stone,'rock_moss_set_01',r.randrange(6),x,y,height(x,y),U(.11,.84),U(-pi,pi))
 for j in range(310):
  x=sign*U(3.1,8.2);y=U(2.8,43)
  put(field,'fern_02',r.randrange(4),x,y,height(x,y)-.08,U(.76,2.45),U(-pi,pi))
for j in range(1450):
 x=U(-8,8);y=U(1,29)
 put(field,'grass_medium_01',r.choice([0,2,3,4,6,7,8,9,10]),x,y,height(x,y)-.03,U(.56,1.25) if abs(x)<3.6 else U(1.4,3.4),U(-pi,pi))
for j in range(116):
 x=U(-5,5);y=U(3,27)
 put(stone,'rock_moss_set_01',r.randrange(6),x,y,height(x,y),U(.023,.112),U(-pi,pi))
for sign in [-1,1]:
 x=sign*4.46
 put(woods,'dead_tree_trunk_02',0,x,9,.27,1.35,sign*1.3)
 for j in range(36):
  x=sign*U(1.69,3);y=U(-.28,.72)
  put(field,'grass_medium_01',r.randrange(3,10),x,y,2.1,U(1,2.7),U(-pi,pi))
put(stone,'rock_moss_set_01',0,.43,-.62,.85,(3.4,2,2.19),1.46)
# Distant escarpment.
for j in range(10):
 put(stone,'namaqualand_cliff_01',0,j*8-37,79+U(-8,9),-2,(2.5,2.2,1.79+1.26*abs(j-4.7)),U(-.2,.2))
flag=material('Standard | lac','aa2718',0,.62,'cloth',3)
stick=material('Bamboo','45321f')
from smith import sweep
shaft=newmesh('Ash lance',*sweep([(0,0,0),(0,0,2.9),(0,0,3.15)],[.018,.019,.001],7),stick,army)
def pennant(u,v):return (u*.995,.115*u*sin(8*u+v*1.9),v*.625+.044*sin(8*u+.4)+.03*v-.23*u)
silk=newmesh('Imperial standard',*grid(pennant,35,9,False),flag,army);silk.hide_render=shaft.hide_render=True
for j in range(33):
 for k in range(6):
  x=(k-2.5)*1.04+U(-.37,.37)+.42*sin(j*.47);y=6.6+j*1.34+U(-.26,.26);z=height(x,y)
  a=pi+U(-.33,.33);s=U(.875,1.046)
  f=r.randrange(24,48);mat=groupmat(x,y,z,a,s)
  for p in men:
   ob=add(army,p.data,'Imperial guard')
   ob.matrix_world=mat@matrix(f,p['joint'])
  if k%2==0 or j%4==1:
   pole=add(army,shaft.data,'Pike');pole.location=x+.28,y,z;pole.rotation_euler=(U(-.28,.28),U(-.19,.19),0)
   if j%6==2 and k in [0,4]:
    pole.scale.z=1.43;pole.rotation_euler=(0,.08,0)
    cloth=add(army,silk.data,'Standard');cloth.location=(x+.58,y,z+3.66);cloth.rotation_euler.z=U(-1,.45)
# Warm, directional sunrise through cool air. A low density participating medium
# provides true shaft shadows rather than transparent planes.
sc.world=bpy.data.worlds.new('First light');w=sc.world;w.use_nodes=True
nodes=w.node_tree.nodes;links=w.node_tree.links
bg=nodes.get('Background');bg.inputs[0].default_value=(.28,.415,.68,1);bg.inputs[1].default_value=.46
sun('Dawn','SUN',(-5,30,7),8.4,(1,.572,.253),.054,(0,0,0))
sun('Warm edge','AREA',(-2.6,2.1,5),370,(1,.47,.16),2.3,(.8,0,3.6))
sun('Open sky','AREA',(3,-2,6.7),215,(.81,.868,1),4.5,(.8,0,3.5))
bpy.ops.mesh.primitive_cube_add(location=(0,39,16),scale=(32,45,20));volume=bpy.context.object;volume.name='Teak haze';volume.display_type='WIRE'
m=bpy.data.materials.new('Scattering • forest dust');m.use_nodes=True;vol=m.node_tree.nodes.new('ShaderNodeVolumeScatter')
vol.inputs['Density'].default_value=.023;vol.inputs['Anisotropy'].default_value=.56
out=m.node_tree.nodes.get('Material Output');m.node_tree.links.remove(out.inputs[0].links[0]);m.node_tree.links.new(vol.outputs[0],out.inputs[1]);volume.data.materials.append(m)
bpy.ops.object.camera_add(location=(0,-3.17,3.846));cam=bpy.context.object;sc.camera=cam;cam.data.lens=37.5;look(cam,(0,9,3.21))
cam.data.dof.use_dof=True;cam.data.dof.focus_distance=3.23;cam.data.dof.aperture_fstop=6.3;cam.data.dof.aperture_blades=8
sc.render.engine='CYCLES';sc.cycles.samples=8;sc.cycles.use_denoising=True;sc.cycles.max_bounces=3;sc.cycles.volume_bounces=1;sc.cycles.sample_clamp_indirect=4;sc.cycles.use_adaptive_sampling=True
sc.render.threads_mode='FIXED';sc.render.threads=4
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.46
sc.render.resolution_x=1024;sc.render.resolution_y=576;sc.render.resolution_percentage=100
sc.render.filepath=str(D/'look.png')
bpy.ops.wm.save_as_mainfile(filepath=str(D/'shot.blend'))

"""Export mesh attributes and bake hemispherical occlusion into the combat meshes."""
import bpy,struct,math,sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
D=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(D/'actors.blend'))
solo='--software' in sys.argv
for output,budget in [('Guard',.37),('Scout',.4),('Captain',.6),('Officer',.52),('OfficerLite',.077)]:
 lite=output=='OfficerLite'
 if solo and not lite:continue
 who='Officer' if lite else output
 buf=bytearray();ids=[];parts=[];points=[];faces=[]
 for ob in list(bpy.context.scene.objects):
  if not ob.name.startswith(who+'_'):continue
  me=ob.data;b=ob['joint']
  if len(me.polygons)>130:
   md=ob.modifiers.new("Retain outline",'DECIMATE')
   md.ratio=budget
   if lite:
    # Reserve detail for the face and the shield even on a software renderer.
    if b==2:md.ratio=.085
    if b==12:md.ratio=.12
   elif who=='Officer' and b==2:md.ratio=.46
   me=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.copy()
  me.calc_loop_triangles()
  parts.append((me,b,ob.matrix_world.copy()))
  if b in (11,12,13):continue
  base=len(points)
  points.extend(ob.matrix_world@v.co for v in me.vertices)
  faces.extend(tuple(base+i for i in tri.vertices) for tri in me.loop_triangles)
 tree=BVHTree.FromPolygons(points,faces,all_triangles=True)
 rays=[Vector((math.cos(2.4*i)*math.sqrt(1-h*h),math.sin(2.4*i)*math.sqrt(1-h*h),h)) for i in range(24) for h in [1-2*(i+.5)/24]]
 for me,b,world in parts:
  indices={};rot=world.to_3x3()
  for tri in me.loop_triangles:
   m=me.materials[tri.material_index];rgb=bytes.fromhex(m['albedo'])
   tag=9 if 'Face' in m.name else 8 if 'shawl' in m.name.lower() else 1 if 'Indigo' in m.name else 2 if 'Skin' in m.name else 3 if 'Hair' in m.name else 4 if 'hide' in m.name else 5 if 'Madder' in m.name else 6 if 'Flax' in m.name else 7 if 'iron' in m.name else 0
   for k in tri.vertices:
    key=(k,rgb)
    if key not in indices:
     indices[key]=len(buf)//16
     v=me.vertices[k];x,y,z=v.co;nx,ny,nz=v.normal
     n=rot@v.normal;pos=world@v.co+n*.003
     occ=0
     if b not in (11,12,13):
      for ray in rays:
       cosine=ray.dot(n)
       if cosine<.08:continue
       hit=tree.ray_cast(pos,ray,.145)[3]
       if hit!=None:occ+=min(1.,cosine*1.55)*(1-hit/.145)
     ao=max(.27,1.-.074*occ)
     if b==12:
      r=math.hypot(x,z);boss=math.hypot(abs(x)-.092,abs(z)-.092)
      ao=1.-.41*math.exp(-((boss-.055)/.02)**2)-.34*math.exp(-((r-.322)/.025)**2)
     buf.extend(struct.pack('<3h3b3s4B',*[round(d*24576) for d in [x,z,-y]],*[round(n*127) for n in (nx,nz,-ny)],rgb,b,round(m['metal']*15)*16+round(m['rough']*15),round(ao*255),tag))
    ids.append(indices[key])
 print(output,len(buf)//16,len(ids)//3,flush=True)
 with open(D.parent/'src'/'assets'/(output+'.mesh'),'wb') as f:
  f.write(struct.pack('<I',len(buf)//16));f.write(buf);f.write(struct.pack('<%dI'%len(ids),*ids))

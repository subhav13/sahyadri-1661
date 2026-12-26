import bpy, json, math, os, sys, random, struct
from pathlib import Path
from math import pi,tau,cos,sin,sqrt
from mathutils import Vector as V,Matrix as M
from collections import defaultdict
D=Path(__file__).resolve().parent; WEB=D.parent
mov=json.load(open(D/'moves.json'))
def pose(i,b):
 a=mov['data'][(i*15+b)*16:][:16]
 return M([a[n:n+4] for n in range(0,16,4)]).transposed()
# Coordinates shared with the Y-up combat rig.
A=M.Rotation(pi/2,4,'X')
def matrix(frame,b):return A@pose(frame,b)@A.inverted()
def srgb(c):
 return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))
def material(name,hex,metal=0.,rough=.65,tex='',scale=2.4):
 m=bpy.data.materials.new(name);m.diffuse_color=(*srgb(hex),1);m.use_nodes=True
 nodes=m.node_tree.nodes;link=m.node_tree.links.new
 bs=nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=m.diffuse_color
 bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough
 if tex=='cloth':bs.inputs['Sheen Weight'].default_value=.14
 m['metal']=metal;m['albedo']=hex;m['rough']=rough
 if tex:
  coord=nodes.new('ShaderNodeTexCoord');v=nodes.new('ShaderNodeVectorMath');v.operation='SCALE';v.inputs['Scale'].default_value=scale;link(coord.outputs['Object'],v.inputs[0])
  src={'cloth':'quatrefoil_jacquard_fabric','hide':'brown_leather','iron':'rusty_metal_03'}.get(tex,tex)
  def sample(ext):
   im=nodes.new('ShaderNodeTexImage');im.image=bpy.data.images.load(str(D/'maps'/(src+'_'+ext+'.jpg')),check_existing=True)
   if ext!='Diffuse':im.image.colorspace_settings.name='Non-Color'
   im.projection='BOX';im.projection_blend=.24;link(v.outputs[0],im.inputs[0]);return im.outputs[0]
  def mathnode(op,x,y):
   n=nodes.new('ShaderNodeMath');n.operation=op;link(x,n.inputs[0]);n.inputs[1].default_value=y;return n.outputs[0]
  n=nodes.new('ShaderNodeMixRGB');n.blend_type='MULTIPLY';n.inputs[0].default_value=.52;n.inputs[1].default_value=m.diffuse_color
  link(sample('Diffuse'),n.inputs[2]);link(n.outputs[0],bs.inputs['Base Color'])
  link(mathnode('ADD',mathnode('MULTIPLY',sample('Rough'),.44),rough*.66),bs.inputs['Roughness'])
  bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.47;bump.inputs['Distance'].default_value=.002 if scale>1 else .062
  link(sample('Diffuse'),bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
  if tex in ['cloth','iron','hide']:
   noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=130 if tex=='cloth' else 35;noise.inputs['Detail'].default_value=3
   link(v.outputs[0],noise.inputs[0])
   bump2=nodes.new('ShaderNodeBump');bump2.inputs['Strength'].default_value=.31;bump2.inputs['Distance'].default_value=.0009
   link(noise.outputs[0],bump2.inputs['Height']);link(bump.outputs[0],bump2.inputs['Normal']);link(bump2.outputs[0],bs.inputs['Normal'])
  for j,node in enumerate(nodes):
   if node!=bs and node.type!='OUTPUT_MATERIAL':node.location=(-1200+(j%5)*208,300-340*(j//5))
 return m
cream=material('Flax | bone','d5be90',0,.74,'cloth',2.2)
buff=material('Woven cotton | umber','ab865c',0,.73,'cloth')
red=material('Madder silk','a01d13',0,.53,'cloth',3)
wine=material('Madder shadow','651515',0,.61,'cloth')
saf=material('Saffron linen','dd5811',0,.6,'cloth',3)
och=material('Ochre edge','fc9135',0,.58,'cloth')
rust=material('Burnt ochre','a4330a',0,.67,'cloth')
gold=material('Chased brass','cf9145',.9,.29,'iron',1.8)
bronze=material('Antique brass','99652c',.85,.44,'iron')
shine=material('Polished gilt','f2c678',.9,.26)
iron=material('Blued iron','394251',.94,.42,'iron',1.5)
steel=material('Honed steel','c6cccd',.98,.21,'iron')
edge=material('Bright steel','ebf6ec',1,.16)
hide=material('Buffalo hide','302222',0,.57,'hide')
tan=material('Oiled hide','744024',0,.53,'hide')
skin=material('Skin','a36542',0,.53)
dark=material('Hair','1c1310',0,.7)
locks=material('Hair | chestnut','362116',0,.62)
grain=material('Chestnut hide','4b2c1e',0,.6,'hide',3.5)
blue=material('Indigo quilt','3a4e62',0,.65,'cloth')
ivory=material('Ivory trim','f4e5c7',0,.54)
stoleCloth=material('Scarlet shawl','a32415',0,.71,'cloth',2.7)
stoleHem=material('Shawl braid','b17c39',.73,.51,'iron',2)
patina=material('Patinated rim','31615b',.63,.53)
def face(name,source):
 m=material(name,'b1754e',0,.63)
 ns=m.node_tree.nodes
 im=ns.new("ShaderNodeTexImage");im.image=bpy.data.images.load(str(WEB/'public'/source))
 im.location=(-530,420);m.node_tree.links.new(im.outputs[0],ns['Principled BSDF'].inputs[0])
 return m
heroSkin=face('OfficerFace','officer.webp')
npcSkin=face('ColumnFace','column.webp')
def faceUV(x,y,style):
 # Each face has its own eye spacing. V decreases more slowly near the jaw.
 u=.5-x*(3.95 if style=='Officer' else 4.14)
 v=.592+(y-.084)*4.96+.078*max(0,min(1,(.022-y)/.055))
 u=min(.921,max(.079,u));v=max(.035,min(.96,v))
 if style!='Officer':u=(u+{'Guard':0,'Captain':1,'Scout':2}[style])/3
 return u,v
def sweep(points,radii,sides=8,closed=False):
 pts=[V(p) for p in points];v=[];f=[];last=None
 for j,p in enumerate(pts):
  d=(pts[(j+1)%len(pts) if closed else min(len(pts)-1,j+1)]-pts[j-1 if closed else max(0,j-1)]).normalized()
  n=last or (V((0,0,1)) if abs(d.z)<.92 else V((1,0,0)))
  b=d.cross(n).normalized();last=n=b.cross(d).normalized()
  r=radii if isinstance(radii,(int,float)) else radii[j]
  for i in range(sides):
   a=tau*i/sides;v.append(tuple(p+r*(n*cos(a)+b*sin(a))))
   if j or closed:
    u=j*sides;z=((j-1)%len(pts))*sides;k=(i+1)%sides
    f.append((z+i,z+k,u+k,u+i))
 return v,f
def grid(fn,N,M,loop=True):
 vs=[fn(i/N,j/M) for j in range(M+1) for i in range(N if loop else N+1)]
 K=N if loop else N+1;fs=[]
 for j in range(M):
  for i in range(N):
   l=j*K+i;r=j*K+(i+1)%K;fs.append((l,r,r+K,l+K))
 return vs,fs
def build(fine,style):
 data=defaultdict(lambda:[[],[],[]])
 def add(b,m,geo):
  v,f=geo;vs,fs,ms=data[b];k=len(vs);vs.extend(v);fs.extend(tuple(k+i for i in face) for face in f);ms.extend([m]*len(f))
 def rope(b,m,path,r,n=6,closed=False):add(b,m,sweep(path,r,n,closed))
 def oval(b,m,p,d,N=14,K=9):
  x,y,z=p;w,h,l=d
  def q(t,u):
   a=t*tau;r=pi*(u-.5)*.999
   return x+w*cos(r)*sin(a),y+h*sin(r),z+l*cos(r)*cos(a)
  add(b,m,grid(q,N if fine else 7,K if fine else 5))
 def lathe(b,m,rows,N=28,fold=0,flutes=18):
  def q(t,v):
   j=int(round(v*(len(rows)-1)));row=rows[j];y,w,d=row[:3];x,z=row[3:5] if len(row)>4 else (0,0)
   a=t*tau;h=(row[5] if len(row)>5 else fold)
   f=h*(.65*sin(flutes*a+.47*sin(3*a+y*4)+y*2)+.24*sin((flutes+5)*a-y*5)+.21*sin(7*a+y*7))
   return (x+(w+f)*sin(a),y+h*.37*cos(a*5+8*y),z+(d+f)*cos(a))
  add(b,m,grid(q,N if fine else min(N,14),len(rows)-1))
 def belt(b,m,y,w,d,h):
  lathe(b,m,[(y-h/2,w-.003,d-.003),(y-.39*h,w,d),(y+.39*h,w,d),(y+h/2,w-.003,d-.003)],48)
 coat=cream if fine else blue
 # Gathered jama and embroidered heavy lower hem.
 lathe(1,coat,[(.032,.166,.123),(.098,.162,.116),(.155,.158,.117),(.19,.177,.126),(.228,.164,.119),(.292,.183,.125),(.364,.208,.147),(.446,.218,.142),(.492,.237,.121),(.521,.218,.112),(.536,.197,.104),(.557,.141,.086),(.58,.087,.08)],116,.007,21)
 rows=[(-.436,.325,.279,0,.012,.024),(-.402,.324,.274,0,.012,.025),(-.32,.306,.253,0,.01,.023),(-.24,.287,.228,0,.006,.019),(-.15,.257,.193,0,0,.017),(-.08,.221,.163,0,0,.013),(.04,.172,.13,0,0,.009)]
 lathe(1,coat,rows,156,flutes=29)
 for off,th,m in [(0,.01,gold),(.012,.021,red),(.036,.004,bronze),(.05,.003,tan)]:
  lathe(1,m,[(y,.3285-(y+.436)*.12,.282-(y+.436)*.14,0,.012,.024) for y in [-.436+off,-.436+off+th]],156,flutes=29)
 if fine:
  # Tailored centre seam, cross strap, stitched border and buckles.
  for s in [-1,1]:
   path=[(s*x,y,z) for x,y,z in [(.048,.569,.075),(.10,.53,.105),(.136,.46,.117),(.144,.397,.12),(.124,.32,.102),(.105,.242,.096),(.086,.14,.11)]]
   rope(1,buff,path,.0035)
  def strap(u,v):
   x=.174-.35*v+.064*(u-.5)
   y=.553-.495*v-.038*(u-.5)
   z=.14+.032*sin(v*pi)-.041*(abs(x)/.2)**2
   return x,y,z
  add(1,hide,grid(strap,5,26,False))
  for j in [.06,.94]:rope(1,bronze,[strap(j,t/26) for t in range(27)],.0025)
  for j in range(14):
   p=strap(.5,j/14);oval(1,gold,p,(.004,.004,.004),7,5)
 # Cummerbund with asymmetrically tensioned folds.
 for j in range(8 if fine else 3):
  def band(u,v):
   a=u*tau;r=.004*cos(v*tau)+.005*sin(v*pi)+.004*sin(a*11+j*.3)
   return (.208+r)*sin(a),-.018+j*(.021 if fine else .055)+v*(.034 if fine else .06)+.026*sin(a+j*.33)+.005*sin(4*a),(.161+r)*cos(a)
  add(1,[wine,red,red][j%3],grid(band,65 if fine else 20,6 if fine else 2))
  if fine and j in (2,5):rope(1,gold,[band(i/72,.75) for i in range(72)],.002,5,True)
 belt(1,hide,.066,.219,.172,.046)
 for y in (.047,.085):belt(1,bronze,y,.222,.174,.004)
 for j in range(18):
  a=j*tau/18;oval(1,gold,(.221*sin(a),.066,.175*cos(a)),(.008,.008,.008),8,5)
 if fine:
  # Two loose sash tails with a separate bone.
  for j in range(2):
   def tail(u,v):
    return (-.037*j-.19*v**2+.13*(u-.5)*(1-.22*v)+.032*sin(7*v+j*2),-v*(.8-j*.24),.038+.052*sin(v*3.6)+.035*j+.014*cos(u*5*pi+v*3))
   add(13,red if j==0 else wine,grid(tail,23,27,False))
   for k in [.05,.94]:rope(13,gold,[tail(k,t/28) for t in range(29)],.002,5)
   for k in [.87,.92,.97]:rope(13,gold,[tail(t/26,k) for t in range(27)],.003,5)
   for k in range(24):
    p=V(tail(k/24,1));rope(13,red if k%2 else bronze,[p,p+V((-.011,-.045-k%4*.004,.006))],.0018,4)
  oval(1,red,(-.154,.09,.122),(.073,.07,.063))
 # Legs, boots, cloth gathers and individual fingers.
 for side in [0,1]:
  s=side*2-1;i=3+2*side;b=7+2*side
  lathe(i,coat,[(-.461,.07,.073),(-.36,.078,.079),(-.325,.081,.076),(-.29,.079,.073),(-.2,.082,.073),(0,.069,.075)],48,.007)
  lathe(i+1,tan,[(-.439,.061,.065),(-.4,.063,.079),(-.36,.058,.062),(-.32,.068,.073),(-.309,.061,.067),(-.26,.06,.066),(-.18,.075,.084),(-.1,.086,.089),(-.078,.085,.088),(-.035,.074,.081),(.03,.07,.078)],44,.003)
  oval(i+1,hide,(0,-.42,-.063),(.075,.069,.141))
  oval(i+1,tan,(0,-.403,-.114),(.072,.046,.119))
  belt(i+1,hide,-.086,.09,.094,.054);belt(i+1,bronze,-.063,.091,.095,.007)
  lathe(b,coat,[(-.371,.065,.065),(-.333,.078,.075),(-.318,.082,.08),(-.307,.09,.084),(-.292,.085,.086),(-.269,.077,.08),(-.24,.086,.089),(-.20,.087,.086),(-.154,.089,.085),(-.119,.102,.098),(-.06,.106,.104),(-.008,.104,.112),(.047,.088,.091),(.067,.052,.058),(.078,.002,.002)],60,.006,12)
  for y,w,d in [(-.187,.093,.028),(-.165,.096,.006),(-.21,.093,.006)]:belt(b,wine if d>.01 else gold,y,w,w,d)
  if fine:
   for q in range(7):
    path=[(.093*sin(t*tau/64),-.082+.007*sin(t*tau*3/64+q)+q*.009,.104*cos(t*tau/64)) for t in range(64)]
    rope(b,buff,path,.004,5,True)
   for q in range(9):
    a=pi*(q-4)/10
    rope(b,buff,[(w*sin(a),y,w*cos(a)) for w,y in [(.106,-.044),(.102,-.086),(.097,-.125),(.092,-.166)]],.002)
  oval(b+1,coat,(0,-.045,0),(.079,.107,.083))
  lathe(b+1,iron,[(-.29,.049,.054),(-.243,.056,.058),(-.194,.061,.06),(-.115,.075,.075),(-.064,.079,.081),(-.01,.074,.076)],33,.002)
  for y,w in [(-.28,.055),(-.235,.062),(-.119,.079),(-.066,.084)]:
   belt(b+1,tan,y,w,w,.022);belt(b+1,gold,y+.009,w+.002,w+.002,.004)
  if fine:
   for k in range(6):
    a=k*pi/3;rope(b+1,bronze,[(w*cos(a),y,w*sin(a)) for y,w in [(-.27,.054),(-.145,.074),(-.07,.082)]],.003)
  # Gusseted gauntlets. Fingers close over the grip along the palm.
  lathe(b+1,grain,[(-.394,.008,.009),(-.384,.028,.031),(-.367,.043,.047),(-.334,.05,.049),(-.306,.049,.047),(-.287,.042,.043),(-.26,.045,.049)],24,.002,7)
  for k in range(4):
   y=-.302-k*.021;w=.0127-.00066*k
   rope(b+1,hide,[(s*x,y+dy,z) for x,z,dy in [(.03,.026,0),(.05,.014,0),(.052,-.021,0),(.028,-.044,.001),(0,-.048,.005),(-.018,-.033,.007)]],[w*1.12,w*1.22,w*1.04,w,w*.95,w*.27],8)
   oval(b+1,grain,(s*.047,y,-.015),(.018,w,.019),12,6)
   if fine:oval(b+1,bronze,(s*.061,y,-.012),(.004,.005,.005),8,5)
  rope(b+1,grain,[(-s*.022,-.287,.009),(-s*.037,-.302,-.003),(-s*.041,-.321,-.029),(-s*.028,-.352,-.05),(-s*.011,-.353,-.051)],[.024,.026,.022,.016,.004],9)
  for y in [-.286,-.293]:belt(b+1,bronze,y,.05,.054,.0035)
 # Face, collar, beard, curled locks at the nape.
 lathe(1,skin,[(.511,.082,.08),(.604,.078,.082),(.707,.076,.071)])
 belt(1,wine,.56,.134,.113,.081);belt(1,gold,.59,.111,.1,.009)
 xyz,ix=json.load(open(WEB/'src/head.json'))
 # Trim the shoulder samples. These vertices must stay below the neck seam.
 faces=[ix[k:k+3] for k in range(0,len(ix),3) if min(xyz[v*3+1] for v in ix[k:k+3])>-.044]
 used=sorted(set(v for face in faces for v in face));lookup={v:i for i,v in enumerate(used)}
 # Broaden the jaw below the cheekbones. Keep the edge of the neck under the collar.
 def profile(i):
  x,y,z=xyz[3*i:3*i+3]
  return (x*(1+.10*max(0,1-abs(y-.012)*26)),y,z)
 add(2,heroSkin if fine else npcSkin,([profile(i) for i in used],[[lookup[v] for v in face] for face in faces]))
 oval(2,dark,(0,.061,.044),(.102,.126,.075))
 for side in [-1,1]:
  oval(2,skin,(side*.095,.067,-.004),(.013,.029,.018))
 if fine or style=='Captain':
  oval(2,dark,(0,-.036,-.055),(.052,.043,.038))
 if fine:
  rng=random.Random(117)
  for k in range(210):
   a=rng.uniform(-1.65,1.65);depth=rng.uniform(.11,.143);phase=rng.random()*6.28
   p=[];end=rng.uniform(-.149,-.047)+abs(a)*.04
   for j in range(12):
    v=j/11;theta=a+.073*sin(j*.93+phase)+.18*v*v
    r=depth-.009*cos(j*.93+phase)+.008*sin(v*pi)-.03*v**3
    p.append((r*sin(theta),.126+v*(end-.126),1.13*r*cos(theta)))
   rope(2,dark if k%7 else locks,p,[.0085*(1-(j/11)**3)+.00015 for j in range(12)],4)
  for s in [-1,1]:
   rope(2,gold,[(s*.105+.012*sin(t*tau/16),.03+.019*cos(t*tau/16),-.017) for t in range(16)],.0022,6,True)
  # Turban. Each wrap slopes differently and compresses beneath its neighbour.
  oval(2,saf,(0,.20,.01),(.142,.081,.163),44,24)
  for j in range(14):
   def wrap(u,v):
    a=u*tau;t=j/14
    r=.111+.025*sin(t*pi)+.015*sin(v*pi)+.002*cos(v*pi*4)+.003*sin(6*a+j*.53)
    return r*sin(a),.139+j*.008+v*.035+(.028-.019*t)*sin(a+(.5 if j<7 else 3.34))+.011*cos(a*2+j*.1),.008+(r+.024)*cos(a)
   add(2,[rust,saf,saf,saf,och,saf,rust][j%7],grid(wrap,90,10))
   if j%4==0:rope(2,och,[wrap(i/80,.64) for i in range(80)],.0022,5,True)
  for j in range(3):
   def plume(u,v):
    return .067-.142*v*v+.059*(u-.5)*sin(v*pi)+j*.01,.231+.214*v-j*.016+.031*(u-.5)*sin(v*pi),-.154+.235*v*v+.007*j+.016*(u-.5)*sin(v*pi)
   add(2,ivory,grid(plume,4,13,False))
   for i in range(52):
    t=i/59
    rope(2,ivory,[plume(.5,t),plume(i%2,t+.097)],[.0021,.00015],4)
 elif style!="Scout":
  lathe(2,iron,[(.119,.131,.141),(.151,.126,.139),(.202,.102,.107),(.254,.038,.04),(.301,.005,.005)])
  oval(2,bronze,(0,.262,0),(.033,.021,.031))
  for sign in (-1,1):
   # Cheek guards and the leather suspension at either ear.
   oval(2,iron,(sign*.111,.008,-.023),(.023,.099,.068))
   rope(2,bronze,[(sign*.105,.116,-.08),(sign*.113,.042,-.088),(sign*.104,-.059,-.065)],[.006,.005,.003],5)
   rope(1,hide,[(sign*.162,.514,-.086),(sign*.092,.36,-.145),(0,.258,-.143),(-sign*.146,.092,-.105)],.017,5)
  rope(2,bronze,[(0,.183,-.125),(0,.104,-.153),(0,.032,-.152)],[.003,.012,.007],6)
  belt(2,bronze,.121,.14,.15,.017)
 # Strapped protection, riveted lamellae and folding shoulder plates.
 # Clothing overlaps at the arm joints so sleeves move under the metal.
 high = fine or style=='Captain'
 leader=style=='Captain'
 turban=style=='Scout'
 if leader:
  # The commander's aventail, gilt nasal and a horsehair crest.
  for j in range(24):
   a=j*tau/24
   rope(2,bronze,[(w*sin(a),y,w*cos(a)) for y,w in [(.105,.149),(.158,.138),(.221,.091),(.257,.039)]],[.004,.004,.003,.002],5)
  for k in range(17):
   x=(k-8)*.004
   rope(2,red if k%2 else wine,[(x*.4,.26,0),(x,.343,-.014),(x*1.34,.376,.071),(x,.331,.14),(x*1.6,.21+.056*sin(k),.189)],[.007,.009,.011,.012,.001],5)
 if turban:
  for j in range(2):
   def beltline(u,v):
    x=.185-.335*v+.044*(u-.5)+j*.057
    return x,.496-.403*v-.031*u,-.174+.069*(x/.221)**2
   add(1,hide if j==0 else tan,grid(beltline,4,14,False))
   rope(1,bronze,[beltline(.88,k/21) for k in range(22)],.002,4)
 if not turban:
  for side in [-1,1]:
   b=7 if side<0 else 9
   for j in range(4 if high else 3):
    def plate(u,v):
     a=pi*(.01+.98*u)
     h=.061-j*.042-v*.052
     l=.114+.012*sin(pi*v)+.005*j
     return (side*l*sin(a),h+.031*cos(a)**2-.02*sin(a),l*cos(a))
    add(b,iron if j%2 else hide,grid(plate,22 if high else 9,5 if high else 2,False))
    rope(b,gold if high else bronze,[plate(t/18,.96) for t in range(19)],.0037,5)
    if high:
     for k in range(5):
      x,y,z=plate(.15+.17*k,.68);oval(b,bronze,(x+side*.005,y,z),(.005,.006,.006),7,4)
   # Two-tone wrapped leather cross belts and buckle teeth.
   def sling(u,v):
    x=side*(.214-.331*v+.058*(u-.5))
    return (x,.534-.42*v+.034*(u-.5),-.144-.033*sin(v*pi)+.03*x*x/.045)
   add(1,tan if side==1 else hide,grid(sling,5,13,False))
   for h in (.04,.94):rope(1,bronze,[sling(h,t/12) for t in range(13)],.003,4)
  for j in range(5 if high else 3):
   def cuirass(u,v):
    a=(u-.5)*2.77
    h=.15+j*.058+v*.067
    return ((.191+.056*(h-.15))*sin(a),h-.026*cos(a),-(.158+.008*sin(pi*v))*cos(a))
   add(1,iron,grid(cuirass,26 if high else 12,4 if high else 2,False))
   rope(1,bronze,[cuirass(k/22,.05) for k in range(23)],.003,4)
  if high:
   for k in range(13):
    u=(k+.5)/13
    for j in range(5):
     a=(u-.5)*2.77
     h=.154+j*.058
     oval(1,gold,((.192+.056*(h-.15))*sin(a),h-.026*cos(a),-.162*cos(a)),(.006,.006,.006),6,4)
 # A rolled, windblown stole and stitched borders follow the right shoulder.
 if high or turban:
  for j in range(2 if high else 1):
   def stole(u,v):
    flow=v*(1.-j*.32)
    fold=.012*cos(u*5*pi+v*5)+.008*sin(u*8+v*9)
    return (.113+.62*flow+.14*sin(4.7*flow)+.063*(u-.5),.594-.354*flow+.12*sin(flow*6.28)+.145*(u-.5)*(.42+v)+.018*sin(v*13+j*3),.056+.62*flow+.025*sin(v*9+u)+fold+.038*j)
   add(1,stoleCloth,grid(stole,21 if high else 6,38 if high else 12,False))
   for u in (.037,.097,.924,.964):
    rope(1,stoleHem,[stole(u,t/32) for t in range(33)],.0016,4)
   if high:
    for v in [.903,.941,.965]:rope(1,stoleHem,[stole(k/32,v) for k in range(33)],.0027,4)
    for i in range(22):
     x,y,z=stole(i/21,1)
     rope(1,stoleCloth if i%2 else stoleHem,[(x,y,z),(x+.04,y-.018-.017*sin(i),z+.034)],[.003,.0005],4)
  for j in range(7):
   def collar(u,v):
    a=tau*u;r=.11+.017*sin(j*.37)+.011*sin(v*pi)+.008*cos(5*a+j*.8)
    return r*cos(a),.597-j*.016+.038*v+.046*sin(2*a+.12*j)+.008*cos(4*a-j*.23),(.016+r)*sin(a)
   add(1,red if j%3 else wine,grid(collar,63 if high else 26,7 if high else 4))
   if j in [0,4,6]:rope(1,stoleHem,[collar(i/62,.7) for i in range(62)],.0019,5,True)
  # Stitching at the neckline. Hand hammered round fastening at the chest.
  if high:
   for m,r,z in [(bronze,.038,-.182),(gold,.031,-.188),(iron,.026,-.192),(bronze,.016,-.197)]:
    oval(1,m,(0,.281,z),(r,r,.008),19,7)
   for i in range(14):
    a=tau*i/14
    oval(1,gold,(.027*cos(a),.281+.027*sin(a),-.197),(.003,.003,.003),7,4)
 # A spare dagger, suspension rings and pouch carried on the belt.
 if high:
  for q in range(2):
   x=.161+q*.041
   oval(1,hide,(x,.024,.143-q*.054),(.063,.091,.043))
   oval(1,tan,(x,.046,.163-q*.054),(.066,.043,.032))
   oval(1,bronze,(x,.032,.195-q*.054),(.014,.014,.008))
  rope(1,hide,[(.206,.117,.015),(.251,.028,.059),(.269,-.152,.183),(.259,-.286,.268)],[.027,.037,.03,.013],9)
  rope(1,gold,[(.257,-.26,.253),(.259,-.292,.28)],[.02,.009],8)
  rope(1,ivory,[(.204,.106,.016),(.181,.23,-.041),(.181,.25,-.065)],[.026,.016,.029],8)
  for j in range(2):rope(1,gold,[(.16,.122,.021),(.252,.094,.014)],.012,8)
 # Woven headwrap on outriders. The player's single long feather has a swept profile.
 if turban:
  oval(2,blue,(0,.183,.021),(.135,.069,.14))
  for j in range(6):
   def scarf(u,v):
    a=tau*u;r=.119+.014*sin(j*.57)+.013*sin(pi*v)+.004*sin(a*5+j)
    return (sin(a)*r,.129+.016*j+.039*v+.025*sin(a+(2.63 if j>2 else .3))+.007*cos(2*a+j*.37),cos(a)*r*1.11)
   add(2,blue if j%2 else wine,grid(scarf,38,6))
 if fine:
  # Tapered beard fibres below the mouth leave the nose and lips clear.
  for side in (-1,1):
   for j in range(76):
    a=(j+.5)*1.49/76
    x=side*.070*sin(a);z=-.041-.063*cos(a)+.004*sin(3*j)
    y=-.006+.035*sin(a)**2+.006*sin(j*5)
    rope(2,dark if j%6 else locks,[(x,y,z),(x*.98+.002*sin(j),y-.019,z-.006),(x*.946,-.046+.043*sin(a)**2,z-.01),(x*.78+.004*sin(3.3*j),-.072+.048*sin(a)**2,z-.004),(x*.52,-.103+.062*sin(a)**2+.012*sin(7*j),z+.022)],[.002,.0039,.003,.0019,.0001],4)
  oval(2,bronze,(.064,.185,-.156),(.031,.042,.022))
  oval(2,patina,(.064,.186,-.174),(.018,.024,.009))
  for i in range(29):
   a=i*.22
   oval(2,shine,(.064+.029*sin(a),.185+.039*cos(a),-.174),(.004,.004,.006),6,4)

 # Convex hide dhal, gold damascening, hand-worked concentric bands.
 def disk(r,a):return (sin(a)*r,cos(a)*r,.106*(1-(r/.343)**2))
 add(12,iron,grid(lambda u,v:disk(.344*(1-v*.9999),tau*u),100 if fine else 22,16 if fine else 4))
 def ring(r,m,w,depth=0):
  rope(12,m,[(x,y,z+depth) for x,y,z in [disk(r,i*tau/(100 if fine else 24))for i in range(100 if fine else 24)]],w,8 if fine else 4,True)
 for r,m,w in [(.343,hide,.014),(.338,gold,.007),(.327,bronze,.004),(.303,shine,.003),(.287,gold,.002),(.218,gold,.003),(.207,bronze,.004),(.064,gold,.006)]:ring(r,m,w,.005)
 for j in range(4):
  a=j*pi/2+pi/4;p=V(disk(.13,a))
  for z,m,r in [(0,bronze,.062),(.01,gold,.049),(.021,iron,.041),(.033,shine,.03)]:
   oval(12,m,p+V((0,0,z)),(r,r,r*.68),21,10)
 if fine:
  for j in range(72):
   x,y,z=disk(.316,tau*j/72)
   oval(12,gold,(x,y,z+.008),(.005,.005,.005),8,5)
  for i in range(36):
   a=i*tau/36
   for h in [1,-1]:
    path=[]
    for j in range(13):
     t=j/12;x,y,z=disk(.226+.054*t,a+h*.052*sin(t*pi)*sin(pi*.5*t)+t*.026)
     path.append((x,y,z+.002))
    rope(12,gold,path,.0019,5)
  for i in range(4):
   a=i*pi/2
   for h in [1,-1]:
    path=[]
    for j in range(26):
     t=j/25;x,y,z=disk(.057+.139*t,a+h*(.1+.103*sin(t*pi))+.07*sin(t*tau))
     path.append((x,y,z+.002))
    rope(12,bronze,path,.003,5)
  for j in range(81):
   a=j*tau/81
   x,y,z=disk(.291,a)
   oval(12,bronze,(x,y,z+.006),(.0026,.0026,.0026),6,4)
  oval(12,bronze,(0,0,.109),(.05,.05,.019))
  oval(12,gold,(0,0,.119),(.032,.032,.017))
 # Fullered blade, guard, disc pommel.
 def blade(u,v):
  w=(.022-.004*v+.007*v**6)*min(1,14*(1-v)+.004)
  return (.22*v**2.46+(u-.5)*w*2,.081+.976*v,.005*sin(u*pi)*(.92+.16*cos(7*u*pi)))
 for side in [1,-1]:
  def flat(u,v):
   x,y,z=blade(u,v);return x,y,z*side
  add(11,steel,grid(flat,10 if fine else 2,32 if fine else 7,False))
  add(11,edge,grid(lambda u,v:flat(.88+.12*u,v),1,24,False))
 lathe(11,hide,[(-.12,.021,.021),(.1,.02,.02)],18)
 belt(11,gold,-.103,.061,.061,.015);belt(11,bronze,.091,.045,.045,.025)
 rope(11,gold,[(-.105,.099,0),(-.065,.083,0),(0,.091,0),(.067,.083,0),(.103,.102,0)],.012)
 for x in [-.102,.102]:oval(11,gold,(x,.1,0),(.015,.017,.016))
 rope(11,bronze,[(.087,.098,0),(.092,.017,0),(.081,-.042,0),(.062,-.075,0)],.007)
 return data
def save_model(fine,frame=0,variant=None):
 key=variant or ('Officer' if fine else 'Guard');data=build(fine,key);out=[]
 for b,(vs,fs,ms) in data.items():
  me=bpy.data.meshes.new(key+str(b));me.from_pydata([(x,-z,y) for x,y,z in vs],[],fs)
  mats=list(dict.fromkeys(ms))
  for m in mats:me.materials.append(m)
  for p,m in zip(me.polygons,ms):p.material_index=mats.index(m);p.use_smooth=True
  me.update()
  if len(me.polygons)>2:
   import bmesh
   bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
  if b==2:
   uv=me.uv_layers.new()
   for loop in me.loops:
    pt=me.vertices[loop.vertex_index].co
    uv.data[loop.index].uv=faceUV(pt.x,pt.z,key)
  o=bpy.data.objects.new(key+'_'+str(b).zfill(2),me);bpy.context.collection.objects.link(o);o.matrix_world=matrix(frame,b)
  o['joint']=b;out.append(o)
 return out

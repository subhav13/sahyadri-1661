import { mesh } from "./meshes";
import { costume } from "./characters";

import { mist, surface } from "./light";
import * as T from "three";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";
import { Body, diff, pi } from "./config";
import { animation, bake } from "./rig";
const boneMap = bake(),
  cloth = surface("loom"),
  metal = surface("steel"),
  leather = surface("leather"),
  skyTex = surface("spruit_sunrise"),
  officerFace = surface("officer"),
  columnFace = surface("column");
function distantGuard(level: number) {
  const parts: T.BufferGeometry[] = [],
    res = [12, 6, 3][level],
    coat = 0x525e79;
  function piece(
    b: number,
    g: T.BufferGeometry,
    c: number,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    gear = 0,
  ) {
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    const count = g.attributes.position.count,
      colour = new T.Color(c),
      buf = new Float32Array(count * 4),
      idx = new Float32Array(count);
    for (let j = 0; j < count; j++) {
      colour.toArray(buf, j * 4);
      buf[j * 4 + 3] = b;
      idx[j] = gear;
    }
    g.setAttribute("part", new T.BufferAttribute(buf, 4));
    g.setAttribute("gear", new T.BufferAttribute(idx, 1));
    parts.push(g);
  }
  function ball(
    b: number,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    piece(b, new T.SphereGeometry(1, res, res / 2).scale(w, h, d), c, x, y, z);
  }
  function tube(
    b: number,
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    r2: number,
    h: number,
    depth = 1,
    rx = 0,
    rz = 0,
    gear = 0,
  ) {
    piece(
      b,
      new T.CylinderGeometry(r, r2, h, res, 1, true).scale(1, 1, depth),
      c,
      x,
      y,
      z,
      rx,
      0,
      rz,
      gear,
    );
  }
  const skin = 0x945033,
    steel = 0x526071,
    gold = 0xf5b451,
    red = 0xa41e14,
    leather = 0x391a15,
    black = 0x201918;
  function trim(
    b: number,
    c: number,
    y: number,
    r: number,
    d: number,
    h = 0.016,
  ) {
    tube(b, c, 0, y, 0, r, r, h, d);
  }
  ball(2, skin, 0, 0.048, 0, 0.112, 0.139, 0.128);
  tube(1, skin, 0, 0.59, 0, 0.106, 0.105, 0.14);
  tube(2, steel, 0, 0.189, 0, 0.018, 0.144, 0.185, 1);
  ball(2, black, 0, -0.018, -0.069, 0.095, 0.09, 0.081);
  if (level < 2) {
    for (let j = 0; j < 2; j++) {
      let geo = new T.TorusGeometry(0.152 - j * 0.002, 0.014, 5, 12).scale(
        1,
        1.03,
        1,
      );
      piece(
        2,
        geo,
        gold,
        0,
        0.12 + j * 0.013,
        0,
        pi / 2,
        0.1,
        j % 2 ? 0.21 : -0.17,
      );
    }
  }
  tube(1, coat, 0, 0.299, 0, 0.274, 0.176, 0.55, 0.7);
  tube(1, coat, 0, -0.119, 0, 0.179, 0.316, 0.43, 0.82);
  if (level !== 2) {
    ball(1, coat, 0, 0.488, 0, 0.291, 0.128, 0.197);
    trim(1, gold, -0.32, 0.317, 0.83, 0.026);
    trim(1, red, -0.293, 0.309, 0.83);
    trim(1, red, 0.051, 0.217, 0.84, 0.135);
    trim(1, gold, 0.006, 0.221, 0.84);
    trim(1, gold, 0.098, 0.222, 0.84);
    for (let side of [-1, 1]) {
      piece(
        1,
        new T.BoxGeometry(0.105, 0.68, 0.026),
        leather,
        0,
        0.306,
        side * 0.176,
        0,
        0,
        -0.68,
      );
      piece(
        1,
        new T.BoxGeometry(0.012, 0.68, 0.029),
        gold,
        0.041,
        0.336,
        side * 0.177,
        0,
        0,
        -0.68,
      );
    }
    tube(13, red, 0, -0.36, 0, 0.081, 0.062, 0.75, 0.32);
    tube(13, gold, 0, -0.706, 0, 0.065, 0.066, 0.031, 0.36);
  }
  for (let j = 0; j < 2; j++) {
    let i = 3 + 2 * j,
      a = 7 + j * 2;
    tube(i, 0x373237, 0, -0.2, 0, 0.124, 0.09, 0.45);
    tube(i + 1, leather, 0, -0.21, 0, 0.093, 0.063, 0.43);
    tube(a, coat, 0, -0.15, 0, 0.114, 0.081, 0.36);
    tube(a + 1, steel, 0, -0.16, 0, 0.08, 0.061, 0.36);
    if (level < 2) {
      ball(i + 1, leather, 0, -0.416, -0.05, 0.082, 0.067, 0.151);
      ball(a, coat, 0, 0.004, 0, 0.137, 0.143, 0.136);
      ball(a + 1, skin, 0, -0.344, 0, 0.07, 0.087, 0.068);
      trim(a + 1, gold, -0.27, 0.073, 1, 0.025);
      trim(a + 1, gold, -0.07, 0.085, 1);
      trim(i + 1, 0x825537, -0.12, 0.095, 1, 0.07);
    }
  }
  let curve = new T.CatmullRomCurve3([
    new T.Vector3(0, 0.1, 0),
    new T.Vector3(0, 0.5, 0),
    new T.Vector3(0.024, 0.74, 0),
    new T.Vector3(0.13, 1.09, 0),
  ]);
  piece(
    11,
    new T.TubeGeometry(curve, level === 2 ? 2 : 12, 0.034, 4, false).scale(
      1,
      1,
      0.35,
    ),
    0xd7e6ec,
    0,
    0,
    0,
    0,
    0,
    0,
    2,
  );
  if (level < 2) {
    tube(11, gold, 0, 0.08, 0, 0.024, 0.024, 0.21, 1, 0, pi / 2, 2);
    tube(11, leather, 0, -0.013, 0, 0.024, 0.024, 0.25);
    tube(11, 0x654024, 0, 0.33, 0, 0.052, 0.049, 1.52, 1, 0, 0, 3);
    tube(11, steel, 0, 1, 0, 0.03, 0.034, 0.73, 1, 0, 0, 3);
  }
  const R = 0.323;
  piece(
    12,
    new T.SphereGeometry(1, level ? 8 : 16, level === 2 ? 3 : 7).scale(
      R,
      R,
      0.095,
    ),
    0x1a2530,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
  );
  if (level < 2) {
    for (let r of [R, R * 0.86])
      piece(
        12,
        new T.TorusGeometry(r, 0.011, 4, 16),
        gold,
        0,
        0,
        -0.028,
        0,
        0,
        0,
        1,
      );
    for (let i = 0; i < 4; i++)
      piece(
        12,
        new T.SphereGeometry(0.042, 8, 5),
        gold,
        i % 2 ? 0.105 : -0.105,
        i < 2 ? 0.105 : -0.105,
        -0.092,
        0,
        0,
        0,
        1,
      );
  }
  return mergeVertices(mergeGeometries(parts));
}
export class Batch {
  mesh: T.Mesh;
  data: T.InstancedBufferAttribute;
  misc: T.InstancedBufferAttribute;
  performance = new T.InstancedBufferAttribute(new Float32Array(1300 * 4), 4);
  clock = { value: 0 };
  constructor(
    scene: T.Scene,
    level = 0,
    hero = false,
    capacity = 1300,
    lite = false,
  ) {
    const geo = new T.InstancedBufferGeometry();
    const source =
      level === 0 || level > 2
        ? costume(
            hero,
            level,
            mesh(
              hero
                ? "officer"
                : level === 3
                  ? "captain"
                  : level === 4
                    ? "scout"
                    : "guard",
            ),
          )
        : distantGuard(level);
    if (!source.attributes.surface)
      source.setAttribute(
        "surface",
        new T.BufferAttribute(
          new Float32Array(source.attributes.position.count * 4),
          4,
        ),
      );
    Object.assign(geo.attributes, source.attributes);
    geo.setIndex(source.index);
    this.data = new T.InstancedBufferAttribute(
      new Float32Array(capacity * 4),
      4,
    );
    this.misc = new T.InstancedBufferAttribute(
      new Float32Array(capacity * 4),
      4,
    );
    geo.setAttribute("pos", this.data);
    geo.setAttribute("motion", this.performance);
    geo.setAttribute("meta", this.misc);
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      defines: {
        LITE: lite ? 1 : 0,
        OFFICER: hero ? 1 : 0,
        DETAILED: level === 0 || level > 2 ? 1 : 0,
        FACE: level === 3 ? 1 : level === 4 ? 2 : 0,
      },
      uniforms: {
        cloth: { value: cloth },
        faceMap: { value: hero ? officerFace : columnFace },
        leather: { value: leather },
        skyTex: { value: skyTex },
        seconds: this.clock,
        metal: { value: metal },
        bones: { value: boneMap },
      },
      vertexShader: `
 attribute vec4 pos,meta,part,motion;uniform float seconds;
 attribute float gear;attribute vec4 surface;
 uniform highp sampler2D bones;
 varying vec3 v,N,P,local;varying float gloss,rough,ao,joint;flat varying float materialId;
 mat4 bone(int j,int i){return mat4(texelFetch(bones,ivec2(j,i),0),texelFetch(bones,ivec2(j+1,i),0),texelFetch(bones,ivec2(j+2,i),0),texelFetch(bones,ivec2(j+3,i),0));}
 void main(){
 float k=mod(meta.w,10.);
 if((gear==1.&&(k==2.||k==6.||k==7.))||(gear==2.&&k==2.)||(gear==3.&&k!=2.)){gl_Position=vec4(2.,2.,2.,1.);return;}
 local=position;vec3 rest=position;
 if(gear==2.&&meta.y<1.07&&fract(meta.y*221.)>.64){local.y*=1.56;local.x*=.28;}gloss=max(step(.75,part.r)*step(.44,part.g)*(1.-step(.66,part.b)),float(gear>0.));
 rough=.59;ao=.91;materialId=0.;joint=part.w;
 #if DETAILED == 1
 gloss=surface.x;rough=surface.y;ao=surface.z;materialId=surface.w;
 #endif
 int j=int(part.w)*4,i=int(meta.x);
 #if DETAILED == 0
 mat4 b=bone(j,int(meta.x+.5));
 #else
 mat4 b=bone(j,i)*(1.-fract(meta.x))+bone(j,i+1)*fract(meta.x);
 #endif
 #if DETAILED == 1
 if(motion.y>0. && part.w!=12.){
  mat4 old=bone(j,int(motion.x));
  b=old*motion.y+b*(1.-motion.y);
 }
 if(materialId==9.){
  float blink=max(0.,1.-abs(mod(seconds+meta.y*29.,3.67)-1.61)*11.);
  local.y-=blink*part.z*.009;
 }
 if(part.w==2.){
  float r=motion.z;
  local.xz=mat2(cos(r),sin(r),-sin(r),cos(r))*local.xz;
 }
 // The folded collar should clear the jaw when turning towards the pass.
 if(part.w==1. && local.y>.4 && (materialId==5. || materialId==8.)){
  local.y-=.048*smoothstep(.4,.6,local.y)*smoothstep(-.055,.1,-local.z);
 }
 if(part.w==1.&&local.y<-.03){
  float hem=smoothstep(.03,.42,-local.y);
  local.z+=hem*(.018*sin(local.x*23.+seconds*6.)+.041*motion.w*sin(meta.x*.274+local.x*6.));
 }
 if(surface.w==8.){
  float edge=smoothstep(.10,.76,local.z);
  local.x+=edge*(.08+.075*sin(seconds*3.7+local.y*8.)-.19*motion.w);
  local.y+=edge*(.127*sin(seconds*4.5+local.z*11.)+.18*motion.w);
  local.z+=edge*(.28*motion.w+.052*cos(seconds*3.+local.x*9.));
 }
 #endif
 float c=cos(pos.w),s=sin(pos.w);
 mat3 rot=mat3(c,0.,s,0.,1.,0.,-s,0.,c);
 #if OFFICER == 0
 if(part.w==12.){
 int wrist=8*4;
 mat4 fore=bone(wrist,i)*(1.-fract(meta.x))+bone(wrist,i+1)*fract(meta.x);
 b=fore*mat4(vec4(-1.,0.,0.,0.),vec4(0.,0.,-1.,0.),vec4(0.,-1.,0.,0.),vec4(-.12,-.31,0.,1.));
 }
 #endif
 if(part.w==13.)local.x+=.11*sin(local.y*6.+meta.x*.25)*local.y;
 if(gear==3.&&i/24==17){
    b=mat4(vec4(1.,0.,0.,0.),vec4(0.,0.,-1.,0.),vec4(0.,1.,0.,0.),vec4(.16,1.393,-.19,1.));
 }
 if(part.w==1.&&local.y<0.)local.z+=.057*cos(meta.x*.33+local.x*9.)*local.y;
 P=pos.xyz+rot*(b*vec4(local,1.)).xyz*meta.y;
 N=rot*mat3(b)*normal;
 if(materialId==9.)local=vec3(part.xy,rest.z);
 v=part.rgb;
 if(materialId==1.||(abs(part.b-.184)<.01&&part.r<.11)){
 float dye=fract(meta.y*371.);
 v=dye<.33?vec3(.045,.096,.154):dye<.65?vec3(.25,.119,.039):dye<.85?vec3(.083,.124,.102):vec3(.33,.244,.175);
 v*=.72+dye*.44;
 if(k==5.)v=vec3(.49,.16,.024);
 if(k==3.||k==4.||k==6.)v=vec3(.28,.012,.033);
 }
 v+=meta.z*vec3(.6,.19,.036);
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`,
      fragmentShader: `
uniform sampler2D cloth,metal,leather,skyTex,faceMap;
${mist}
 varying vec3 v,N,P,local;
 varying float gloss,rough,ao,joint;flat varying float materialId;
 float square(float a){return a*a;}
 void main(){
 vec3 n=normalize(N),view=normalize(cameraPosition-P),l=normalize(vec3(.27,.48,-1.));
 if(dot(n,view)<0.)n=-n;
 // Warm light wraps around thin edges, attenuated by local occlusion.
 float wrap=max(0.,.42-dot(n,l))*(1.-smoothstep(-.8,-.1,dot(n,l)));
 float thin=pow(1.-clamp(dot(n,view),0.,1.),2.)*max(0.,dot(-view,l));
 vec3 scatter=vec3(.35,.085,.033)*thin*wrap*ao;
 float occlusion=ao;
 float textile=1.-step(.4,gloss);
 vec3 pigment=v;
 #if LITE == 1
 // Keep the lighter shader, including the materials that read in close-up.
 #if OFFICER == 1
 vec2 detailUv=local.xy*2.4+local.z*vec2(.83,1.2);
 float detail=texture2D(metal,detailUv).r;
 float weave=texture2D(cloth,detailUv).r;
 if(materialId!=9.)pigment*=mix(.69+weave*.95,.42+detail*1.05,gloss);
 #endif
 if(materialId==9.){
    vec2 face=local.xy;
   #if OFFICER == 0
    face.x=(face.x+float(FACE))/3.;
    #endif
    pigment=texture2D(faceMap,face).rgb;
    occlusion=.9;
 }
 float nl=max(dot(n,l),0.);
 float rim=1.-clamp(dot(n,view),0.,1.);
 vec3 key=vec3(1.,.62,.32);
 vec3 ambient=mix(vec3(.28,.21,.15),vec3(.58,.65,.81),.5+.5*n.y);
 float spec=pow(max(dot(normalize(view+l),n),0.),mix(48.,9.,rough));
 vec3 col=(ambient+key*(1.8*nl+rim*rim*.27))*pigment;
 col+=gloss*(key*spec+pigment*(rim*rim*.85+.16));
 if(materialId==9.)col=pigment*(.61+ambient*.61+key*nl*.69)+vec3(.05*spec);
 if(materialId==2. || materialId==9.)col+=scatter;
 col*=.60+.4*smoothstep(.0,.42,P.y);
 #if OFFICER == 1
 col+=key*rim*rim*(.12+.3*nl);
 col+=vec3(.055,.034,.018)*pigment*max(0.,-n.y);
 #endif
 gl_FragColor=vec4(haze(col*occlusion,P),1.);
 #else
 float age=0.;
 vec2 uv=local.xy*1.9+local.z*vec2(.93,1.37);
 float shine=rough;
 #if DETAILED == 1
 float cut=texture2D(metal,uv*.71).r;
 float creases=texture2D(leather,uv*1.53).r;
 float grain=texture2D(cloth,uv*.76).r;
 float grime=texture2D(metal,uv*.33+vec2(.26,.02)).g;
 age=mix(cut*.71+grime*.28,creases*3.4+.4*grain,textile);
 float stain=1.-smoothstep(.12,1.05,P.y+grime*.72+age*.34);
 pigment*=mix(.57+age*1.24,.85+grain*.62+creases*.9,textile);
 pigment=mix(pigment,vec3(.105,.054,.026),.66*stain);
 if(materialId==4.) pigment*=.36+creases*7.;
 if(materialId==3.) pigment*=.88+.78*cut;
 if(materialId==2.)pigment*=vec3(.81,.68,.58);
 if(materialId==6.||materialId==5.||materialId==8.||materialId==1.||
    (materialId==0.&&gloss<.1)){
    float fibre=texture2D(cloth,uv*3.82).r;
    float fade=texture2D(metal,uv*1.65).r;
    float fleck=.53+.39*fade+.48*fibre;
    pigment*=fleck*vec3(.76,.74,.75);
    age+=.28*(fibre+.55*fade);
 }
 if(materialId==9.){
   vec2 portrait=local.xy;
   #if OFFICER == 0
   portrait.x=(portrait.x+float(FACE))/3.;
   #endif
   pigment=texture2D(faceMap,portrait).rgb;
   occlusion=mix(.86,1.,occlusion);
   age=.06;
 }
 if(materialId==7.){
  pigment=mix(pigment*vec3(1.,.83,.65),vec3(.17,.072,.023),smoothstep(.21,.52,cut)*.87);
  pigment*=.53+min(1.,grime*4.);
 }
 if(materialId==8.||materialId==5.)pigment*=.66+.71*cut;
 if(materialId==1.||materialId==6.){
   // Bias-cut padded cotton. Fade the stitches as they approach a pixel.
   vec2 bias=vec2(uv.x+uv.y,uv.x-uv.y)*8.;
   vec2 gap=abs(fract(bias)-.5);
   float seam=1.-smoothstep(.0,.085,min(gap.x,gap.y));
   float visible=1.-smoothstep(.09,.5,length(fwidth(bias)));
   pigment*=1.-visible*(.36*seam+.09*cos(6.283*bias.x)*cos(6.283*bias.y));
   age+=seam*.08*visible;
 }
 // Perturb using the screen-space gradient of measured surface wear.
 vec3 dpdx=dFdx(P),dpdy=dFdy(P),r1=cross(dpdy,n),r2=cross(n,dpdx);
 float det=dot(dpdx,r1);
 vec3 slope=(r1*dFdx(age)+r2*dFdy(age))*sign(det);
 n=normalize(max(abs(det),.00000005)*n-.0026*slope);
 shine=clamp(rough+.28*age-.058,.16,.94);
 #endif
 vec3 halfV=normalize(l+view);
 float nv=max(.001,dot(n,view));
 float grazing=pow(1.-min(nv,1.),3.6);
 float nl=max(dot(n,l),0.);
 float nh=max(dot(n,halfV),0.);
 float diffuse=max(dot(n,l)*.90+.1,0.);
 vec3 key=vec3(1.,.558,.228);
 vec3 sky=mix(vec3(.22,.135,.089),vec3(.48,.60,.8),.5+.5*n.y);
 float broad=max(dot(n,normalize(vec3(-.72,.55,.55))),0.);
 sky+=vec3(.3,.28,.27)*broad;
 vec3 albedo=pigment*(1.-gloss*.82);
 vec3 col=albedo*(sky+key*diffuse*3.45)*occlusion;
 vec3 F0=mix(vec3(.035),pigment,gloss);
 vec3 F=F0+(1.-F0)*pow(1.-max(dot(view,halfV),0.),5.);
 float a2=square(square(shine));
 float D=a2/(3.14159*square(nh*nh*(a2-1.)+1.));
 float k=square(shine+1.)*.125;
 float G=nl/(4.*mix(nv,1.,k)*mix(nl,1.,k));
 col+=key*min(3.8,D*G*4.6)*F*occlusion;
 vec3 env=sky;
 #if DETAILED == 1
 vec3 ray=reflect(-view,n);
 vec2 st=vec2(.5+atan(ray.z,ray.x)*.15915494,.5+asin(clamp(ray.y,-1.,1.))*.31831);
 env+=textureLod(skyTex,st,shine*5.).rgb*1.55;
 #endif
 col+=env*mix(F0,vec3(.46),grazing)*(.82-shine*.68)*occlusion;
 if(materialId==3.)col=mix(pigment*(sky*.76+key*nl*1.7)*occlusion,col,.064);
 col+=key*grazing*(.012+nl*1.58)*occlusion*(materialId==3.?.21:1.);
 if(materialId==9.||materialId==2.){
   col=pigment*(vec3(.52,.49,.51)+sky*.6+vec3(.78,.68,.51)*nl)*occlusion+min(vec3(.023),F*D*G);
 }
 if(materialId==9.||materialId==2.)col+=scatter;
 if(materialId==8.)col+=vec3(.34,.055,.013)*thin;
 #if OFFICER == 1
 col+=key*grazing*.105+albedo*vec3(.13,.073,.034)*max(0.,-n.y);
 #endif
 col*=.66+.34*smoothstep(.0,.46,P.y);
 col=haze(col,P);
 gl_FragColor=vec4(col,1.);
 #endif
 #include <colorspace_fragment>
 }
`,
    });
    this.mesh = new T.Mesh(geo, mat);
    // The depth pass must sample the same joint texture as the colour pass.
    if (level === 0 || level > 2) {
      this.mesh.castShadow = true;
      const depth = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
        side: T.DoubleSide,
      });
      depth.customProgramCacheKey = () =>
        hero ? "officer-depth" : "guard-depth";
      depth.onBeforeCompile = (s) => {
        s.uniforms.bones = mat.uniforms.bones;
        s.uniforms.seconds = this.clock;
        s.vertexShader =
          "#define OFFICER " +
          Number(hero) +
          "\n#define DETAILED 1\nvarying vec2 vHighPrecisionZW;\n" +
          mat.vertexShader.replace(
            "vec4(P,1.);",
            "vec4(P,1.); vHighPrecisionZW=gl_Position.zw;",
          );
      };
      this.mesh.customDepthMaterial = depth;
    }
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  count = 0;
  add(b: Body, scale = 1, dt = 0, time = 0) {
    this.clock.value = time;
    const frame = animation(b, time);
    if (
      b.lastFrame >= 0 &&
      Math.floor(b.lastFrame / 24) !== Math.floor(frame / 24)
    ) {
      b.blendFrame = b.lastFrame;
      b.fade = b.state === "strike" || b.state === "swing" ? 0.045 : 0.11;
    }
    b.lastFrame = frame;
    b.fade = Math.max(0, b.fade - dt);
    if (!Number.isFinite(b.facing)) b.facing = b.a;
    b.facing +=
      diff(b.a, b.facing) * Math.min(1, dt * (b.state === "idle" ? 14 : 32));
    this.performance.setXYZW(
      this.count,
      b.blendFrame,
      Math.min(0.78, b.fade * 8),
      Math.max(-0.57, Math.min(0.57, diff(b.a, b.facing))) + b.look,
      Math.min(1, b.speed * 0.2),
    );
    this.data.setXYZW(this.count, b.x, b.y - 0.032, -b.z, b.facing);
    this.misc.setXYZW(
      this.count++,
      frame,
      scale,
      Math.max(0, b.flash * 6),
      b.phase === 3
        ? 6
        : b.kind === 0 && b.id % 3 !== 0 && scale < 1.08
          ? 7
          : b.kind,
    );
  }
  flush() {
    (this.mesh.geometry as T.InstancedBufferGeometry).instanceCount =
      this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    for (const buffer of [this.data, this.misc, this.performance]) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, this.count * 4);
      buffer.needsUpdate = true;
    }
    this.count = 0;
  }
}
export class Army {
  rows: Body[] = [];
  levels: Batch[];
  private clip = new T.Frustum();
  private screen = new T.Matrix4();
  private bounds = new T.Sphere(new T.Vector3(), 2.35);
  visible = 0;
  ratio = 1;
  constructor(
    scene: T.Scene,
    public total: number,
    private lite = false,
  ) {
    this.levels = [0, 1, 2, 3, 4].map(
      (i) => new Batch(scene, i, false, 1300, lite),
    );
    for (let j = 0; j < total; j++) {
      let b = new Body();
      b.id = j + 313;
      b.x = (j % 16) * 1.22 - 9 + Math.sin(2.6 * j) * 0.46;
      b.z = 18 + Math.floor(j / 16) * 2 + Math.cos(j) * 0.67;
      b.walk = j * 1.37;
      b.a = pi;
      b.kind = j % 7 === 2 ? 1 : 0;
      this.rows.push(b);
    }
  }
  render(
    units: Body[],
    h: Body,
    c: T.Camera,
    dt: number,
    advance: boolean,
    allies: Body[] = [],
    stage = 1,
    time = 0,
  ) {
    c.updateMatrixWorld();
    this.screen.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    this.clip.setFromProjectionMatrix(this.screen);
    this.visible = 0;
    let cx = c.position.x - h.x,
      cz = -c.position.z - h.z,
      dist = Math.hypot(cx, cz);
    const add = (b: Body) => {
      let x = b.x - h.x,
        z = b.z - h.z,
        depth = (x * cx + z * cz) / dist;
      if (
        depth > dist - 1.64 ||
        (depth > 0 && Math.abs(x * cz - z * cx) / dist < 1.26)
      )
        return;
      this.bounds.center.set(b.x, b.y + 1, -b.z);
      if (!this.clip.intersectsSphere(this.bounds)) return;
      this.visible++;
      let d = (x * x + z * z) / (this.ratio * this.ratio);
      const near = x * x + z * z < (this.lite ? 9 : 18) || d < 64;
      const leader = b.kind === 3 || b.kind === 4;
      const style =
        leader && x * x + z * z < 225
          ? 3
          : near
            ? b.kind === 5 || b.kind === 2 || (b.kind === 0 && b.id % 3 === 1)
              ? 4
              : 0
            : d < 484
              ? 1
              : 2;
      this.levels[style].add(
        b,
        b.kind >= 3 && b.kind < 5
          ? 1.19
          : 0.93 + 0.12 * (0.5 + 0.5 * Math.cos(b.id * 27)),
        advance ? dt : 0,
        time,
      );
    };
    for (let b of units)
      if (
        (stage !== 0 || b.z > 6) &&
        (b.hp > 0 || b.t > -0.6 || b.state === "kneel")
      )
        add(b);
    for (let b of allies) if (stage !== 0 || Math.abs(b.x) < 9.7) add(b);
    if (stage < 3)
      for (let i = 0; i < this.total * this.ratio; i++) {
        let b = this.rows[i];
        if (advance) b.walk += dt * (2.7 + (i % 17) * 0.17);
        if (b.z > h.z + (stage === 2 ? 23 : 15) && b.z < h.z + 145) {
          b.speed = 1;
          b.a = pi + 0.18 * Math.cos(i * 6.1);
          add(b);
        }
      }
    for (let l of this.levels) l.flush();
  }
}

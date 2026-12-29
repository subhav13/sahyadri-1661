import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { mist, surface } from "./light";

// Flow runs across the trail. Distort reflected light at two ripple scales.
export function stream(mirror: boolean) {
  const time = { value: 0 };
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time,
      textureMatrix: { value: new T.Matrix4() },
      tDiffuse: { value: null as T.Texture | null },
      reflectionGain: { value: 0 },
      bed: { value: surface("brown_mud_03") },
      skyTex: { value: surface("spruit_sunrise") },
    },
    vertexShader: `
     varying vec3 pos; varying vec2 st;
     uniform mat4 textureMatrix;
     varying vec4 reflected;
     void main(){
       reflected=textureMatrix*vec4(position,1.);
       st=uv;
       pos=(modelMatrix*vec4(position,1.)).xyz;
       gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
     }`,
    fragmentShader:
      mist +
      `
     varying vec3 pos; varying vec2 st;
     uniform float time;
     uniform sampler2D bed,skyTex,tDiffuse;
     varying vec4 reflected;
     uniform float reflectionGain;
     void main(){
       vec3 V=normalize(cameraPosition-pos);
       vec2 uv=pos.xz*vec2(.42,.94);
       float ch=texture2D(bed,uv-vec2(.16,.013)*time).r;
       float w=texture2D(bed,uv.yx*1.77+vec2(-.011,.17)*time).r;
       vec3 n=normalize(vec3((ch-.093)*1.38,1.,(w-.107)*1.22+.031*sin(uv.y*24.+ch*11.)));
       vec3 ray=reflect(-V,n);
       vec2 skyUV=vec2(.5+atan(ray.z,ray.x)*.159155,.5+asin(ray.y)*.31831);
       vec3 light=texture2D(skyTex,skyUV).rgb;
       if(reflectionGain>0. && reflected.w>0.) {
         vec2 at=reflected.xy/reflected.w+n.xz*.045;
         vec2 edge=min(at,1.-at);
         float weight=smoothstep(.0,.045,min(edge.x,edge.y));
         light=mix(light,texture2D(tDiffuse,clamp(at,0.,1.)).rgb,weight*reflectionGain);
       }
       float grazing=pow(1.-max(0.,dot(V,n)),4.);
       float sun=max(0.,dot(ray,normalize(vec3(.116,.148,-1.))));
       vec3 color=mix(vec3(.042,.069,.071)+.1*ch,light*.81,.34+.61*grazing);
       color+=vec3(1.,.64,.32)*(.68*pow(sun,24.)+2.8*pow(sun,450.));
       float edge=abs(st.y-.5)*2.+.096*sin(pos.x*2.1)+.21*(ch-.12);
       gl_FragColor=vec4(haze(color,pos),(.52+.44*grazing)*(1.-smoothstep(.81,1.,edge)));
       #include <colorspace_fragment>
     }`,
  });
  const geo = new T.PlaneGeometry(35, 6);
  if (!mirror) return { time, pool: new T.Mesh(geo, material) };
  // Reuse Three's oblique clip plane. Only pay for the second camera when
  // the stream is visible nearby on High. Keep the same animated water shader.
  const pool = new Reflector(geo, {
    textureWidth: 512,
    textureHeight: 288,
    multisample: 0,
    clipBias: 0.002,
  });
  const original = pool.material as T.ShaderMaterial;
  material.uniforms.textureMatrix = original.uniforms.textureMatrix;
  material.uniforms.tDiffuse = original.uniforms.tDiffuse;
  pool.material = material;
  original.dispose();
  const draw = pool.onBeforeRender.bind(pool);
  pool.onBeforeRender = (renderer, scene, cam, geometry, mat, group) => {
    const dist = Math.abs(cam.position.z - pool.position.z);
    const weight = 1 - T.MathUtils.smoothstep(dist, 9, 15);
    material.uniforms.reflectionGain.value = weight;
    if (weight > 0) draw(renderer, scene, cam, geometry, mat, group);
  };
  return { time, pool };
}

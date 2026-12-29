import * as T from "three";

// Linear HDR scene, a small bright pass and a depth-aware contrast pass.
// Keep all buffers at their current size between frames.
const vertexShader = `varying vec2 st;
 void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export class Lens {
  private scene = new T.Scene();
  private camera = new T.OrthographicCamera();
  private raw = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: 4,
  });
  private glare = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
  });
  private step = new T.Vector2();
  private uniforms = {
    src: { value: this.raw.texture },
    sizes: { value: this.step },
    flare: { value: this.glare.texture },
    depthMap: { value: new T.DepthTexture(1, 1) },
    strength: { value: 0 },
  };
  private extract = new T.ShaderMaterial({
    vertexShader,
    uniforms: { src: this.uniforms.src, sizes: this.uniforms.sizes },
    fragmentShader: `
  varying vec2 st;uniform sampler2D src;uniform vec2 sizes;
  void main(){
   vec3 bright=vec3(0.);
   for(int i=0;i<9;i++){
     vec2 dir=vec2(cos(float(i)*2.4),sin(float(i)*2.4));
     vec3 p=texture2D(src,st+dir*sizes*(1.+float(i)*.65)).rgb;
     bright+=clamp(p-.68,0.,2.);
   }
   gl_FragColor=vec4(bright/9.,1.);
  }`,
  });
  private grade = new T.ShaderMaterial({
    vertexShader,
    uniforms: this.uniforms,
    fragmentShader: `
  varying vec2 st; uniform sampler2D src,depthMap,flare;uniform vec2 sizes;uniform float strength;
  float depth(vec2 at){return 23.4/(260.-259.91*texture2D(depthMap,at).r);}
  void main(){
    vec3 raw=texture2D(src,st).rgb;
    float z=depth(st);
    float ao=0.;
    vec3 halo=vec3(0.);
    for(int i=0;i<10;i++){
      float r=float(i)+.5;
      vec2 dir=vec2(cos(r*2.4),sin(r*2.4));
      float nearZ=depth(st+dir*sizes*min(21.,(2.+r*3.)/max(1.,z*.28)));
      float dz=z-nearZ;
      ao+=smoothstep(.028,.15,dz)*(1.-smoothstep(.16,.86,dz));
      halo+=texture2D(flare,st+dir*sizes*(r*3.6)).rgb;
    }
    vec3 c=raw*(1.-min(.32,ao*.055))+halo*.020;
    // Split warm highlights from blue-green shade, preserving neutral silk.
    float l=dot(c,vec3(.2126,.7152,.0722));
    c*=mix(vec3(.84,.95,1.09),vec3(1.13,1.01,.88),smoothstep(.035,.52,l));
    c=max(vec3(.001),c-.003);
    c*=.8;
    c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),.0,1.);
    c=mix(vec3(dot(c,vec3(.23,.7,.07))),c,.91);
    vec2 p=st-.5;
    c*=1.-(.45+strength*.43)*dot(p,p);
    c+=.004*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`,
  });
  private quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.grade);
  constructor(samples = 4) {
    this.raw.samples = samples;
    this.raw.depthTexture = this.uniforms.depthMap.value;
    this.scene.add(this.quad);
    this.quad.frustumCulled = false;
  }
  render(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.Camera,
    focus: number,
  ) {
    const w = renderer.domElement.width,
      h = renderer.domElement.height;
    this.step.set(1 / w, 1 / h);
    this.raw.setSize(w, h);
    this.glare.setSize(Math.ceil(w / 5), Math.ceil(h / 5));
    this.uniforms.strength.value = focus;
    renderer.setRenderTarget(this.raw);
    renderer.render(scene, camera);
    renderer.setRenderTarget(this.glare);
    this.quad.material = this.extract;
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(null);
    this.quad.material = this.grade;
    renderer.render(this.scene, this.camera);
  }
}

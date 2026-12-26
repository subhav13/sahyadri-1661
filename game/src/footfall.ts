import * as T from "three";
import { Body, sin, cos } from "./config";

// A fixed pool of camera-facing wisps for foot strikes, displaced silt and smoke.
const count = 96;
export class Footfall {
  private ticks = new WeakMap<Body, number>();
  private index = 0;
  private quads = new T.InstancedBufferGeometry();
  private origins = new T.InstancedBufferAttribute(
    new Float32Array(count * 4),
    4,
  );
  private motion = new T.InstancedBufferAttribute(
    new Float32Array(count * 4),
    4,
  );
  private clock = { value: 10 };
  constructor(scene: T.Scene) {
    const plane = new T.PlaneGeometry(1, 1);
    this.quads.index = plane.index;
    this.quads.attributes = {
      ...plane.attributes,
      origin: this.origins,
      drift: this.motion,
    };
    this.quads.instanceCount = count;
    const puffs = new T.Mesh(
      this.quads,
      new T.ShaderMaterial({
        uniforms: { now: this.clock },
        transparent: true,
        depthWrite: false,
        vertexShader: `
        uniform float now;
        attribute vec4 origin,drift;
        varying vec2 point;
        varying float alpha,kind;
        void main(){
          kind=drift.w;
          float dt=now-origin.w;
          float life=dt/(kind>1.5?1.5:(kind>.5?.37:.81));
          if(life>1.){gl_Position=vec4(-2.,0.,0.,1.);return;}
          alpha=(1.-life)*min(1.,.18+life*8.)*(kind>1.5?.44:.3);
          vec3 pos=origin.xyz+drift.xyz*dt;
          if(kind==1.)pos.y-=dt*dt*4.35;
          float radius=(.17+sqrt(life)*.84)*(kind>1.5?1.85:kind>.5?.48:1.);
          vec4 p=viewMatrix*vec4(pos,1.);
          p.xy+=position.xy*radius*vec2(1.,kind<.5?.66:1.);
          point=uv-.5;
          gl_Position=projectionMatrix*p;
        }`,
        fragmentShader: `
        varying vec2 point;
        varying float alpha,kind;
        void main(){
          float edge=length(point+.035*sin(28.*point.yx+16.*point));
          float a=alpha*(1.-smoothstep(.02,.46,edge));
          gl_FragColor=vec4(kind<.5?vec3(.61,.35,.15):vec3(.71,.69,.61),a);
          #include <colorspace_fragment>
        }`,
      }),
    );
    puffs.frustumCulled = false;
    scene.add(puffs);
  }
  emit(b: Body, smoke = false) {
    const kind = smoke ? 2 : Math.abs(b.z - 44 - 0.18 * b.x) < 2.92 ? 1 : 0;
    const foot = Math.floor(b.walk / Math.PI) % 2 ? 0.14 : -0.14;
    const off = smoke ? 1.29 : -0.18,
      c = cos(b.a),
      s = sin(b.a);
    const j = this.index++ % count;
    this.origins.setXYZW(
      j,
      b.x + s * off + c * (smoke ? 0.16 : foot),
      b.y + (smoke ? 1.39 : 0.09),
      -b.z - c * off + s * (smoke ? 0.16 : foot),
      this.clock.value,
    );
    const push = smoke ? Math.random() * 1.4 + 0.3 : -0.19;
    this.motion.setXYZW(
      j,
      s * push + Math.random() * 0.54 - 0.15,
      kind === 1 ? 1.48 : smoke ? 0.57 : 0.27,
      -c * push + Math.random() * 0.5 - 0.25,
      kind,
    );
    this.motion.needsUpdate = this.origins.needsUpdate = true;
  }
  private foot(b: Body) {
    if (b.speed < 1.3 || b.y > 0.2) return;
    const phase = Math.floor(b.walk / Math.PI);
    if (this.ticks.get(b) === phase) return;
    this.ticks.set(b, phase);
    this.emit(b);
  }
  update(dt: number, h: Body, army: Body[]) {
    if (!dt) return;
    this.clock.value += dt;
    this.foot(h);
    for (const b of army) if (b.dist < 10 && b.hp > 0) this.foot(b);
  }
}

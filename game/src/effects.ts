import { Footfall } from "./footfall";
import * as T from "three";
import { Body, cos, sin, tau } from "./config";
export class Effects {
  private steps: Footfall;
  shake = 0;
  idx = 0;
  sparks = Array.from({ length: 300 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    a: 0,
    v: 0,
    t: 0,
  }));
  mesh = new T.InstancedMesh(
    new T.OctahedronGeometry(0.011),
    new T.MeshBasicMaterial({ color: 0xffda68 }),
    300,
  );
  ring = new T.Mesh(
    new T.RingGeometry(4.91, 5, 80),
    new T.MeshBasicMaterial({ color: 0xffc152, side: 2 }),
  );
  warns = new T.InstancedMesh(
    new T.OctahedronGeometry(0.11),
    new T.MeshBasicMaterial({ color: 0xff3c12 }),
    10,
  );
  dummy = new T.Object3D();
  trail = new T.Mesh(
    new T.RingGeometry(1.52, 2.08, 36, 1, 0, 2.3),
    new T.MeshBasicMaterial({
      color: 0xffeaad,
      transparent: true,
      opacity: 0.4,
      side: 2,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  constructor(scene: T.Scene) {
    this.steps = new Footfall(scene);
    const geom = this.trail.geometry,
      p = geom.attributes.position;
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      let u = (i % 37) / 36,
        k = i < 37 ? 1 + 0.35 * (1 - u) : 1;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, 0.5 * u);
      colors.push(i < 37 ? 0 : 1, i < 37 ? 0 : 0.9, i < 37 ? 0 : 0.55);
    }
    geom.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    this.trail.material.vertexColors = true;
    scene.add(this.trail, this.mesh, this.warns, this.ring);
    this.mesh.frustumCulled = this.warns.frustumCulled = false;
    this.ring.rotation.x = -Math.PI / 2;
  }
  fire(type: string, b: Body) {
    if (type === "shot") for (let j = 0; j < 4; j++) this.steps.emit(b, true);
    if (type === "heavy" || type === "dash") this.steps.emit(b);
    if (type === "rout") {
      for (let i = 0; i < 220; i++) {
        let p = this.sparks[this.idx++ % 300];
        p.x = b.x;
        p.y = 1;
        p.z = -b.z;
        p.a = Math.random() * tau;
        p.v = 5 + Math.random() * 8;
        p.t = 0.62 + Math.random() * 0.81;
      }
      return;
    }
    if (!["hit", "heavy", "hurt", "guard", "parry"].includes(type)) return;
    this.shake = type === "heavy" ? 0.12 : 0.06;
    for (let i = 0; i < 14; i++) {
      let p = this.sparks[this.idx++ % 300];
      p.x = b.x;
      p.y = 1;
      p.z = -b.z;
      p.a = Math.random() * tau;
      p.v = Math.random() * 6;
      p.t = 0.18 + Math.random() * 0.22;
    }
  }
  draw(dt: number, u: Body[], h: Body) {
    this.steps.update(dt, h, u);
    let t = this.trail;
    t.visible = ["strike", "sweep", "storm"].includes(h.state);
    t.rotation.set(-1.53, h.a, 0, "YXZ");
    t.rotateZ(
      h.state === "strike"
        ? 1.6 - h.p * 2.55
        : -h.p * tau * (h.state === "storm" ? 10 : 1),
    );
    t.position.set(h.x, 1, -h.z);
    t.material.opacity = h.state === "storm" ? 0.29 : 0.23 * sin(h.p * 3.14);
    this.shake *= Math.exp(-dt * 15);
    let o = this.dummy,
      i = 0;
    for (let p of this.sparks)
      if ((p.t -= dt) > 0) {
        p.x += cos(p.a) * dt * 4;
        p.z += sin(p.a) * dt * 4;
        p.y += (p.v -= dt * 16) * dt;
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(0, -p.a, p.v * 0.12);
        o.scale.set(5, 0.7, 0.7);
        o.updateMatrix();
        this.mesh.setMatrixAt(i++, o.matrix);
      }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    i = 0;
    for (let b of u)
      if (b.state === "wind") {
        o.position.set(b.x, 2.18, -b.z);
        o.rotation.set(0, 0, 0);
        o.scale.set(0.65, 0.83 + b.p * 0.91, 0.65);
        o.updateMatrix();
        this.warns.setMatrixAt(i++, o.matrix);
      }
    this.warns.count = i;
    this.warns.instanceMatrix.needsUpdate = true;
  }
}

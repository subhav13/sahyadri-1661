import { Footfall } from "./footfall";
import * as T from "three";
import { Body, cos, sin, pi, tau } from "./config";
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
    speed: 4,
    steel: false,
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
  flint = new T.Color(0.89, 1.35, 3.1);
  ember = new T.Color(1, 0.57, 0.18);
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
    scene.add(this.trail, this.mesh, this.ring);
    this.mesh.frustumCulled = false;
    this.ring.rotation.x = -Math.PI / 2;
  }
  fire(type: string, b: Body, hero: Body) {
    if (type === "shot") for (let j = 0; j < 4; j++) this.steps.emit(b, true);
    if (type === "heavy" || type === "dash") this.steps.emit(b);
    if (type === "rout") {
      for (let i = 0; i < 220; i++) {
        let p = this.sparks[this.idx++ % 300];
        p.x = b.x;
        p.y = 1;
        p.z = -b.z;
        p.a = Math.random() * tau;
        p.steel = false;
        p.speed = 4;
        p.v = 5 + Math.random() * 8;
        p.t = 0.62 + Math.random() * 0.81;
      }
      return;
    }
    if (!["hit", "heavy", "hurt", "guard", "parry"].includes(type)) return;
    this.shake = type === "heavy" ? 0.12 : 0.06;
    const angle = b === hero ? hero.a : Math.atan2(b.x - hero.x, b.z - hero.z);
    const offset = b === hero ? 0.54 : -0.3;
    const steel = type === "parry" || type === "guard";
    const count = type === "parry" ? 23 : steel ? 12 : type === "heavy" ? 8 : 5;
    for (let i = 0; i < count; i++) {
      let p = this.sparks[this.idx++ % 300];
      p.steel = steel;
      p.x = b.x + sin(angle) * offset;
      p.z = -b.z - cos(angle) * offset;
      p.y = 1.15 + b.y;
      p.a = angle - pi / 2 + sin(i * 5.12 + b.id) * 1.31;
      p.v = 1.21 + 2.5 * cos(i * 1.3);
      p.speed =
        (2.4 + 1.54 * sin(i * 3.8)) *
        (type === "heavy" || type === "parry" ? 1.4 : 1);
      p.t = 0.14 + (0.13 * (i % 6)) / 5;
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
        p.x += cos(p.a) * dt * p.speed;
        p.z += sin(p.a) * dt * p.speed;
        p.y += (p.v -= dt * 16) * dt;
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(0, -p.a, Math.atan2(p.v, p.speed), "YXZ");
        o.scale.set(
          (p.steel ? 2.25 : 1.4) * p.speed * Math.min(1, p.t * 7),
          0.95,
          0.95,
        );
        o.updateMatrix();
        this.mesh.setColorAt(i, p.steel ? this.flint : this.ember);
        this.mesh.setMatrixAt(i++, o.matrix);
      }
    this.mesh.count = i;
    if (i && this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

import * as T from "three";
import type { Game } from "./game";
import { sin, cos, tau, max, min, type Body } from "./config";
export class Field {
  arrows = new T.InstancedMesh(
    new T.CylinderGeometry(0.011, 0.016, 0.85, 4),
    new T.MeshBasicMaterial({ color: 0x49200b }),
    120,
  );
  shields = new T.InstancedMesh(
    new T.CylinderGeometry(0.32, 0.3, 0.09, 12),
    new T.MeshStandardMaterial({ color: 0x222733 }),
    100,
  );
  blades = new T.InstancedMesh(
    new T.BoxGeometry(0.057, 0.04, 1.13),
    new T.MeshStandardMaterial({ color: 0x9b9793 }),
    150,
  );
  line = new T.Mesh(
    new T.BoxGeometry(0.024, 0.024, 1),
    new T.MeshBasicMaterial({ color: 0xff3c11 }),
  );
  flare = new T.Mesh(
    new T.SphereGeometry(0.081),
    new T.MeshBasicMaterial({ color: 0xffaa25 }),
  );
  wave = new T.Mesh(
    new T.RingGeometry(0.9, 1, 96),
    new T.MeshBasicMaterial({
      color: 0xffc556,
      opacity: 0.54,
      blending: T.AdditiveBlending,
      transparent: true,
      side: 2,
      depthWrite: false,
    }),
  );
  timer = 0;
  embedded = 0;

  index = 0;
  o = new T.Object3D();
  stage = -1;
  constructor(
    scene: T.Scene,
    public g: Game,
  ) {
    for (const b of [this.shields, this.blades, this.arrows]) {
      b.count = 0;
      b.frustumCulled = false;
      scene.add(b);
    }
    this.wave.rotation.x = -Math.PI / 2;
    scene.add(this.line, this.flare, this.wave);
  }
  event(s: string, b: Body) {
    if (s === "rain") this.embedded = 1.35;
    if (s === "drop" || s === "break" || s === "rout") {
      let o = this.o,
        mesh = s === "break" || b.kind === 1 ? this.shields : this.blades;
      o.position.set(b.x, 0.115, -b.z + 0.4);
      o.rotation.set(0, b.id * 4, 0);
      o.updateMatrix();
      mesh.setMatrixAt(this.index++ % mesh.instanceMatrix.count, o.matrix);
      mesh.count = min(mesh.instanceMatrix.count, this.index);
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (s === "rout") {
      this.wave.position.set(b.x, 0.21, -b.z);
      this.timer = 0.94;
    }
  }
  update(dt: number) {
    const g = this.g,
      h = g.h,
      o = this.o;
    if (this.stage !== g.stage || g.elapsed < 0.04) {
      this.stage = g.stage;
      this.embedded = 0;
      this.index =
        this.shields.count =
        this.arrows.count =
        this.blades.count =
          0;
    }
    this.timer -= dt;
    this.wave.visible = this.timer > 0;
    this.wave.scale.setScalar((1 - this.timer) * 14);
    this.wave.material.opacity = this.timer * 0.55;
    let b = g.units.find((u) => u.kind === 2 && u.state === "wind");
    this.line.visible = this.flare.visible = !!b;
    if (b) {
      this.flare.position.set(b.x, 1.41, -b.z);
      this.line.scale.z = b.dist;
      this.line.position.set(
        b.x + sin(b.aim) * b.dist * 0.5,
        1.27,
        -b.z - cos(b.aim) * b.dist * 0.5,
      );
      this.line.rotation.set(-0.28 / b.dist, -b.aim, 0, "YXZ");
    }
    this.embedded = Math.max(0, this.embedded - dt);

    if (h.volleyT > 0 || this.embedded > 0) {
      this.arrows.count = 64;
      for (let j = 0; j < 64; j++) {
        let a = tau * j * 0.618,
          r = Math.sqrt(j / 64) * 5,
          u = max(0, h.volleyT - 0.001 * (j % 22)) / 0.8,
          sign = j % 2 ? -1 : 1;
        o.position.set(
          h.tx + sin(a) * r + sign * 17 * u,
          0.18 +
            u * (17 - u * 8) -
            (h.volleyT > 0 ? 0 : 0.72 * (1 - Math.min(1, this.embedded * 2))),
          -h.tz + cos(a) * r,
        );
        o.rotation.set(0.1, 0, sign * -0.48);
        o.updateMatrix();
        this.arrows.setMatrixAt(j, o.matrix);
      }
      this.arrows.instanceMatrix.needsUpdate = true;
    } else this.arrows.count = 0;
  }
}

import * as T from "three";
import { mist, atmosphere, surface } from "./light";

// Clumps along the trail bend from the stem. Each vertex carries its own
// flexibility and colour so dry tips catch the light above the shaded roots.
export function banks(scene: T.Scene, low: boolean) {
  let seed = 1978;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const time = { value: 0 };
  const dry = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time },
    vertexShader: `
   attribute float lift;attribute vec3 tint;
   uniform float time;varying vec3 P,v;
   void main(){
     P=(instanceMatrix*vec4(position,1.)).xyz;
     float gust=sin(P.z*.85+time*1.55)+.39*sin(P.x*3.+time*2.);
     P.x+=.045*gust*lift*lift;
     v=tint*(.6+.45*lift+.14*gust);
     gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
    fragmentShader:
      mist +
      `
    varying vec3 P,v;
    void main(){
      gl_FragColor=vec4(haze(v,P),1.);
      #include <colorspace_fragment>
    }`,
  });
  const g = new T.BufferGeometry(),
    points: number[] = [],
    col: number[] = [],
    flex: number[] = [],
    indices: number[] = [];
  for (let n = 0; n < (low ? 15 : 28); n++) {
    const r = dice() * 0.22,
      a = dice() * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a),
      h = 0.16 + dice() * 0.43;
    const x = c * r,
      z = s * r,
      start = points.length / 3,
      pale = dice();
    for (let j = 0; j <= 3; j++) {
      const t = j / 3,
        w = 0.011 * (1 - t) + 0.0002;
      const length = h * (t * 0.15 + 0.56 * t * t);
      for (const side of [-1, 1]) {
        points.push(
          x + length * c + side * w * s,
          h * (1.5 * t - 0.68 * t * t),
          z + length * s - side * w * c,
        );
        const k = 0.088 + t * t * 0.72;
        col.push(
          (0.29 + pale * 0.48) * k,
          (0.183 + 0.25 * pale) * k,
          (0.049 + 0.086 * pale) * k,
        );
        flex.push(t);
      }
      const i = start + j * 2;
      if (j) indices.push(i - 2, i, i - 1, i - 1, i, i + 1);
    }
  }
  g.setIndex(indices);
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("tint", new T.Float32BufferAttribute(col, 3));
  g.setAttribute("lift", new T.Float32BufferAttribute(flex, 1));
  const banks: T.InstancedMesh[] = [];
  const o = new T.Object3D();
  for (let i = 0; i < 11; i++) {
    const strip = new T.InstancedMesh(g, dry, low ? 175 : 440);
    for (let j = 0; j < strip.count; j++) {
      const sign = j % 2 ? -1 : 1,
        z = i * 18 - 9 + 18 * dice(),
        noise = Math.sin(z * 0.62 + sign * 1.15) + 0.8 * Math.cos(z * 1.22);
      const r = dice(),
        x = sign * (3.33 + noise * 0.56 + 4.23 * r);
      o.position.set(x, -0.032, -z);
      o.scale.setScalar(0.24 + r * 0.89 + dice() * 0.93);
      o.rotation.y = dice() * 6.28;
      o.updateMatrix();
      strip.setMatrixAt(j, o.matrix);
    }
    scene.add(strip);
    banks.push(strip);
  }
  // Tall field pennons are set at the sides. Objective standards stay red.
  const poleMat = new T.MeshLambertMaterial({ color: 0x402313 });
  const staff = new T.CylinderGeometry(0.018, 0.046, 4.2, 9);
  const pennants: T.Mesh[] = [];
  const brocade = surface("fabric_pattern_07", 2);
  const flagMat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    color: 0xe48120,
    emissive: 0x6a2102,
    roughness: 0.72,
    map: brocade,
  });
  atmosphere(poleMat);
  atmosphere(flagMat);
  for (let j = 0; j < 14; j++) {
    const x = (j % 2 ? 1 : -1) * (4.75 + dice() * 1.04),
      z = 7 + j * 12.8 + dice() * 2.7;
    const pole = new T.Mesh(staff, poleMat);
    pole.position.set(x, 2.08, -z);
    pole.rotation.z = 0.115 * Math.sign(x);
    const flag = new T.Mesh(new T.PlaneGeometry(1.82, 1.03, 25, 9), flagMat);
    flag.position.set(x - 0.2 * Math.sign(x), 3.62, -z);
    pole.castShadow = flag.castShadow = !low;
    flag.userData.live = true;
    pennants.push(flag);
    scene.add(pole, flag);
  }
  return (z: number, t: number) => {
    time.value = t;
    banks.forEach(
      (bank, i) => (bank.visible = Math.abs(z - 18 * i) < (low ? 19 : 31)),
    );
    pennants.forEach((p, i) => {
      p.visible = Math.abs(p.position.z + z) < 70;
      if (!p.visible) return;
      const a = p.geometry.getAttribute("position"),
        uv = p.geometry.getAttribute("uv");
      for (let j = 0; j < a.count; j++) {
        const u = uv.getX(j),
          v = uv.getY(j) - 0.5,
          wave = Math.sin(7 * u - t * 4 + v * 0.83 + i);
        a.setXYZ(
          j,
          u * 1.85 + 0.12 * u * wave - 0.13 * v,
          v * (1 - u * 0.89) -
            0.13 * u +
            0.087 * wave * u +
            0.05 * Math.sin(13 * u - t * 6) * u,
          u * 0.32 * wave + 0.12 * u * Math.cos(10 * u + v),
        );
      }
      a.needsUpdate = true;
      p.geometry.computeVertexNormals();
    });
  };
}

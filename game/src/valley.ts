import * as T from "three";
import cliff from "./assets/Cliff.mesh?url&inline";
import fern from "./assets/Fern.mesh?url&inline";
import grass from "./assets/Grass.mesh?url&inline";
import log from "./assets/Trunk.mesh?url&inline";
import stone from "./assets/Stone.mesh?url&inline";
import { atmosphere } from "./light";
function scan(encoded: string) {
  const src = atob(encoded.split(",")[1]),
    raw = new Uint8Array(src.length);
  for (let j = 0; j < src.length; j++) raw[j] = src.charCodeAt(j);
  const a = new T.InterleavedBuffer(new Float32Array(raw.buffer), 8),
    g = new T.BufferGeometry();
  g.setAttribute("position", new T.InterleavedBufferAttribute(a, 3, 0));
  g.setAttribute("normal", new T.InterleavedBufferAttribute(a, 3, 3));
  g.setAttribute("uv", new T.InterleavedBufferAttribute(a, 2, 6));
  return g;
}
export function valley(scene: T.Scene, low: boolean, random: () => number) {
  const loader = new T.TextureLoader(),
    texture = (url: string) => {
      const t = loader.load(url);
      t.colorSpace = T.SRGBColorSpace;
      return t;
    };
  const layers: { z: number; mesh: T.InstancedMesh; radius: number }[] = [];
  function field(
    g: T.BufferGeometry,
    map: string,
    colour: number,
    budget: number,
    radius: number,
    mask = false,
  ) {
    const groups = new Map<number, T.InstancedMesh>();
    const m = new T.MeshLambertMaterial({
      map: texture(map),
      color: colour,
      side: T.DoubleSide,
      alphaTest: mask ? 0.37 : 0,
    });
    atmosphere(m);
    const temp = new T.Object3D(),
      col = new T.Color();
    return (
      x: number,
      z: number,
      y: number,
      w: number,
      h: number,
      rot: number,
      tilt = 0,
    ) => {
      const id = Math.floor(z / 18);
      let inst = groups.get(id);
      if (!inst) {
        inst = new T.InstancedMesh(g, m, budget);
        inst.count = 0;
        inst.castShadow = !low && map !== "./Cliff.webp";
        inst.receiveShadow = !mask;
        scene.add(inst);
        groups.set(id, inst);
        layers.push({ z: id * 18 + 9, mesh: inst, radius });
      }
      temp.position.set(x, y, -z);
      temp.rotation.set(tilt, rot, 0, "YXZ");
      temp.scale.set(w, h, w);
      temp.updateMatrix();
      const i = inst.count++;
      inst.setMatrixAt(i, temp.matrix);
      const tone = 0.74 + random() * 0.52;
      inst.setColorAt(
        i,
        col.setRGB(tone, tone * (0.83 + 0.24 * random()), tone * 0.86),
      );
    };
  }
  const basalt = field(scan(cliff), "./Cliff.webp", 0x9b9289, 28, 67);
  const fernBed = field(scan(fern), "./Fern.webp", 0xcac280, 100, 29);
  const bunch = field(scan(grass), "./Grass.webp", 0xffd08c, 250, 25);
  const wood = field(scan(log), "./Trunk.webp", 0xbfa278, 12, 36);
  const rocks = field(scan(stone), "./Stone.webp", 0xaca382, 60, 35);
  const trees = [
    field(
      new T.PlaneGeometry(0.875, 1),
      "./tree0.webp",
      0xe2bd79,
      72,
      53,
      true,
    ),
    field(
      new T.PlaneGeometry(0.875, 1),
      "./tree1.webp",
      0xecca87,
      72,
      57,
      true,
    ),
  ];
  for (let s of [-1, 1]) {
    for (let j = -3; j < 34; j++)
      basalt(
        s * (16.9 + random() * 2),
        j * 6,
        -1,
        1.6 + random(),
        2 + random() * 4,
        -s * 1.56 + random() * 0.38,
      );
    for (let j = -10; j < 184; j++) {
      const x = s * (9.6 + random() * 7),
        z = j * 1.09 + random(),
        height = 10 + random() * 15,
        a = random() * 0.85;
      const tree = trees[j & 1];
      tree(x, z, height * 0.493 - 0.45, height, height, a);
      if (!low || j % 3 === 0)
        tree(x, z, height * 0.493 - 0.45, height, height, a + 1.55);
      if (j % 2 === 0)
        rocks(
          s * (8.8 + random() * 4),
          z,
          -0.17,
          random() * 1.65 + 0.5,
          random() * 2.2 + 0.6,
          j,
        );
      if (j % 7 === 0)
        wood(s * (8 + random() * 2), z, 0.14, 1.22, 1.13, 1.4 + random());
      for (let k = 0; k < (low ? 1 : 2); k++)
        fernBed(
          s * (6.2 + random() * 4.6),
          z + random(),
          -0.057,
          1.34,
          1 + random() * 2.3,
          random() * 6,
        );
      for (let k = 0; k < (low ? 3 : 6); k++)
        bunch(
          s * (2.6 + random() * 5.5),
          z + random(),
          -0.04,
          2.95,
          random() * 2.2 + 0.9,
          random() * 6,
        );
    }
  }
  // Close the rear sightline when the opening camera faces down-valley.
  for (let j = 0; j < 13; j++) {
    const x = (j - 6) * 2.1;
    const height = 12 + random() * 12;
    trees[j % 2](
      x,
      -15 + random() * 4,
      height * 0.478,
      height,
      height,
      0.2 + random() * 0.35,
    );
    rocks(
      x,
      -13 + random() * 4,
      -0.13,
      1.4 + random() * 1.5,
      2 + random() * 2.7,
      j,
    );
    if (j % 3 === 0) basalt(x, -19, -0.5, 2.1, 1.3 + random(), Math.PI);
  }
  return (z: number) => {
    for (const el of layers) el.mesh.visible = Math.abs(el.z - z) < el.radius;
  };
}

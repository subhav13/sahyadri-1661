import portraits from "../art/landmarks.json";
import liteOfficer from "./assets/OfficerLite.mesh?url&inline";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import officer from "./assets/Officer.mesh?url&inline";
import guard from "./assets/Guard.mesh?url&inline";
import scout from "./assets/Scout.mesh?url&inline";
import captain from "./assets/Captain.mesh?url&inline";
// 16-byte local joint vertices packed by Blender. No runtime model fetches.
export function costume(hero: boolean, style: number, lite = false) {
  const raw = atob(
    (hero
      ? lite
        ? liteOfficer
        : officer
      : style === 3
        ? captain
        : style === 4
          ? scout
          : guard
    ).split(",")[1],
  );
  const b = new Uint8Array(raw.length);
  for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i);
  const d = new DataView(b.buffer),
    n = d.getUint32(0, true),
    geo = new T.BufferGeometry();
  const xyz = new Float32Array(n * 3),
    normal = new Float32Array(n * 3),
    part = new Float32Array(n * 4),
    surface = new Float32Array(n * 4),
    gear = new Float32Array(n);
  const col = new T.Color();
  for (let j = 0; j < n; j++) {
    const a = 4 + j * 16;
    for (let i = 0; i < 3; i++) {
      xyz[j * 3 + i] = d.getInt16(a + i * 2, true) / 24576;
      normal[j * 3 + i] = d.getInt8(a + 6 + i) / 127;
    }
    col
      .setRGB(
        b[a + 9] / 255,
        b[a + 10] / 255,
        b[a + 11] / 255,
        T.SRGBColorSpace,
      )
      .toArray(part, j * 4);
    const joint = (part[j * 4 + 3] = b[a + 12]);
    surface.set(
      [
        (b[a + 13] >> 4) / 15,
        (b[a + 13] & 15) / 15,
        b[a + 14] / 255,
        b[a + 15],
      ],
      j * 4,
    );
    gear[j] = joint === 12 ? 1 : joint === 11 ? 2 : 0;
  }
  geo.setIndex(new T.BufferAttribute(new Uint32Array(b.buffer, 4 + 16 * n), 1));
  for (const [id, data, dim] of [
    ["position", xyz, 3],
    ["normal", normal, 3],
    ["part", part, 4],
    ["surface", surface, 4],
    ["gear", gear, 1],
  ] as const)
    geo.setAttribute(id, new T.BufferAttribute(data, dim));
  const body = fitPortrait(
    geo,
    hero
      ? "Officer"
      : style === 3
        ? "Captain"
        : style === 4
          ? "Scout"
          : "Guard",
  );
  return style === 4 ? matchlock(body) : body;
}

// Use the same measured features as the Blender head. Material 9 uses the
// otherwise unused vertex dye channels for portrait UVs and eyelid weight.
function fitPortrait(body: T.BufferGeometry, name: keyof typeof portraits) {
  const original = body.index!.array,
    remaining: number[] = [];
  const mat = body.getAttribute("surface");
  for (let i = 0; i < original.length; i += 3) {
    if (mat.getW(original[i]) !== 9)
      remaining.push(original[i], original[i + 1], original[i + 2]);
  }
  body.setIndex(remaining);
  const { points, cells } = portraits[name];
  const mid = (points[468][0] + points[473][0]) / 2;
  const width = name === "Officer" ? 0.246 : 0.231;
  const xyz: number[] = [],
    part: number[] = [],
    surface: number[] = [];
  for (const [u, v, d] of points.slice(0, 468)) {
    const eye = points[u > mid ? 473 : 468];
    const r = Math.hypot((u - eye[0]) / 0.068, (v - eye[1] - 0.002) / 0.021);
    const weight =
      T.MathUtils.clamp(1.25 - Math.abs(v - eye[1] + 0.016) / 0.034, 0, 1) *
      T.MathUtils.clamp((0.083 - Math.abs(u - eye[0])) / 0.025, 0, 1);
    xyz.push(
      (mid - u) * width,
      0.081 + (0.41 - v) * 0.232,
      -0.114 + d * 0.244 - 0.004 * Math.max(0, 1 - r * r),
    );
    part.push(u, 1 - v, weight, 2);
    surface.push(0, r < 1.08 ? 0.2 : 0.49, 0.93, 9);
  }
  const face = new T.BufferGeometry();
  face.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  face.setAttribute("part", new T.Float32BufferAttribute(part, 4));
  face.setAttribute("surface", new T.Float32BufferAttribute(surface, 4));
  face.setAttribute("gear", new T.BufferAttribute(new Float32Array(468), 1));
  face.setIndex(cells.flatMap(([a, b, c]) => [c, b, a]));
  face.computeVertexNormals();
  return mergeGeometries([body, face]);
}

// Shared weapon coordinates put the stock against the shoulder when aiming.
// Only the scout skin has close-range matchlock geometry.
function matchlock(body: T.BufferGeometry) {
  const parts = [body];
  const add = (geo: T.BufferGeometry, hex: number, metal: number) => {
    geo.deleteAttribute("uv");
    const color = new T.Color(hex),
      count = geo.attributes.position.count;
    const part = new T.BufferAttribute(new Float32Array(count * 4), 4);
    const finish = new T.BufferAttribute(new Float32Array(count * 4), 4);
    for (let j = 0; j < count; j++) {
      part.setXYZW(j, color.r, color.g, color.b, 11);
      finish.setXYZW(j, metal, metal ? 0.38 : 0.62, 0.88, metal ? 0 : 4);
    }
    geo.setAttribute("part", part);
    geo.setAttribute(
      "gear",
      new T.BufferAttribute(new Float32Array(count).fill(3), 1),
    );
    geo.setAttribute("surface", finish);
    parts.push(geo);
  };
  add(
    new T.BoxGeometry(0.062, 0.42, 0.105).translate(0, -0.178, -0.021),
    0x49261a,
    0,
  );
  add(
    new T.CylinderGeometry(0.026, 0.045, 1.07, 8).translate(0, 0.48, -0.014),
    0x75432a,
    0,
  );
  add(
    new T.CylinderGeometry(0.021, 0.026, 1.36, 12).translate(0, 0.657, 0.028),
    0x4a4b50,
    1,
  );
  for (const y of [-0.371, -0.078, 0.139, 0.49, 0.91, 1.31]) {
    const r = y < 0 ? 0.061 : y > 1 ? 0.024 : 0.044;
    add(
      new T.CylinderGeometry(r, r, 0.027, 12).translate(
        0,
        y,
        y < 0 ? -0.016 : y > 1 ? 0.028 : 0.001,
      ),
      0xe7a351,
      0.85,
    );
  }
  add(
    new T.TorusGeometry(0.04, 0.007, 4, 12)
      .rotateY(Math.PI / 2)
      .translate(0, -0.03, -0.067),
    0x8a5929,
    0.85,
  );
  return mergeGeometries(parts);
}

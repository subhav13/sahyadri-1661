import motion from "./motion.json";
import * as T from "three";
import { Body, pi, sin, cos, min, max, tau } from "./config";
export const clips = [
  "idle",
  "walk",
  "strike",
  "reverse",
  "sweep",
  "shove",
  "block",
  "dodge",
  "wind",
  "swing",
  "stun",
  "fall",
  "tumble",
  "kneel",
  "flinch",
  "storm",
  "raise",
  "aim",
];
const frames = 24,
  bones = 15;
const temp = new T.Object3D(),
  mats = Array.from({ length: bones }, () => new T.Matrix4());
function joint(
  id: number,
  parent: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
) {
  temp.position.set(x, y, z);
  temp.rotation.set(rx, ry, rz, "YXZ");
  temp.updateMatrix();
  if (parent < 0) mats[id].copy(temp.matrix);
  else mats[id].multiplyMatrices(mats[parent], temp.matrix);
}
// Match the distance clock in Hero. The stance foot travels backwards at
// ground speed. A cubic return matches its velocity at both ends.
function stride(p: number, side: number) {
  const contact = 0.24,
    phase = (p + side * 0.5 + contact / 2) % 1;
  const u = Math.max(0, (phase - contact) / (1 - contact));
  const z = ((phase - contact / 2 - u * u * (3 - 2 * u)) * tau) / 2.4;
  const lift = 0.075 + 0.183 * sin(pi * u) ** 2 * (1 + 0.28 * sin(tau * u));
  const down = mats[0].elements[13] - lift;
  const bend = Math.acos(min(1, Math.hypot(z, down) / 0.85));
  const leg = 3 + 2 * side;
  joint(leg, 0, side ? 0.115 : -0.115, 0, 0, bend - Math.atan2(z, down));
  joint(leg + 1, leg, 0, -0.425, 0, -2 * bend);
}

function pose(s: string, p: number) {
  const t = p * tau,
    w = s === "walk" ? sin(t) : 0,
    k = s === "walk" ? 1 : 0,
    f = s === "fall" ? p : s === "tumble" ? min(1, sin(pi * p) * 2) : 0,
    n = s === "kneel" ? p : 0,
    swing = s === "strike" || s === "reverse" || s === "swing",
    wind = s === "wind" || s === "raise",
    u = s === "swing" ? p * 0.65 + 0.35 : p,
    cut = swing ? sin(pi * u) : 0,
    turn = s === "sweep" || s === "storm" ? p * tau : 0,
    br = s === "block" || s === "aim" ? 1 : s === "shove" ? sin(p * pi) : 0,
    twist = swing
      ? (s === "reverse" ? -1 : 1) * sin(t - 0.6) * 0.86
      : wind
        ? -0.6 * p
        : br * 0.5,
    roll = s === "dodge" ? p * tau : 0,
    hit = s === "flinch" ? sin(pi * p) : 0;
  joint(
    0,
    -1,
    0,
    k
      ? 0.858 + 0.017 * cos(2 * t)
      : 0.94 - 0.72 * f - 0.43 * n - 0.48 * sin(roll / 2) + 0.009 * sin(t),
    0,
    -roll + f * 1.44,
    turn,
  );
  joint(
    1,
    0,
    0,
    0,
    0,
    -0.09 - k * 0.16 - cut * 0.28 + hit * 0.53 + (s === "stun" ? -0.57 : 0),
    twist,
    hit * 0.25,
  );
  joint(
    2,
    1,
    0,
    0.65,
    0,
    0.06 - 0.26 * n + 0.023 * sin(t),
    -twist * 0.62 + 0.078 * cos(t),
  );
  for (let side = 0; side < 2; side++) {
    if (k) {
      stride(p, side);
      continue;
    }
    const r = side ? 1 : -1,
      i = 3 + side * 2;
    joint(
      i,
      0,
      0.115 * r,
      0,
      0,
      0.1 + 0.19 * r + n * (side ? 1.5 : 0) + 0.34 * sin(roll / 2),
      0,
      r * 0.15,
    );
    joint(i + 1, i, 0, -0.425, 0, -0.2 - n * 1.4);
  }
  joint(7, 1, -0.213, 0.489, 0, 0.34 + 0.88 * br + w * 0.5, br * -0.4, -0.24);
  joint(8, 7, 0, -0.335, 0, 1 - 0.5 * br);
  joint(
    9,
    1,
    0.213,
    0.489,
    0,
    0.19 -
      w * 0.54 +
      cut * 1.28 +
      (wind ? 2.4 * p : 0) +
      (turn ? 1.32 : 0) +
      n * 1.1,
    swing
      ? (s === "reverse" ? 1 : -1) * cos(pi * u) * 1.18
      : turn
        ? -0.96
        : -0.23,
    0.33 + cut * 0.22,
  );
  joint(10, 9, 0, -0.34, 0, 0.78 - 0.59 * cut - (turn ? 0.7 : 0));
  const frame = motion[s as keyof typeof motion]?.[Math.round(p * 23)];
  if (frame && !k) {
    const down = new T.Vector3(0, -1, 0);
    function retarget(
      b: number,
      parent: number,
      index: number,
      amount: number,
    ) {
      const v = new T.Vector3().fromArray(frame[index]);
      const rot = new T.Quaternion().setFromRotationMatrix(mats[b]);
      rot.slerp(new T.Quaternion().setFromUnitVectors(down, v), amount);
      const start = new T.Vector3().setFromMatrixPosition(mats[b]);
      if (parent)
        start.set(0, b === 10 ? -0.34 : -0.425, 0).applyMatrix4(mats[parent]);
      mats[b].makeRotationFromQuaternion(rot).setPosition(start);
    }
    retarget(9, 0, 0, 0.42);
    retarget(10, 9, 1, 0.4);
  }
  joint(
    11,
    10,
    0,
    -0.32,
    0,
    -1.62 + (wind ? -1.15 * p : 0) - (turn ? 1.68 : 0) - 1.86 * cut,
    0,
    -0.32,
  );
  if (br > 0.1) joint(12, 8, -0.092, -0.25, 0.05, -1.88, 2.94);
  else joint(12, 1, -0.083, 0.324, 0.204, 0.125, -0.19, 0.06);
  joint(
    13,
    1,
    -0.16,
    0.08,
    0.14,
    -0.22 - k * 0.67 + 0.15 * sin(t),
    0,
    -0.34 + 0.13 * cos(t),
  );
  if (n > 0) {
    joint(7, 1, -0.24, 0.5, 0, 1.09, 0, -0.1);
    joint(8, 7, 0, -0.33, 0, 0.66);
    joint(9, 1, 0.24, 0.5, 0, 1.09, 0, 0.1);
    joint(10, 9, 0, -0.33, 0, 0.66);
    joint(11, 1, 0.27, 0.412, -0.609, 0, 0, 1.57);
  }
  joint(14, 1, 0, 0.29, 0.19, 0.06);
}
export function bake() {
  let tex = new Float32Array(clips.length * frames * bones * 16);
  clips.forEach((c, i) => {
    for (let j = 0; j < frames; j++) {
      pose(c, j / (frames - 1));
      mats.forEach((m, l) =>
        m.toArray(tex, ((i * frames + j) * bones + l) * 16),
      );
    }
  });
  let map = new T.DataTexture(
    tex,
    bones * 4,
    frames * clips.length,
    T.RGBAFormat,
    T.FloatType,
  );
  map.needsUpdate = true;
  return map;
}
export function animation(b: Body, time = 0) {
  const s =
    b.state === "strike" && b.combo === 1
      ? "reverse"
      : b.state === "wind" && b.kind === 2
        ? "aim"
        : b.state;
  const id = clips.indexOf(s);
  return id <= 0
    ? b.speed > 0.2
      ? 24 + ((b.walk % tau) / tau) * 23
      : (((b.walk + time * 3) % tau) / tau) * 23
    : id * 24 + (s === "storm" ? (b.p * 10) % 1 : s === "block" ? 0 : b.p) * 23;
}

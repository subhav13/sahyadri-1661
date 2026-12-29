import { plan, steer, clearShot } from "./tactics";
import type { Battle } from "./combat";
import { C, pi, atan2, cos, sin, hypot, max, min, clamp } from "./config";
const heads = new Int32Array(65536),
  next = new Int32Array(4096);
export function think(g: Battle, dt: number) {
  const h = g.h,
    u = g.units;
  let melee = 0,
    gun = 0;
  g.near = 0;
  heads.fill(-1);
  for (let b of u) {
    b.dist = hypot(b.x - h.x, b.z - h.z);
    if (b.hp <= 0) continue;
    if (b.dist < 5) g.near++;
    if (["wind", "close", "swing"].includes(b.state))
      b.kind === 2 ? gun++ : melee++;
    const ix = (Math.floor(b.x) + 64 + 128 * (Math.floor(b.z) + 100)) & 65535;
    next[b.id] = heads[ix];
    heads[ix] = b.id;
  }
  for (let b of u) {
    b.t -= dt;
    b.flash -= dt;
    b.nerve -= dt;
    b.riposte -= dt;
    b.broken -= dt;
    b.speed = 0;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.vx *= 1 - 6 * dt;
    b.vz *= 1 - 6 * dt;
    if (b.hp <= 0) {
      if (b.state === "run") {
        b.speed = 6;
        b.walk += dt * 14;
        b.x += sin(b.a) * 6 * dt;
        b.z += cos(b.a) * 6 * dt;
      }
      continue;
    }
    const d = b.dist,
      a = atan2(h.x - b.x, h.z - b.z),
      gunner = b.kind === 2;
    if (
      (b.role === "post" && d > 13) ||
      (b.kind === 3 && d > 11) ||
      (b.kind === 4 && d > 17)
    ) {
      b.state = "idle";
      continue;
    }
    if (b.role === "runner" && (b.t <= 0 || b.state === "wait")) {
      b.state = "idle";
    }
    if (
      b.role === "runner" &&
      b.state !== "tumble" &&
      b.state !== "flinch" &&
      b.state !== "stun"
    ) {
      // Slip past the cairn on alternating sides, converging at the exit.
      const lane = (b.id % 2 ? 1 : -1) * 1.06 * clamp((b.z + 2) / 3, 0, 1);
      b.a = pi + clamp((b.x - lane) * 0.31, -0.68, 0.68);
      b.speed = 2.1;
      b.walk += 5 * dt;
      b.x += sin(b.a) * dt * 2.1;
      b.z += cos(b.a) * dt * 2.1;
      continue;
    }
    if (b.state === "wind" && b.t <= 0) {
      b.pose("swing", 0.32);
      if (!gunner || clearShot(g, b, b.aim)) {
        g.attack(b);
        if (gunner) g.event("shot", b);
      } else {
        b.pose("wait", 0.42);
        b.intent = "relocate";
      }
    } else if (b.state === "swing" && b.t <= 0) {
      if (b.kind >= 3 && ++b.combo < (b.phase === 3 ? 3 : 2) && d < 3) {
        b.aim = b.a = a;
        b.pose("wind", b.combo === 2 ? 0.86 : 0.41);
        g.event("warn", b);
      } else {
        b.combo = 0;
        b.pose("wait", b.kind >= 3 ? 0.65 : 1.7);
      }
    }
    if (b.t <= 0 && b.state !== "close") b.state = "idle";
    if (b.state === "close" && (b.t <= 0 || d > (gunner ? 24 : 8))) {
      b.pose("wait", 0.42);
      gunner ? gun-- : melee--;
    }
    if (
      (g.tick + b.id) % 6 === 0 &&
      (b.state === "idle" || b.state === "wait")
    ) {
      plan(g, b, a);
    }
    if (
      (g.tick + b.id) % 6 === 0 &&
      b.state === "idle" &&
      ![
        "scatter",
        "relocate",
        "recoil",
        "withdraw",
        "screen",
        "support",
      ].includes(b.intent) &&
      (b.kind >= 3 || gunner || g.time >= g.nextRush) &&
      d < (gunner ? 23 : 7) &&
      (gunner ? gun < 1 : melee < 4)
    ) {
      b.pose("close", 2.1);
      if (!gunner) g.nextRush = g.time + 0.18 + (b.id % 4) * 0.037;
      gunner ? gun++ : melee++;
    }
    if (b.state === "close" && d < (gunner ? 22 : 2.05)) {
      if (gunner && !clearShot(g, b, a)) {
        b.pose("wait", 0.29);
        b.intent = "relocate";
        continue;
      }
      b.aim = b.a = a;
      b.pose(
        "wind",
        C.wind[b.kind] *
          (b.phase === 3 ? 0.7 : 1) *
          (b.id < 10 && g.time < 10 ? 1.65 : 1),
      );
      g.event("warn", b);
    }
    if (b.state === "close" || b.state === "idle" || b.state === "wait") {
      steer(b, a, dt);
    } else {
      b.dx = b.dz = 0;
    }
    if (d < 1) {
      b.x -= sin(a) * (1 - d) * 0.42;
      b.z -= cos(a) * (1 - d) * 0.42;
    }
    const key = Math.floor(b.x) + 64 + 128 * (Math.floor(b.z) + 100);
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++)
        for (let l = heads[(key + 128 * j + k) & 65535]; l >= 0; l = next[l]) {
          if (l === b.id) continue;
          let o = u[l],
            x = o.x - b.x,
            z = o.z - b.z,
            r = x * x + z * z;
          if (r > 0.61) continue;
          let m = ((0.78 - Math.sqrt(r)) * 0.24) / (Math.sqrt(r) || 1);
          b.x -= x * m;
          b.z -= z * m;
          if (b.vx * x + b.vz * z > 3.6 && o.kind < 3 && o.state !== "tumble") {
            o.pose("tumble", 0.98);
            o.vx = b.vx * 0.79;
            o.vz = b.vz * 0.79;
          }
        }
    b.x = clamp(b.x, -15, 15);
    if (b.role === "line") b.z = max(-2.25, b.z);
  }
}

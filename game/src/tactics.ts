import {
  Body,
  C,
  atan2,
  cos,
  sin,
  diff,
  hypot,
  clamp,
  abs,
  min,
} from "./config";
import type { Battle } from "./combat";

// A shot has to clear a shoulder-width corridor, including at the instant
// of firing. A falling soldier no longer blocks the barrel.
export function clearShot(g: Battle, b: Body, aim: number) {
  const ux = sin(aim),
    uz = cos(aim);
  for (const o of g.units) {
    if (o === b || o.hp <= 0 || o.state === "tumble") continue;
    const x = o.x - b.x,
      z = o.z - b.z,
      t = x * ux + z * uz;
    if (t > 0.08 && t < b.dist - 0.18 && abs(x * uz - z * ux) < 0.385)
      return false;
  }
  return true;
}

// In the score encounter, a second attacker arriving behind a committed
// sword takes the open shoulder. Compare both routes, including the banks.
// Only idle infantry can change course. A raised blade never retargets.
function coverPartner(g: Battle, b: Body, a: number) {
  let occupied = false;
  const fx = -sin(a),
    fz = -cos(a);
  const leftX = g.h.x + fx * 1.4 - fz * 2.65,
    rightX = g.h.x + fx * 1.4 + fz * 2.65;
  let left = Math.max(0, Math.abs(leftX) - 9) * 3,
    right = Math.max(0, Math.abs(rightX) - 9) * 3;
  for (const o of g.units) {
    if (o === b || o.hp <= 0 || o.dist > 5.6 || o.state === "tumble") continue;
    const x = o.x - g.h.x,
      z = o.z - g.h.z;
    const up = x * fx + z * fz,
      across = x * fz - z * fx;
    if (
      up > 0 &&
      up < b.dist &&
      abs(across) < 0.95 &&
      o.kind < 2 &&
      (o.state === "wind" || o.state === "close")
    )
      occupied = true;
    if (up < -0.25 || abs(across) < 0.12) continue;
    const penalty = 1 / (0.42 + (up - 1.4) ** 2 + (abs(across) - 2.65) ** 2);
    if (across < 0) left += penalty;
    else right += penalty;
  }
  if (!occupied) return false;
  const side =
    abs(right - left) < 0.05 ? (b.id % 2 ? 1 : -1) : right < left ? 1 : -1;
  b.intent = "support";
  b.goalX = clamp(side > 0 ? rightX : leftX, -10, 10);
  b.goalZ = g.h.z + fz * 1.4 - side * fx * 2.65;
  return true;
}

// Roles are chosen on staggered decision frames. Locomotion and the
// interruption window still run every simulation tick.
export function plan(g: Battle, b: Body, a: number) {
  const h = g.h,
    d = b.dist;
  b.intent = "advance";
  b.side = 0;
  b.radius = 3.18 + 0.24 * (b.id % 8);
  if (d > 26) return;
  const flank = b.id % 2 ? 1 : -1;
  if (
    h.volleyT > 0 &&
    h.volleyT < C.delay - 0.19 &&
    b.kind < 3 &&
    b.id % 4 !== 0
  ) {
    const dx = b.x - h.tx,
      dz = b.z - h.tz;
    if (dx * dx + dz * dz < 27) {
      b.intent = "scatter";
      b.goalX = dx;
      b.goalZ = dz;
      return;
    }
  }
  if (b.kind === 2) {
    b.radius = 12 + (b.id % 3);
    b.intent = clearShot(g, b, a) ? "aim" : "relocate";
    if (b.intent === "relocate")
      b.side = abs(b.x) > 8 ? Math.sign(b.x) * 3.1 : flank * 2.9;
    return;
  }
  if (b.kind < 3 && b.nerve > 0) {
    b.intent = "recoil";
    b.radius = 5.6;
    b.side = flank * 0.57;
    return;
  }
  if (b.kind < 3 && d < 4.45 && h.state === "storm" && b.id % 3 !== 0) {
    b.intent = "withdraw";
    b.radius = 5.15;
    b.side = flank * 1.6;
    return;
  }
  if (b.kind === 1 && b.broken <= 0 && b.role === "post") {
    const captain = g.units.find(
      (o) => o.kind === 3 && o.spawn === b.spawn && o.hp > 0,
    );
    if (captain && captain.dist > 3 && captain.dist < 13 && d > 2.4) {
      b.intent = "screen";
      const t = min(captain.dist - 1.45, 4.3) / captain.dist;
      b.goalX = h.x + (captain.x - h.x) * t + flank * 0.57;
      b.goalZ = h.z + (captain.z - h.z) * t;
      return;
    }
  }
  if (b.state === "wait") {
    b.intent = "recover";
    b.side = flank * 0.87;
    b.radius = b.kind >= 3 ? 2.65 : 3.65;
    return;
  }
  if (b.kind >= 3) {
    b.intent = "challenge";
    b.radius = b.phase === 3 ? 1.8 : 2.28;
    b.side = flank * (b.phase === 2 ? 1.65 : 0.6);
    return;
  }
  if (b.kind === 1) {
    b.intent = "brace";
    b.radius = 2.84;
    return;
  }
  if (g.coordinatePairs && d < 6.2 && d > 2 && coverPartner(g, b, a)) return;
  if (d < 7.5) {
    let occupied = 0;
    for (const o of g.units) {
      if (o === b || o.hp <= 0 || o.dist > d || o.dist > 4.1) continue;
      if (
        abs((o.x - h.x) * cos(a) - (o.z - h.z) * sin(a)) < 0.83 &&
        (o.x - h.x) * sin(a) + (o.z - h.z) * cos(a) < 0
      )
        occupied++;
    }
    if (occupied || h.guard > 0.34 || b.id % 3 === 0) {
      b.intent = "flank";
      const offset = diff(a + Math.PI, h.a);
      // Running along the tangent preserves the ring without stacking.
      const direction = abs(offset) < 0.12 ? flank : Math.sign(offset);
      b.side =
        -direction *
        clamp((h.guard > 0.34 ? 2.05 : 1.35) - abs(offset), -0.65, 1.6);
      if (occupied && abs(b.side) < 0.4) b.side = flank * 1.12;
    } else {
      b.intent = "cover";
      b.side = 0.51 * flank;
    }
  }
}

export function steer(b: Body, a: number, dt: number) {
  const closing = b.state === "close",
    gun = b.kind === 2;
  const target = closing ? (gun ? 12 : 1.5) : b.radius;
  const cap = closing ? 4.6 : 2.9;
  let speed = clamp(
    (b.dist - target) * 2,
    b.intent === "withdraw" || b.intent === "recoil"
      ? -3.4
      : gun
        ? -2.7
        : -1.35,
    cap,
  );
  let side = closing ? 0 : b.side;
  let x = sin(a) * speed + cos(a) * side,
    z = cos(a) * speed - sin(a) * side;
  if (
    !closing &&
    (b.intent === "screen" || b.intent === "scatter" || b.intent === "support")
  ) {
    const flight = b.intent === "scatter";
    x = b.goalX - (flight ? 0 : b.x);
    z = b.goalZ - (flight ? 0 : b.z);
    const l = hypot(x, z) || 1;
    const rate = flight ? 3.5 : min(3.3, l * 3);
    x *= rate / l;
    z *= rate / l;
  }
  const blend = min(1, dt * 10);
  b.dx += (x - b.dx) * blend;
  b.dz += (z - b.dz) * blend;
  b.speed = hypot(b.dx, b.dz);
  b.walk += b.speed * dt * 2.4;
  b.x += b.dx * dt;
  b.z += b.dz * dt;
  const direction =
    b.intent === "scatter" && b.speed > 1 ? atan2(b.dx, b.dz) : a;
  b.a += clamp(diff(direction, b.a), -dt * 6.6, dt * 6.6);
}

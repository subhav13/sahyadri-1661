import {
  Body,
  C,
  pi,
  sin,
  cos,
  hypot,
  diff,
  abs,
  min,
  max,
  atan2,
  clamp,
  type EventFn,
} from "./config";
import { Hero } from "./hero";
import { Input } from "./input";
import { think } from "./enemy";
export class Battle {
  coordinatePairs = false;
  h = new Hero();
  units: Body[] = [];
  input = new Input();
  event: EventFn = () => {};
  stop = 0;
  slow = 0;
  time = 0;
  tick = 0;
  near = 0;
  nextRush = 0;
  focus?: Body;
  counter?: Body;
  updateFocus(dt: number) {
    const i = this.input,
      h = this.h;
    if (i.focusRequested) {
      i.focusRequested = false;
      if (this.focus) this.focus = undefined;
      else {
        let best = 1e6;
        for (const b of this.units) {
          if (b.hp <= 0) continue;
          const d = hypot(b.x - h.x, b.z - h.z);
          const da = abs(diff(atan2(b.x - h.x, b.z - h.z), i.angle));
          const score = d + da * 3.4 - (b.kind >= 3 ? 2 : 0);
          if (d < 14 && score < best) {
            best = score;
            this.focus = b;
          }
        }
      }
    }
    let b = this.focus;
    if (b) {
      if (b.hp <= 0 || hypot(b.x - h.x, b.z - h.z) > 17) this.focus = undefined;
      else
        i.angle += clamp(
          diff(atan2(b.x - h.x, b.z - h.z), i.angle),
          -dt * 7.6,
          dt * 7.6,
        );
    }
    if (this.counter && (this.counter.hp <= 0 || this.counter.riposte <= 0))
      this.counter = undefined;
  }
  parries = 0;
  taken = 0;
  longest = 0;
  kills = 0;
  score = 0;
  paused = false;
  spawn(x: number, z: number, k = 0, role = "") {
    const b = new Body();
    b.kind = k;
    b.id = this.units.length;
    b.hp = C.hpBy[k];
    b.x = x;
    b.z = z;
    b.a = pi;
    b.role = role;
    b.walk = b.id * 18;
    b.pose("wait", 0.5 + (b.id % 5) * 0.25);
    this.units.push(b);
    return b;
  }
  impact(b: Body, heavy: boolean) {
    this.stop = max(this.stop, heavy ? 0.06 : 0.03);
    this.event(heavy ? "heavy" : "hit", b);
  }
  hit(s: string) {
    let h = this.h,
      v = s === "volley",
      sh = s === "shove",
      third = s === "strike" && h.combo === 2,
      heavy = v || sh || third || s === "sweep";
    const range = v
      ? C.volley
      : sh
        ? C.shove
        : s === "storm"
          ? C.stormRange
          : s === "sweep"
            ? C.sweepRange
            : C.reach;
    let count = 0;
    for (const b of this.units) {
      if (b.hp <= 0) continue;
      let x = b.x - (v ? h.tx : h.x),
        z = b.z - (v ? h.tz : h.z),
        d = hypot(x, z),
        a = atan2(x, z);
      if (
        d > range ||
        ((s === "strike" || sh) &&
          abs(diff(a, h.a)) > ((sh ? 34 : C.arc / 2) * pi) / 180) ||
        (sh && count >= 4)
      )
        continue;
      let shield =
        (b.kind === 1 || (b.kind === 4 && b.phase === 1)) &&
        b.broken <= 0 &&
        abs(diff(atan2(h.x - b.x, h.z - b.z), b.a)) < 1.45;
      if (shield && !sh) {
        this.event("guard", b);
        continue;
      }
      count++;
      let damage = sh
        ? 6
        : v
          ? 48
          : s === "sweep"
            ? C.sweep
            : s === "storm"
              ? 23
              : C.strike[h.combo];
      if (b.broken > 0 && b.state === "stun") damage *= 3;
      if (s === "strike" && b === this.counter && b.riposte > 0) {
        this.event("counter", b);
        b.riposte = 0;
        this.counter = undefined;
        this.slow = 0.28;
      }
      b.hp -= damage;
      b.flash = 0.12;
      let force =
        (sh ? 3.6 : third ? C.launch : heavy ? 1.9 : 0.45) *
        (b.kind >= 3 ? 0.15 : 1);
      b.vx = sin(a) * force * 6;
      b.vz = cos(a) * force * 6;
      if (sh) b.broken = 2.6;
      if (b.hp <= 0) {
        b.pose(b.kind === 4 ? "kneel" : "fall", 0.72);
        this.kills++;
        if (b.kind < 3) this.event("drop", b);
        this.defeat(b);
      } else if (
        b.state !== "stun" &&
        (b.kind < 3 || (sh && shield) || b.state !== "wind")
      )
        b.pose(
          sh && b.kind < 3 ? "tumble" : "flinch",
          sh ? 0.95 : heavy ? 0.55 : 0.26,
        );
      if (s !== "storm") h.power = min(100, h.power + C.resolve);
      h.chain++;
      this.longest = max(this.longest, h.chain);
      h.last = 2.2;
      this.score += Math.round(damage * (1 + min(5, h.chain / 10)));
      this.impact(b, heavy);
    }
  }
  defeat(b: Body) {
    if (b.kind >= 3) this.slow = 0.25;
    if (b.kind === 3) {
      this.h.hp = min(100, this.h.hp + C.heal);
      this.h.charge++;
      for (let o of this.units)
        if (o.kind < 3 && o.hp > 0 && hypot(o.x - b.x, o.z - b.z) < C.rout) {
          o.hp = 0;
          o.a = atan2(o.x - b.x, abs(o.z - b.z) + 1);
          o.pose("run", 4.6);
        }
      this.event("rout", b);
    }
  }
  attack(b: Body) {
    const h = this.h,
      a = atan2(b.x - h.x, b.z - h.z);
    if (
      h.inv > 0 ||
      h.hurt > 0 ||
      h.state === "storm" ||
      abs(diff(a + pi, b.aim)) > (b.kind === 2 ? 0.1 : 1.18) ||
      b.dist > (b.kind === 2 ? 30 : 2.55)
    )
      return;
    if (h.state === "block" && abs(diff(a, h.a)) <= (C.block * pi) / 360) {
      if (h.guard <= C.parry) {
        b.pose("stun", C.stagger);
        b.broken = C.stagger;
        this.slow = 0.25;
        this.parries++;
        b.riposte = C.stagger;
        if (b.kind !== 2) this.counter = b;
        for (const o of this.units)
          if (
            o !== b &&
            o.hp > 0 &&
            o.kind < 2 &&
            o.state === "idle" &&
            hypot(o.x - b.x, o.z - b.z) < 3.3
          )
            o.nerve = 0.7;
        h.power = min(100, h.power + C.riposte);
        this.event("parry", b);
      } else this.event("guard", h);
      return;
    }
    h.hp = max(0, h.hp - C.hurt[b.kind]);
    h.flash = 0.27;
    h.hurt = 0.52;
    h.chain = 0;
    this.taken++;
    this.event("hurt", h);
  }
  step(dt: number) {
    if (this.paused) return;
    if (this.stop > 0) {
      this.stop -= dt;
      return;
    }
    if ((this.slow -= dt) > 0) dt *= 0.4;
    this.time += dt;
    this.tick++;
    this.input.read(dt);
    this.updateFocus(dt);
    this.h.step(this, dt);
    this.h.x = clamp(this.h.x, -9.2, 9.2);
    this.h.z = clamp(this.h.z, -4, 175);
    think(this, dt);
  }
}

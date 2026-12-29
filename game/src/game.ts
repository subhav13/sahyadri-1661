import { Battle } from "./combat";
import {
  Body,
  min,
  max,
  cos,
  sin,
  pi,
  tau,
  hypot,
  atan2,
  clamp,
} from "./config";
import { Hero } from "./hero";
import { pass as m } from "./missions";
import { load, save } from "./save";
export class Game extends Battle {
  stage = 0;
  mode = "story";
  status = "menu";
  elapsed = 0;
  escaped = 0;
  standing = 60;
  best = Number(load("best"));
  banner = 0;
  message = "";
  flags = 0;
  boss?: Body;
  allies: Body[] = [];
  bot = false;
  assisted = false;
  takeControl() {
    if (!this.bot || this.paused || this.status !== "play") return;
    this.bot = false;
    this.input.clear();
    this.input.used.clear();
    this.assisted = true;
  }
  count = 140;
  startTime = 0;
  checkpoint = [0, 0, 0, 0, 0, 0, 60];
  seed = 1;
  endTime = 0;
  random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  start(mode = "story", skip = false) {
    this.assisted = this.bot;
    this.input.clear();
    this.input.used.clear();
    this.mode = mode;
    this.coordinatePairs = mode === "hold";
    this.paused = false;
    this.status = "play";
    this.score =
      this.parries =
      this.taken =
      this.time =
      this.longest =
      this.escaped =
      this.kills =
        0;
    this.standing = 60;
    this.h = new Hero();
    this.input.angle = this.input.pitch = 0;
    this.enter(mode === "hold" || skip ? 1 : 0);
  }
  retry() {
    if (this.mode === "hold" || this.status === "win") {
      this.start(this.mode, true);
      return;
    }
    this.paused = false;
    this.status = "play";
    this.h = new Hero();
    this.input.angle = 0;
    [
      this.score,
      this.parries,
      this.taken,
      this.time,
      this.longest,
      this.kills,
      this.standing,
    ] = this.checkpoint;
    this.h.z = [0, 0, 18, 143][this.stage];
    this.enter(this.stage);
  }
  enter(stage: number) {
    this.checkpoint = [
      this.score,
      this.parries,
      this.taken,
      this.time,
      this.longest,
      this.kills,
      this.standing,
    ];
    this.stage = stage;
    this.focus = this.counter = undefined;
    this.nextRush = 0;
    this.units.length =
      this.allies.length =
      this.elapsed =
      this.flags =
      this.stop =
      this.slow =
      this.input.ttl =
        0;
    this.boss = undefined;
    this.input.press = "";
    this.h.y = 0;
    this.h.a = 0;
    this.h.guard = 0;
    const n = this.count;
    if (stage === 0) {
      this.h.pose("raise", 4);
      this.h.y = 2.4;
      for (let j = 0; j < 60; j++) {
        let b = new Body();
        b.kind = 5;
        b.id = j;
        b.x = (j % 2 ? -1 : 1) * (13 + this.random() * 9);
        b.z = this.random() * 32 - 4;
        b.a = b.x < 0 ? 1 : -1;
        this.allies.push(b);
      }
      this.event("horn", this.h);
    }
    if (stage < 2) {
      this.escaped = 0;
      for (let j = 0; j < n; j++) {
        let b = this.spawn(
          j === 0 ? 0 : (this.random() - 0.5) * min(21, 4 + j * 0.32),
          j === 0 ? 2.4 : 7 + j * 0.34 + this.random() * 3,
          j === 0 ? 1 : j > 10 && j % 13 === 0 ? 1 : 0,
        );
        b.spawn = j;
        b.role = j >= 10 && j % 5 === 2 ? "runner" : "line";
      }
    } else if (stage === 2) {
      for (let [j, l] of m.sites.entries()) {
        let officer = this.spawn(l.x, l.z, 3, l.name);
        officer.spawn = j;
        for (let i = 0; i < Math.floor(n / 3) - 1; i++) {
          let k = i % 9 === 0 && j !== 0 ? 2 : i % 4 === 0 && j !== 1 ? 1 : 0;
          let b = this.spawn(
            clamp(l.x + (this.random() - 0.5) * 17, -11, 11),
            l.z + (k === 2 ? 6 : (this.random() - 0.5) * 18),
            k,
            "post",
          );
          b.spawn = j;
        }
      }
    } else {
      this.boss = this.spawn(0, m.captain, 4, "Captain");
      for (let j = 0; j < 80; j++) {
        let b = new Body();
        b.id = j;
        b.a = (tau * j) / 80;
        b.x = -sin(b.a) * 9;
        b.z = m.captain - cos(b.a) * 9;
        b.kind = j % 3 === 1 ? 5 : 0;
        this.allies.push(b);
      }
    }
    this.say(
      ["", "Close the pass", "Take three standards", "Break the guard"][stage],
    );
  }
  say(s: string) {
    this.message = s;
    this.banner = 2.1;
  }
  defeat(b: Body) {
    super.defeat(b);
    if (b.kind === 3) {
      this.flags++;
      this.score += 1500;
      this.say(b.role + " taken");
      for (let o of this.units)
        if (o.kind < 3 && o.spawn === b.spawn && o.hp > 0) {
          o.hp = 0;
          o.pose("run", 4);
          o.a = 0.1;
        }
    }
  }
  finish(win: boolean) {
    this.h.pose("idle", 0);
    this.h.speed = this.h.flash = this.h.volleyT = 0;
    for (let o of this.units) {
      o.speed = o.flash = 0;
      if (o.hp > 0) o.pose(win ? "kneel" : "idle", 0.86);
    }
    if (win && this.boss) {
      this.boss.a = atan2(this.h.x - this.boss.x, this.h.z - this.boss.z);
      this.h.a = this.boss.a + pi;
      for (let o of this.allies)
        if (o.kind !== 5) o.pose("kneel", 0.9 + this.random() * 0.74);
    }
    this.status = win ? "win" : "loss";
    this.endTime = 0;
    this.event(this.status, this.h);
    if (
      !this.bot &&
      !this.assisted &&
      this.mode === "hold" &&
      this.score > this.best
    ) {
      this.best = this.score;
      save("best", String(this.best));
    }
    if (!win) {
      this.allies = [];
      for (let j = 0; j < 9; j++) {
        let b = new Body();
        b.kind = 5;
        b.a = (j * tau) / 9;
        b.x = this.h.x + sin(b.a) * 3;
        b.z = this.h.z + cos(b.a) * 3;
        b.pose("block", 1);
        this.allies.push(b);
      }
    }
  }
  get target() {
    const h = this.h;
    let best = 1e5,
      boss: Body | undefined;
    for (let b of this.units)
      if (b.hp > 0 && b.kind >= 3) {
        let d = hypot(b.x - h.x, b.z - h.z);
        if (d < best) {
          boss = b;
          best = d;
        }
      }
    return boss;
  }
  get duration() {
    return this.mode === "hold" ? m.hold : m.time;
  }
  get objective() {
    if (this.stage === 0)
      return "Inspired by the Battle of Umberkhind, 1661. Some events are dramatised.";
    if (this.stage === 1)
      return this.mode === "hold"
        ? "Hold the pass   ·   " +
            Math.ceil(this.duration - this.elapsed) +
            "s   ·   " +
            this.score.toLocaleString() +
            " points"
        : "Defend the cairn   ·   " +
            Math.ceil(this.duration - this.elapsed) +
            "s   ·   " +
            this.escaped +
            " / 25 escaped";
    let b = this.target;
    return (
      (this.stage === 2
        ? "Standards   " + this.flags + " / 3"
        : "Break the guard") +
      (b
        ? "   ·   " +
          b.role +
          "   " +
          Math.ceil(hypot(this.h.x - b.x, this.h.z - b.z)) +
          " m"
        : "")
    );
  }
  auto() {
    let h = this.h,
      i = this.input,
      b = this.target,
      d = 1e4;
    if (!b)
      for (let o of this.units) {
        let n =
          hypot(h.x - o.x, h.z - o.z) -
          (o.role === "runner" && o.z < 2.55 ? 1.65 : 0);
        if (o.hp > 0 && n < d) {
          d = n;
          b = o;
        }
      }
    if (!b) return;
    d = hypot(b.x - h.x, b.z - h.z);
    i.angle = atan2(b.x - h.x, b.z - h.z);
    i.keys.clear();
    if (this.stage === 1 && hypot(h.x, h.z) > 3.5) {
      i.angle = atan2(-h.x, -h.z);
      i.keys.add("KeyW");
    } else if (d > 1.55 && (this.stage !== 1 || d < 3.5)) i.keys.add("KeyW");
    i.block = false;
    if (h.state === "idle" || h.state === "block") {
      if (this.mode === "hold") {
        let gun = this.units.find(
          (o) => o.kind === 2 && o.state === "wind" && o.t < 0.16,
        );
        if (gun) {
          i.angle = atan2(gun.x - h.x, gun.z - h.z);
          i.block = true;
          return;
        }
      }
      if (
        this.mode === "hold" &&
        h.charge > 0 &&
        h.volleyT <= 0 &&
        this.near >= 6
      ) {
        i.queue("volley");
        return;
      }
      if (b.state === "wind" && b.t < 0.16 && d < 2.45) {
        i.block = true;
        return;
      }
      if (d < 3.4)
        i.queue(
          h.power >= 100
            ? "storm"
            : (b.kind === 1 || b.kind === 4) && b.broken <= 0
              ? "shove"
              : h.cd <= 0 && this.near > 3
                ? "sweep"
                : d < 2.6
                  ? "strike"
                  : "shove",
        );
    }
  }
  step(dt: number) {
    if (this.paused || this.status === "menu") return;
    const h = this.h;
    if (this.status !== "play") {
      this.endTime += dt;
      if (this.status === "loss")
        for (let b of this.allies) {
          let d = 1.24 + 1.76 * max(0, 1 - this.endTime * 2);
          b.x = h.x + sin(b.a) * d;
          b.z = h.z + cos(b.a) * d;
        }
      else {
        for (let o of this.units) o.t -= dt;
        for (let o of this.allies) o.t -= dt;
      }
      return;
    }
    this.banner -= dt;
    this.elapsed += dt;
    if (
      this.mode === "hold" &&
      this.elapsed % 18 < dt &&
      this.elapsed < 89 &&
      this.elapsed > 1
    ) {
      h.hp = min(100, h.hp + 40);
      h.charge++;
      this.say("Wave " + (Math.floor(this.elapsed / 18) + 1));
    }
    if (this.stage === 0) {
      h.t -= dt;
      h.y = 2.4 * clamp((7.8 - this.elapsed) / 1.5, 0, 1);
      for (let b of this.allies) {
        b.x += sin(b.a) * dt * 2.55;
        b.z += dt * 1.6;
        b.y = max(0, Math.abs(b.x) - 11) * 0.5;
        b.speed = 4;
        b.walk += dt * 9;
      }
      if (this.elapsed >= 8 || this.input.press) {
        this.input.held = false;
        h.pose("idle", 0);
        this.enter(1);
      }
      return;
    }
    if (this.bot) this.auto();
    super.step(dt);
    if (h.hp <= 0) {
      this.finish(false);
      return;
    }
    if (this.stage === 1) {
      h.z = min(19, h.z);
      for (let b of this.units) {
        if (b.z < -2.4 && b.hp > 0) {
          this.escaped++;
          b.hp = 0;
          b.pose("gone", -1);
        }
        if (b.hp <= 0 && b.t < -0.8) {
          b.x = (this.random() - 0.5) * 17;
          b.z =
            19 +
            this.random() * 11 -
            (this.mode === "hold" ? Math.floor(this.elapsed / 18) * 2.6 : 0);
          b.kind =
            this.random() < 0.13
              ? 1
              : this.mode === "hold" &&
                  this.random() < 0.012 * Math.floor(this.elapsed / 18)
                ? 2
                : 0;
          b.resetMind();
          b.hp = [30, 45, 20][b.kind];
          b.role = b.id % 6 === 2 ? "runner" : "line";
          b.pose("wait", 0.3);
          b.vx = b.vz = 0;
        }
      }
      this.standing = max(1, 60 - this.escaped - Math.floor(this.taken / 2));
      if (this.mode !== "hold" && this.escaped >= m.limit) this.finish(false);
      else if (this.elapsed >= this.duration) {
        if (this.mode === "hold") this.finish(true);
        else {
          this.enter(2);
          h.hp = min(100, h.hp + 35);
          this.slow = 0.25;
        }
      }
    } else if (this.stage === 2) {
      if (this.flags === 3 && this.banner < 0.45) this.enter(3);
    } else if (this.boss) {
      const b = this.boss;
      if (b.hp <= 0) {
        this.finish(true);
        return;
      }
      if (b.hp <= 335 && b.phase === 1) {
        b.phase = 2;
        this.say("The guard advances");
        for (let j = 0; j < 6; j++) this.spawn(sin(j) * 6, b.z + cos(j) * 6);
      }
      if (b.hp <= 160 && b.phase === 2) {
        b.phase = 3;
        this.event("break", b);
        this.say("Last stand");
      }
      for (let o of this.allies) {
        let d = 9 + max(0, 4 - hypot(o.x - h.x, o.z - h.z)) * 0.35;
        o.x = -sin(o.a) * d;
        o.z = m.captain - cos(o.a) * d;
        o.walk += dt * 2;
        if (this.stop > 0 && o.id % 3 === this.tick % 3) o.pose("flinch", 0.35);
        o.t -= dt;
        if (o.t < 0) o.state = "idle";
      }
    }
  }
}

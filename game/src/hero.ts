import { C, Body, diff, atan2, abs, hypot, pi, cos, sin, min } from "./config";
import type { Battle } from "./combat";
export class Hero extends Body {
  hp = C.hp;
  charge = C.charges;
  power = 0;
  cd = 0;
  chain = 0;
  last = 0;
  strikeTime = 0;
  guard = 0;
  impact = -1;
  inv = 0;
  spin = 0;
  boost = 0;
  hurt = 0;
  volleyT = 0;
  tx = 0;
  tz = 0;
  step(g: Battle, dt: number) {
    const i = g.input;
    this.t -= dt;
    this.cd -= dt;
    this.inv -= dt;
    this.hurt -= dt;
    this.strikeTime -= dt;
    this.flash -= dt;
    if ((this.last -= dt) < 0) this.chain = 0;
    if (this.volleyT > 0 && (this.volleyT -= dt) <= 0) {
      g.event("rain", this);
      g.hit("volley");
    }
    let move = hypot(i.x, i.z) > 0.12,
      aim = i.angle + (move ? atan2(i.x, i.z) : 0),
      cmd = i.press;
    if (this.impact > 0 && (this.impact -= dt) <= 0) g.hit(this.state);
    if (this.t <= 0 && this.state !== "block") this.state = "idle";
    const free = this.state === "idle" || this.state === "block",
      cancel =
        free ||
        (this.impact <= 0 && this.state !== "dodge" && this.state !== "storm");
    if (cmd === "dodge" && cancel) {
      this.a = aim;
      this.pose(cmd, C.roll);
      this.inv = C.invuln;
      g.event("dash", this);
      i.press = "";
    } else if (i.block && cancel && (!cmd || !free)) {
      this.guard += dt;
      this.a = i.angle;
      this.state = "block";
    } else if (free) {
      this.guard = 0;
      this.state = "idle";
      this.a = g.focus ? i.angle : aim;
      if (
        cmd &&
        !(
          (cmd === "storm" && this.power < 100) ||
          (cmd === "volley" && (!this.charge || this.volleyT > 0)) ||
          (cmd === "sweep" && this.cd > 0)
        )
      ) {
        let score = 99,
          d = 8;
        for (const b of g.units) {
          if (b.hp <= 0) continue;
          let a = atan2(b.x - this.x, b.z - this.z),
            delta = abs(diff(a, aim)),
            dist = hypot(b.x - this.x, b.z - this.z),
            n =
              dist +
              delta * 1.6 -
              (b === g.focus ? 2 : 0) -
              (b === g.counter ? 6 : 0);
          if (
            (delta <= pi / 3 ||
              (b === g.counter && cmd === "strike") ||
              (b === g.focus && cmd !== "volley")) &&
            dist <= (cmd === "volley" ? 22 : 4) &&
            n < score
          ) {
            this.a = a;
            score = n;
            d = dist;
          }
        }
        if (cmd === "volley") {
          this.charge--;
          d = Math.max(3, d);
          this.tx = this.x + sin(this.a) * d;
          this.tz = this.z + cos(this.a) * d;
          this.volleyT = C.delay;
          g.event("volley", this);
        } else {
          const [duration, impact] = C.moves[cmd as keyof typeof C.moves];
          this.pose(cmd, duration);
          this.impact = impact;
          if (cmd === "strike") {
            this.combo = this.strikeTime > 0 ? (this.combo + 1) % 3 : 0;
            this.strikeTime = 0.78;
            this.boost = min(0.55, Math.max(0, d - 1.35));
          }
          if (cmd === "storm") {
            this.power = 0;
            this.spin = 0;
          }
          if (cmd === "sweep") this.cd = C.sweepCD;
          g.event("slash", this);
        }
        i.press = "";
      }
    }
    if (this.state !== "block") this.guard = 0;
    if (this.state === "storm" && (this.spin -= dt) <= 0) {
      this.spin = 0.23;
      g.hit("storm");
    }
    let speed =
      move && this.state !== "dodge"
        ? C.speed *
          (this.state === "idle" || this.state === "storm"
            ? 1
            : this.state === "block"
              ? 0.55
              : 0.48)
        : 0;
    this.speed = speed;
    this.walk += speed * dt * 2.4;
    let push =
      this.state === "dodge"
        ? C.dodge / C.roll
        : this.state === "strike" && this.impact > 0
          ? this.boost / 0.1
          : 0;
    this.x += dt * (sin(aim) * speed + sin(this.a) * push);
    this.z += dt * (cos(aim) * speed + cos(this.a) * push);
  }
}

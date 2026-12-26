export const C = {
  hp: 100,
  speed: 6,
  buffer: 0.15,
  strike: [18, 18, 30],
  arc: 100,
  reach: 2.2,
  launch: 2.5,
  sweep: 14,
  sweepCD: 0.9,
  sweepRange: 2.8,
  block: 140,
  parry: 0.18,
  stagger: 1.5,
  shove: 4,
  dodge: 4,
  roll: 0.35,
  invuln: 0.2,
  volley: 5,
  delay: 0.8,
  charges: 3,
  resolve: 4,
  riposte: 12,
  storm: 6,
  stormRange: 3.5,
  hpBy: [30, 45, 20, 160, 500],
  hurt: [8, 9, 22, 12, 14],
  wind: [0.6, 0.72, 1.4, 0.68, 0.78],
  heal: 35,
  rout: 14,
  moves: {
    strike: [0.34, 0.1],
    sweep: [0.59, 0.17],
    shove: [0.43, 0.12],
    dodge: [0.35, 0],
    storm: [6, 0],
  },
};
export const pi = Math.PI,
  tau = pi * 2,
  { cos, sin, atan2, hypot, min, max, abs } = Math;
export function diff(a: number, b: number) {
  return atan2(sin(a - b), cos(a - b));
}
export function clamp(n: number, l: number, h: number) {
  return min(h, max(l, n));
}
export class Body {
  x = 0;
  z = 0;
  a = 0;
  y = 0;
  vx = 0;
  vz = 0;
  walk = 0;
  speed = 0;
  hp = 30;
  kind = 0;
  state = "idle";
  t = 0;
  dur = 0;
  flash = 0;
  down = 0;
  id = 0;
  broken = 0;
  combo = 0;
  aim = 0;
  phase = 1;
  goalX = 0;
  goalZ = 0;
  dist = 0;
  role = "";
  intent = "advance";
  radius = 3.9;
  side = 0;
  dx = 0;
  dz = 0;
  nerve = 0;
  riposte = 0;
  lastFrame = -1;
  blendFrame = 0;
  fade = 0;
  facing = NaN;
  look = 0;
  resetMind() {
    this.intent = "advance";
    this.radius = 3.9;
    this.nerve =
      this.dx =
      this.dz =
      this.side =
      this.riposte =
      this.combo =
      this.broken =
      this.flash =
      this.fade =
        0;
    this.lastFrame = -1;
    this.a = pi;
    this.facing = NaN;
  }
  spawn = 0;
  pose(s: string, t: number) {
    this.state = s;
    this.dur = this.t = t;
  }
  get p() {
    return clamp(1 - this.t / (this.dur || 1), 0, 1);
  }
}
export type EventFn = (type: string, b: Body, n?: number) => void;

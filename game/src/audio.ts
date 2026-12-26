import { Body, cos, sin, clamp } from "./config";
import type { Game } from "./game";
import { load, save } from "./save";
let ac: AudioContext,
  master: GainNode,
  drums: GainNode,
  noise: AudioBuffer,
  beat = 0,
  next = 0,
  hit = 0,
  listener: Game;
export const settings = {
  volume: 0.72,
  music: 0.42,
  mute: false,
  shake: true,
  large: false,
  toggle: false,
};
try {
  Object.assign(settings, JSON.parse(load("settings") || "{}"));
} catch {}
export function volume() {
  save("settings", JSON.stringify(settings));
  if (ac) {
    master.gain.value = settings.mute ? 0 : settings.volume;
    drums.gain.value = settings.music;
  }
}
export function start() {
  try {
    if (!ac) {
      ac = new AudioContext();
      master = ac.createGain();
      drums = ac.createGain();
      drums.connect(master);
      master.connect(ac.destination);
      volume();
      noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
      const data = noise.getChannelData(0);
      for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1;
    }
    void ac.resume().catch(() => {});
  } catch {}
}
function play(
  f: number,
  end: number,
  v: number,
  d: number,
  pan = 0,
  type: OscillatorType | "noise" = "sine",
  delay = 0,
  drum = false,
) {
  const t = ac.currentTime + delay;
  const gain = ac.createGain(),
    p = ac.createStereoPanner();
  p.pan.value = clamp(pan, -1, 1);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(v, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
  gain.connect(p).connect(drum ? drums : master);
  if (type === "noise") {
    const n = ac.createBufferSource(),
      filter = ac.createBiquadFilter();
    n.buffer = noise;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(f, t);
    filter.frequency.exponentialRampToValueAtTime(end, t + d);
    n.connect(filter).connect(gain);
    n.start(t);
    n.stop(t + d);
  } else {
    const n = ac.createOscillator();
    n.type = type;
    n.frequency.setValueAtTime(f, t);
    n.frequency.exponentialRampToValueAtTime(end, t + d);
    n.connect(gain);
    n.start(t);
    n.stop(t + d);
  }
}
export function sound(s: string, b: Body) {
  if (!ac || !noise) return;
  let h = listener?.h,
    a = listener?.input.angle || 0,
    p = h
      ? clamp(((b.x - h.x) * cos(a) - (b.z - h.z) * sin(a)) * 0.23, -1, 1)
      : 0;
  if (["hit", "heavy", "guard", "parry", "hurt", "break"].includes(s)) {
    if (hit > ac.currentTime && s !== "parry") return;
    hit = ac.currentTime + 0.022;
    play(163, 33, s === "heavy" ? 0.45 : 0.21, 0.26, p);
    play(2300, 410, 0.21, 0.12, p, "noise");
    for (let n of [1, 1.47, 2.17, 3.76]) {
      let f = (780 + Math.random() * 60) * n;
      play(f, f * 0.98, 0.062 / n, s === "parry" ? 1.1 : 0.34, p);
    }
    if (s === "heavy") {
      drums.gain.setValueAtTime(0.07, ac.currentTime);
      drums.gain.linearRampToValueAtTime(settings.music, ac.currentTime + 0.24);
    }
  } else if (s === "horn" || s === "rout") {
    for (let j = 0; j < 4; j++)
      for (let n of [1, 2, 3, 4, 5]) {
        play(
          152 * n,
          173 * n,
          0.111 / n / (1 + j),
          2.1,
          j % 2 ? 0.66 : -0.56,
          "triangle",
          j * 0.36,
        );
        play(
          171 * n,
          166 * n,
          0.13 / n / (1 + j),
          2.15,
          j % 2 ? 0.66 : -0.56,
          "sine",
          0.22 + j * 0.36,
        );
      }
    if (s === "rout")
      for (let j = 0; j < 8; j++)
        play(420 + 80 * j, 176, 0.29, 2.9, sin(j), "noise", j * 0.08);
  } else if (s === "warn") {
    play(
      b.kind === 2 ? 1590 : 387,
      b.kind === 2 ? 2850 : 674,
      0.068,
      b.kind === 2 ? 1.33 : 0.51,
      p,
      "triangle",
    );
    play(1100, 330, 0.14, 0.36, p, "noise");
  } else if (s === "shot") {
    play(4400, 100, 0.72, 0.49, p, "noise");
    play(95, 32, 0.55, 0.6, p);
    play(920, 90, 0.26, 1.3, -p, "noise", 0.23);
  } else if (s === "volley" || s === "rain")
    for (let i = 0; i < 12; i++)
      play(
        s === "volley" ? 3570 : 810,
        300,
        0.07,
        s === "volley" ? 0.7 : 0.21,
        sin(i),
        "noise",
        i * 0.017,
      );
  else if (s === "slash" || s === "dash")
    play(2200, 340, 0.145, 0.29, p, "noise");
}
export function ambience(g: Game) {
  listener = g;
  if (!ac || !noise || g.paused || settings.mute || ac.currentTime < next)
    return;
  beat++;
  next = ac.currentTime + (g.status === "play" ? 0.247 : 1.3);
  if (g.status === "play" && g.stage > 0) {
    if (beat % 2 === 0 || g.h.chain > 5)
      play(
        beat % 4 === 0 ? 134 : 189,
        beat % 4 === 0 ? 49 : 88,
        0.29,
        0.32,
        0,
        "sine",
        0,
        true,
      );
    if (g.h.chain > 12 || beat % 8 === 7)
      play(3400, 400, 0.16, 0.19, 0.31, "noise", 0.125, true);
    if (beat % 8 === 0) play(380, 241, 0.13, 2.6, 0, "noise");
  } else if (g.status !== "loss") {
    play(580, 340, 0.07, 2.7, 0.35, "noise");
    if (beat % 3 === 0) {
      play(1860, 2940, 0.019, 0.26, -0.62);
      play(2370, 1530, 0.017, 0.32, -0.57, "sine", 0.21);
    }
  }
}

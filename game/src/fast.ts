import { FastQuality } from "./quality";
import { Threats } from "./threat";
// Lightweight perspective view. Exactly the same Game, controls, animations
// and camera bearings as the mesh renderer. No WebGL context required.
import { Game } from "./game";
import { UI } from "./ui";
import { type Body, clamp, cos, sin, diff, pi, tau } from "./config";
import { animation } from "./rig";
import { frames, atlas } from "./fast.json";
import { start, sound, ambience, settings } from "./audio";

const offsets = frames.map((_, i) =>
  frames.slice(0, i).reduce((a, b) => a + b, 0),
);
const urls = {
  Officer: "./PassOfficer.webp",
  Guard: "./PassGuard.webp",
  Scout: "./PassScout.webp",
  Captain: "./PassCaptain.webp",
  trees: "./tree1.webp",
  crown: "./tree0.webp",
  road: "./PassPath.webp",
  banks: "./PassBanks.webp",
};
type Key = keyof typeof urls;
type Sprite = {
  x: number;
  y: number;
  d: number;
  px: number;
  body?: Body;
  tree?: boolean;
  bank?: number;
  size?: number;
  aspect?: number;
};
type Spark = {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  t: number;
  life: number;
  steel: boolean;
};
function buffer(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d", { willReadFrequently: true })!;
}
function landscape(c: CanvasRenderingContext2D, tree: HTMLImageElement) {
  const w = c.canvas.width,
    h = c.canvas.height;
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#594b42");
  sky.addColorStop(0.21, "#ffce88");
  sky.addColorStop(0.33, "#dba569");
  sky.addColorStop(0.68, "#835639");
  sky.addColorStop(1, "#443129");
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  for (let row = 0; row < 3; ++row) {
    c.fillStyle = ["#976c4e", "#715342", "#463a30"][row];
    c.globalAlpha = 0.48;
    c.beginPath();
    c.moveTo(0, h * 0.38);
    for (let i = 0; i <= 120; i++) {
      const x = i / 120;
      const ridge =
        0.145 +
        row * 0.044 -
        0.5 * Math.pow(Math.abs(x - 0.55), 1.5) +
        0.012 * sin(i * 0.38 + row * 7) +
        0.005 * sin(i * 7.123);
      c.lineTo(x * w, h * ridge);
    }
    c.lineTo(w, h * 0.38);
    c.fill();
  }
  c.globalAlpha = 0.52;
  for (let i = 0; i < 35; i++) {
    const x = (i - 0.5) / 33;
    const sz = h * (0.21 + 0.07 * sin(i * 7.8) + Math.abs(x - 0.56) * 0.7);
    c.drawImage(tree, x * w - sz * 0.44, h * 0.32 - sz, sz * 0.88, sz);
  }
  c.globalAlpha = 1;
  const fog = c.createLinearGradient(0, h * 0.1, 0, h * 0.45);
  fog.addColorStop(0, "#ffda8900");
  fog.addColorStop(0.52, "#d59f6e");
  fog.addColorStop(1, "#a4715100");
  c.fillStyle = fog;
  c.fillRect(0, 0, w, h * 0.5);
}
export async function fast(
  g: Game,
  params: URLSearchParams,
  progress: HTMLProgressElement,
) {
  const images = {} as Record<Key, HTMLImageElement>;
  const keys = Object.keys(urls) as Key[];
  let ready = 0;
  await Promise.all(
    keys.map(async (key) => {
      const im = new Image();
      im.src = urls[key];
      await im.decode();
      images[key] = im;
      progress.value = ++ready / keys.length;
    }),
  );
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d", {
    alpha: false,
    willReadFrequently: true,
  })!;
  document.body.appendChild(canvas);
  let sky = buffer(1, 1),
    back = buffer(1, 1),
    glow = buffer(1, 1),
    w = 0,
    h = 0;
  const treeSmall = [images.trees, images.crown].map((im) => {
    const tile = buffer(224, 256);
    tile.drawImage(im, 0, 0, 224, 256);
    return tile.canvas;
  });
  // Store prelit ground as packed pixels. A copy per visible sample replaces
  // per-pixel terrain shading. The coarser mip limits distant shimmer.
  function terrain(width: number) {
    const tile = buffer(width, width * 2);
    tile.drawImage(images.road, 0, 0, width, width * 2);
    return new Uint32Array(
      tile.getImageData(0, 0, width, width * 2).data.buffer,
    );
  }
  const nearMap = terrain(1024),
    farMap = terrain(256);
  const floor = buffer(640, 300),
    field = floor.createImageData(640, 300);
  const raw = new Uint32Array(field.data.buffer);
  const embankment = buffer(144, 960);
  embankment.drawImage(images.banks, 0, 0, 144, 960);
  let lastX = 1e4,
    lastZ = 1e4,
    lastAngle = 9,
    lastRange = 0,
    lastHeight = 0;
  const shadow = buffer(96, 40),
    fade = shadow.createRadialGradient(48, 0, 2, 48, 0, 46);
  shadow.translate(0, 20);
  shadow.scale(1, 0.4);
  fade.addColorStop(0, "#130e0bd2");
  fade.addColorStop(1, "#1b0f0700");
  shadow.fillStyle = fade;
  shadow.fillRect(0, -50, 96, 100);
  const quality = new FastQuality();
  let rescale = false;
  function resize() {
    rescale = false;
    const s = Math.min(1, quality.width / innerWidth, 680 / innerHeight);
    if (Math.round(innerWidth * s) === w && Math.round(innerHeight * s) === h)
      return;
    lastX = 1e4;
    canvas.width = w = Math.round(innerWidth * s);
    canvas.height = h = Math.round(innerHeight * s);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    sky = buffer(w, h);
    landscape(sky, images.trees);
    back = buffer(w, h);
    glow = buffer(w, h);
    const light = glow.createRadialGradient(
      w * 0.57,
      h * 0.11,
      0,
      w * 0.57,
      h * 0.11,
      h * 0.62,
    );
    light.addColorStop(0, "#fffedaff");
    light.addColorStop(0.065, "#ffecb7d8");
    light.addColorStop(0.32, "#ffb24151");
    light.addColorStop(1, "#ffbd4e00");
    glow.fillStyle = light;
    glow.fillRect(0, 0, w, h * 0.75);
    // Shafts meet at the directional light and fade before the fight.
    const veil = glow.createLinearGradient(0, 0.11 * h, 0, 0.53 * h);
    veil.addColorStop(0, "#ffedb716");
    veil.addColorStop(1, "#ffdf9000");
    glow.fillStyle = veil;
    for (let i = 1; i < 22; i++) {
      const dx = sin(i * 13.81) * 0.73;
      glow.beginPath();
      glow.moveTo(w * 0.57, h * 0.09);
      glow.lineTo(w * 0.57 + h * dx, h * 0.57);
      glow.lineTo(w * 0.57 + h * (dx + 0.026 + 0.021 * cos(i)), h * 0.57);
      glow.fill();
    }
  }
  resize();
  window.addEventListener("resize", resize);
  const ui = new UI(g, canvas, params),
    target = document.getElementById("mark")!;
  const threats = new Threats();
  const sparks: Spark[] = [];
  let angle = 0,
    kick = 0,
    stamp = 0;
  g.event = (event, b) => {
    sound(event, b);
    if (
      !["hit", "heavy", "parry", "counter", "break", "guard", "rout"].includes(
        event,
      )
    )
      return;
    kick = event === "hit" ? 0.4 : 1;
    if (event === "parry" || event === "hit") g.input.rumble(event === "parry");
    const steel = event === "guard" || event === "parry" || event === "counter";
    const intensity = event === "parry" ? 1.6 : event === "heavy" ? 1.28 : 1;
    const axis = b === g.h ? b.a : Math.atan2(b.x - g.h.x, b.z - g.h.z);
    const reach = b === g.h ? 0.52 : -0.29;
    const count = steel ? 14 : event === "heavy" ? 7 : 5;
    for (let j = 0; j < count && sparks.length < 126; j++) {
      const t = axis + sin(j * 7.6 + b.id) * 1.24;
      const speed = (2 + 1.42 * sin(j * 4.21)) * intensity;
      const life = 0.14 + (0.12 * (j % 6)) / 5;
      sparks.push({
        x: b.x + sin(axis) * reach,
        z: b.z + cos(axis) * reach,
        y: 1.16 + b.y,
        dx: sin(t) * speed,
        dz: cos(t) * speed,
        dy: 1.2 + 1.95 * cos(j * 3.21),
        t: life,
        life,
        steel,
      });
    }
  };
  window.addEventListener("pointerdown", start);

  g.count = 140;
  g.bot = params.has("autoplay") || params.has("watch") || params.has("cine");
  const hold = params.has("hold") || params.has("watch");
  g.start(hold ? "hold" : "story", params.has("skip"));
  if (!g.bot && !hold && !params.has("skip")) g.status = "menu";
  // Project the existing world coordinates and sort visible bodies by depth.
  const sprites: Sprite[] = [];
  let horizon = 0,
    eye = 0,
    s = 0,
    co = 0,
    range = 0,
    f = 0,
    middle = 0;
  function project(x: number, z: number, y = 0): Sprite {
    const dx = x - g.h.x,
      dz = z - g.h.z;
    const d = range + dx * s + dz * co,
      px = f / d;
    return {
      x: middle + (dx * co - dz * s) * px,
      y: horizon + (eye - y) * px,
      d,
      px,
    };
  }
  function add(b: Body) {
    if (b.hp <= 0 && b.t < -0.6 && b.state !== "kneel") return;
    const a = project(b.x, b.z, b.y);
    if (
      a.d < range - 3.1 ||
      a.d > 43 ||
      a.x < -a.px * 1.8 ||
      a.x > w + a.px * 1.8
    )
      return;
    if (a.d < range - 0.3 && Math.abs(a.x - middle) < a.px * 0.73) return;
    a.body = b;
    sprites.push(a);
  }
  function ground(c: CanvasRenderingContext2D, yaw: number) {
    // Inverse-project the soil into a reusable texture once per camera move.
    // A single sample per pixel keeps the perspective continuous at the horizon.
    if (
      Math.abs(g.h.x - lastX) < 0.044 &&
      Math.abs(g.h.z - lastZ) < 0.044 &&
      Math.abs(diff(lastAngle, yaw)) < 0.003 &&
      Math.abs(lastRange - range) < 0.06 &&
      Math.abs(lastHeight - eye) < 0.035 &&
      g.stage > 0
    )
      return;
    c.drawImage(sky.canvas, 0, 0);
    c.save();
    {
      lastX = g.h.x;
      lastZ = g.h.z;
      lastAngle = yaw;
      lastRange = range;
      lastHeight = eye;
      let i = 0;
      for (let j = 0; j < 300; j++) {
        const y = (0.202 + (0.798 * (j + 0.5)) / 300) * h;
        const D = (f * eye) / (y - horizon),
          z = D - range,
          px = f / D;
        const delX = (co * w) / 640 / px,
          delZ = (-s * w) / 640 / px;
        let X = g.h.x + s * z - (co * middle) / px,
          Z = g.h.z + co * z + (s * middle) / px;
        const coarse = D > 17,
          map = coarse ? farMap : nearMap,
          shift = coarse ? 8 : 10,
          mask = (1 << shift) - 1;
        const scale = coarse ? 8 : 32;
        for (let k = 0; k < 640; k++, X += delX, Z += delZ) {
          raw[i++] =
            map[
              (((Z * scale + 4096) & (2 * mask + 1)) << shift) +
                (((X + 16) * scale + 4096) & mask)
            ];
        }
      }
      floor.putImageData(field, 0, 0);
    }
    c.drawImage(floor.canvas, 0, h * 0.202, w, h * 0.798);
    c.restore();
    const haze = c.createLinearGradient(0, h * 0.12, 0, h);
    haze.addColorStop(0, "#d19c6200");
    haze.addColorStop(0.091, "#daaa73");
    haze.addColorStop(0.17, "#edb06eb3");
    haze.addColorStop(0.3, "#e3a76638");
    haze.addColorStop(0.56, "#3d405005");
    haze.addColorStop(1, "#0c101943");
    c.fillStyle = haze;
    c.fillRect(0, h * 0.12, w, h * 0.88);
    sprites.length = 0;
    // Deterministic scatter in world cells. Keep the same scenery on backtracking.
    for (let i = -24; i <= 24; i++)
      for (const side of [-1, 1]) {
        const cell = Math.floor(g.h.z / 2) + i,
          n = side * cell * 4.119 + side * 2.75;
        const z = 2 * cell + sin(n) * 0.95,
          sway = cos(n * 1.742);
        function prop(
          offset: number,
          dz: number,
          kind: number,
          width: number,
          aspect: number,
        ) {
          const a = project(side * offset, z + dz);
          if (
            a.d < range - 2 ||
            a.d > 45 ||
            a.x < -0.54 * width * a.px ||
            a.x > w + 0.54 * width * a.px
          )
            return;
          a.size = width;
          a.aspect = aspect;
          if (kind < 0) a.tree = sway > 0;
          else a.bank = kind * 2 + (sin(n * 5.56 + kind) > 0 ? 1 : 0);
          sprites.push(a);
        }
        if (cell % 3 === 0)
          prop(17 + sway, 0, 0, 11 + 2 * cos(n), 0.7 + 0.18 * sin(n));
        const span = 11 + 3 * sway + 1.7 * sin(n * 3.62);
        prop(11.9 + 2.9 * sin(n * 5.31), 0, -1, span, 1.2);
        if (Math.abs(i) > 15) continue;
        if (cell % 2 === 0)
          prop(8.8 + 1.58 * sway, 0, 1, 2.8 + 1.85 * sin(n * 7), 0.67);
        if (cell % 7 === 0) prop(7.85 + sin(n), 1.1, 4, 3.4, 0.39);
        prop(6.8 + 1.56 * cos(n * 9), 0.35, 2, 1.82 + 0.69 * sway, 0.64);
        prop(4.85 + 1.4 * sin(n * 8), -0.58, 3, 0.42 + 0.18 * sway, 1.5);
        prop(5.8 + 1.21 * sway, 0.68, 3, 0.52 + 0.21 * sin(n), 1.45);
      }
    sprites.sort((a, b) => b.d - a.d);
    for (const a of sprites) {
      const { d, px, x, y } = a;
      const fog = clamp(1 - (d - 10) * 0.031, 0.09, 1);
      const width = px * a.size!,
        height = width * a.aspect!,
        bank = a.bank;
      c.globalAlpha = bank === 6 || bank === 7 ? 0.56 * fog : fog;
      const radius = bank === undefined ? px * 1.75 : width * 0.51;
      c.drawImage(
        shadow.canvas,
        x - radius,
        y - radius * 0.26,
        radius * 2,
        radius * 0.52,
      );
      if (bank !== undefined) {
        const source = width < 185 ? embankment.canvas : images.banks;
        const sh = source.height / 10;
        c.drawImage(
          source,
          0,
          bank * sh,
          source.width,
          sh,
          x - width * 0.5,
          y - height * 0.91,
          width,
          height,
        );
      } else {
        const texture =
          height < 500
            ? treeSmall[a.tree ? 0 : 1]
            : a.tree
              ? images.trees
              : images.crown;
        c.drawImage(
          texture,
          x - 0.5 * width,
          y - height * 0.975,
          width,
          height,
        );
      }
    }
    c.globalAlpha = 1;
    const sunX = middle + f * Math.tan(diff(0.15, yaw));
    if (Math.abs(diff(0.15, yaw)) < 1.35)
      c.drawImage(glow.canvas, sunX - w * 0.57, 0);
  }
  function draw(dt: number) {
    const hero = g.h;
    angle += diff(g.input.angle, angle) * Math.min(1, dt * (g.bot ? 4 : 18));
    const intro = g.stage === 0;
    const spread = clamp(g.near * 0.04, 0, 0.48);
    const pull = intro ? 1 - clamp((g.elapsed - 0.6) / 5.5, 0, 1) : 0;
    const yaw = intro ? pi * pull : angle;
    s = sin(yaw);
    co = cos(yaw);
    eye = 3.18 + spread + g.input.pitch * 2 + pull * 4;
    f = h * 1.02;
    range = 5.28 + spread * 2.15 + pull * 7;
    horizon = h * 0.135;
    middle = w * 0.47 + (settings.shake ? sin(g.time * 74) * kick * 5 : 0);
    ground(back, yaw);
    c.drawImage(back.canvas, 0, 0);
    sprites.length = 0;
    for (const b of g.units) add(b);
    for (const b of g.allies) add(b);
    add(hero);
    sprites.sort((a, b) => b.d - a.d);
    for (const a of sprites) {
      if (!a.body || a.d > 18) continue;
      const { x, y, px } = a;
      const cast = project(a.body.x - 0.45, a.body.z - 1.32);
      const len = Math.hypot(cast.x - x, cast.y - y);
      if (len > 1 && a.body.hp > 0 && a.d < 12) {
        c.save();
        c.globalAlpha = 0.47;
        c.translate(x, y);
        c.rotate(Math.atan2(cast.y - y, cast.x - x));
        c.drawImage(
          shadow.canvas,
          -0.6 * len,
          -0.48 * px,
          len * 3.3,
          0.96 * px,
        );
        c.restore();
      }
      c.drawImage(
        shadow.canvas,
        x - px * 0.71,
        y - px * 0.26,
        px * 1.55,
        px * 0.56,
      );
    }
    if (hero.volleyT > 0) {
      const p = project(hero.tx, hero.tz);
      if (p.d > 2) {
        c.strokeStyle = "#ffdc80";
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(p.x, p.y, 5 * p.px, (5 * p.px * eye) / p.d, 0, 0, tau);
        c.stroke();
      }
    }
    for (const a of sprites) {
      const { body: b, x, y, px, d } = a;
      c.globalAlpha = clamp(1 - (d - 7) * 0.038, 0.12, 1);
      if (b !== hero && d < range - 0.2)
        c.globalAlpha *= clamp(
          (Math.abs(x - middle) / px - 0.65) * 1.5,
          0.12,
          1,
        );
      if (!b) continue;
      const lead = b.kind === 3 || b.kind === 4;
      const sheet =
        b === hero
          ? "Officer"
          : lead
            ? "Captain"
            : b.kind === 2 || b.kind === 5 || (b.kind === 0 && b.id % 3 === 1)
              ? "Scout"
              : "Guard";
      const frame = animation(b, g.time + (intro ? g.elapsed : 0));
      const clip = clamp(Math.floor(frame / 24), 0, frames.length - 1);
      const k = clamp(
        Math.round(((frame % 24) / 23) * (frames[clip] - 1)),
        0,
        frames[clip] - 1,
      );
      const dir = ((Math.round(((b.a - yaw) * 4) / pi) % 8) + 8) % 8;
      const [u, v, bw, bh, left, top, scale] =
        atlas[sheet][(offsets[clip] + k) * 8 + dir];
      const size =
        (px *
          (b === hero ? 1.11 : lead ? 1.22 : 0.97 + 0.05 * sin(b.id * 3.31))) /
        scale;
      if (b.kind === 3 && b.hp > 0) {
        c.fillStyle = "#39231a";
        c.fillRect(x - px * 0.04, y - px * 3.6, px * 0.055, px * 3.6);
        c.fillStyle = "#a72811";
        c.beginPath();
        c.moveTo(x, y - px * 3.6);
        c.lineTo(x + px * 1.5, y - px * (3 + sin(g.time * 3) * 0.13));
        c.lineTo(x, y - px * 2.66);
        c.fill();
      }
      c.drawImage(
        images[sheet],
        u,
        v,
        bw,
        bh,
        x + left * size,
        y + top * size,
        bw * size,
        bh * size,
      );
      if (b === g.focus || b === g.counter) {
        target.hidden = false;
        target.style.left = (x / w) * 100 + "%";
        target.style.top = ((y - 1.48 * px) / h) * 100 + "%";
        target.classList.toggle("riposte", b === g.counter);
      }
      if (b.state === "wind") threats.place(b, x / w, (y - 2.19 * px) / h);
      if (
        b.state === "strike" ||
        b.state === "sweep" ||
        b.state === "storm" ||
        b.state === "swing"
      ) {
        c.strokeStyle = "#fff0bcbe";
        c.lineWidth = Math.max(1, px * 0.022);
        c.beginPath();
        const t = b.a - yaw - pi * 0.5 + (b.p - 0.5) * 2;
        c.ellipse(
          x,
          y - 0.99 * px,
          1.65 * px,
          0.58 * px,
          0,
          t - 1.15,
          t + 0.74,
        );
        c.stroke();
      }
    }
    threats.finish();
    c.globalAlpha = 1;
    // Timed to the simulation's volley landing. Thin bright fletching is
    // visible against a dark canopy and dark wood against dawn haze.
    if (hero.volleyT > 0 && hero.volleyT < 0.62) {
      const t = hero.volleyT;
      c.save();
      c.globalAlpha = clamp((0.62 - t) * 7, 0, 0.92);
      for (let j = 0; j < 42; j++) {
        const r = 4.85 * Math.sqrt((j + 0.5) / 42),
          a = j * 2.4;
        const x = hero.tx + sin(a) * r - 12 * t,
          z = hero.tz + cos(a) * r;
        const y = 0.12 + 16 * t + 6 * t * t;
        const q = project(x, z, y),
          tip = project(x - 0.48, z, y + 0.72);
        if (q.d < 2 || q.y < 0) continue;
        c.strokeStyle = "#321e12";
        c.lineWidth = clamp(q.px * 0.029, 1.1, 2.2);
        c.beginPath();
        c.moveTo(q.x, q.y);
        c.lineTo(tip.x, tip.y);
        c.stroke();
        c.strokeStyle = "#ffedb9";
        c.beginPath();
        c.moveTo(tip.x, tip.y);
        c.lineTo(tip.x + 0.14 * q.px, tip.y + 0.21 * q.px);
        c.stroke();
      }
      c.restore();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const e = sparks[i];
      e.t -= dt;
      if (e.t <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      e.x += dt * e.dx;
      e.y += dt * e.dy;
      e.z += dt * e.dz;
      e.dy -= dt * 10;
      const p = project(e.x, e.z, e.y);
      if (p.d > 2) {
        const tail = project(
          e.x - e.dx * 0.035,
          e.z - e.dz * 0.035,
          e.y - e.dy * 0.035,
        );
        c.globalAlpha = e.t / e.life;
        c.strokeStyle = e.steel ? "#faffff" : "#ffb648";
        c.lineWidth = clamp(p.px * 0.032, 1, 3);
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(tail.x, tail.y);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
    kick = Math.max(0, kick - dt * 4);
  }
  let clock = 0,
    framesDrawn = 0,
    elapsed = 0,
    fps = 0;
  function render(now: number) {
    requestAnimationFrame(render);
    const actual = (now - (stamp || now)) / 1000;
    const dt = clamp(actual, 0, 0.16);
    stamp = now;
    if (document.hidden) return;
    g.input.poll(dt, g.status === "play" && !g.paused);
    if (g.status === "menu") {
      ui.draw(0, 0, 1);
      angle = kick = 0;
      sparks.length = 0;
      threats.finish();
      return;
    }
    clock += dt;
    while (clock >= 1 / 60) {
      g.step(1 / 60);
      clock -= 1 / 60;
    }
    if (!g.paused && !ui.mode) {
      target.hidden = true;
      if (rescale) resize();
      draw(dt);
      ambience(g);
      framesDrawn++;
      elapsed += actual;
      if (elapsed > 0.5) {
        fps = framesDrawn / elapsed;
        rescale = quality.sample(fps);
        elapsed = framesDrawn = 0;
      }
    }
    ui.draw(fps, 0, 1);
    if (ui.debug)
      document.getElementById("debug")!.textContent =
        fps.toFixed(1) + " FPS · Fast view · " + g.units.length + " units";
  }
  requestAnimationFrame(render);
}

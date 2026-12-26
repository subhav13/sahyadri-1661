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
  road: "./Trail.webp",
};
type Key = keyof typeof urls;
type Sprite = {
  x: number;
  y: number;
  d: number;
  px: number;
  body?: Body;
  tree?: boolean;
  tuft?: number;
};
type Spark = {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  t: number;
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
  const sun = c.createRadialGradient(
    w * 0.57,
    h * 0.12,
    1,
    w * 0.57,
    h * 0.12,
    h * 0.48,
  );
  sun.addColorStop(0, "#fffcdc");
  sun.addColorStop(0.18, "#ffe5aa");
  sun.addColorStop(1, "#ffac5100");
  c.fillStyle = sun;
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
  const dirt = buffer(512, 512);
  dirt.drawImage(images.road, 0, 0, 512, 512);
  const dapple = buffer(512, 512);
  for (let i = 0; i < 14; i++) {
    const x = 256 + 220 * sin(i * 22.3),
      y = 256 + 215 * cos(i * 12.1);
    const shade = dapple.createRadialGradient(x, y, 1, x, y, 85);
    shade.addColorStop(0, "#0e100c98");
    shade.addColorStop(1, "#070a0b00");
    dapple.fillStyle = shade;
    dapple.fillRect(x - 86, y - 86, 172, 172);
  }
  dirt.drawImage(dapple.canvas, 0, 0);
  // Blend the tile boundary to the opposite edge.
  for (let n = 0; n < 50; n++) {
    dirt.globalAlpha = 1 - n / 50;
    dirt.drawImage(dirt.canvas, 0, 511 - n, 512, 1, 0, n, 512, 1);
    dirt.drawImage(dirt.canvas, 511 - n, 0, 1, 512, n, 0, 1, 512);
  }
  dirt.globalAlpha = 1;
  const tex = dirt.getImageData(0, 0, 512, 512).data;
  const floor = buffer(640, 300);
  const field = floor.createImageData(640, 300);
  const raw = field.data;
  const points = new Float32Array(512);
  for (let i = 0; i < 512; i++)
    points[i] = sin(i * 0.037) * 0.72 + sin(i * 0.093) * 0.19;
  let lastX = 1e4,
    lastZ = 1e4,
    lastAngle = 9,
    lastRange = 0,
    lastHeight = 0;
  const grass = buffer(120, 82);
  for (let i = 0; i < 65; i++) {
    const x = 60 + sin(i * 1.171) * 37,
      y = 66 + cos(i * 0.691) * 10;
    grass.beginPath();
    grass.moveTo(x, y);
    grass.quadraticCurveTo(
      x + sin(i * 0.37) * 10,
      y - 30,
      x + sin(i * 0.37) * 24,
      y - 28 - 22 * sin(i * 0.681),
    );
    grass.lineTo(x + 2, y);
    grass.fillStyle = ["#886235", "#736431", "#4b391d", "#45321c", "#926737"][
      i % 5
    ];
    grass.fill();
  }
  const shadow = buffer(96, 40),
    fade = shadow.createRadialGradient(48, 0, 2, 48, 0, 46);
  shadow.translate(0, 20);
  shadow.scale(1, 0.4);
  fade.addColorStop(0, "#130e0bd2");
  fade.addColorStop(1, "#1b0f0700");
  shadow.fillStyle = fade;
  shadow.fillRect(0, -50, 96, 100);
  function resize() {
    lastX = 1e4;
    const s = Math.min(1, 1040 / innerWidth, 680 / innerHeight);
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
    light.addColorStop(0, "#fff0b6f5");
    light.addColorStop(0.34, "#ffb24155");
    light.addColorStop(1, "#ffbd4e00");
    glow.fillStyle = light;
    glow.fillRect(0, 0, w, h * 0.75);
  }
  resize();
  window.addEventListener("resize", resize);
  const ui = new UI(g, canvas, params),
    target = document.getElementById("mark")!;
  const sparks: Spark[] = [];
  let angle = 0,
    kick = 0,
    stamp = 0;
  g.event = (event, b) => {
    sound(event, b);
    if (
      !["hit", "heavy", "parry", "counter", "break", "rain", "rout"].includes(
        event,
      )
    )
      return;
    kick = event === "hit" ? 0.4 : 1;
    if (event === "parry" || event === "hit") g.input.rumble(event === "parry");
    for (let j = 0; j < 13; j++) {
      const t = j * 2.39;
      sparks.push({
        x: b.x,
        z: b.z,
        y: 1.1,
        dx: cos(t) * 3,
        dz: sin(t) * 3,
        dy: 1 + 2 * cos(j * 4.3),
        t: 0.3 + j * 0.013,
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
  function ground(c: CanvasRenderingContext2D) {
    // Inverse-project the soil into a reusable texture once per camera move.
    // A single sample per pixel keeps the perspective continuous at the horizon.
    if (
      Math.abs(g.h.x - lastX) < 0.044 &&
      Math.abs(g.h.z - lastZ) < 0.044 &&
      Math.abs(diff(lastAngle, angle)) < 0.012 &&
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
      lastAngle = angle;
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
        const fog = clamp((D - 6) * 0.028, 0, 0.98),
          blend = clamp((j - 1) / 34, 0, 1);
        const sunlight = clamp((y / h - 0.52) * 0.98, 0, 0.55);
        for (let k = 0; k < 640; k++, X += delX, Z += delZ) {
          const idx =
            ((((Z * 89) | 0) & 511) * 512 + (((X * 89) | 0) & 511)) * 4;
          const grain = tex[idx + 2] * 0.008;
          const lane = Math.abs(X + points[((Z * 12) | 0) & 511] + grain);
          const bank = clamp((lane - 2.9) * 0.25, 0, 1);
          const rut = clamp(1 - Math.abs(lane - 1.12) * 3, 0, 1);
          const tone =
            (1 - sunlight) * (1 - fog) * (1.67 - 0.37 * bank - 0.28 * rut);
          raw[i++] = tex[idx] * tone * (1 - 0.27 * bank) + fog * 210;
          raw[i++] = tex[idx + 1] * tone * (1 + 0.19 * bank) + fog * 160;
          raw[i++] = tex[idx + 2] * tone * (1 - 0.14 * bank) + fog * 119;
          raw[i++] = 255 * blend;
        }
      }
      floor.putImageData(field, 0, 0);
    }
    c.drawImage(floor.canvas, 0, h * 0.202, w, h * 0.798);
    c.restore();
    const haze = c.createLinearGradient(0, h * 0.22, 0, h);
    haze.addColorStop(0, "#ffc27440");
    haze.addColorStop(0.55, "#d07d1a0b");
    haze.addColorStop(1, "#160e0c59");
    c.fillStyle = haze;
    c.fillRect(0, h * 0.22, w, h * 0.78);
    sprites.length = 0;
    for (let i = -10; i < 38; i++)
      for (let side of [-1, 1]) {
        const z = Math.floor(g.h.z / 1.75) * 1.75 + i * 1.75,
          n = side * z;
        const a = project(
          side * (10 + 2.8 * cos(n * 3.91)),
          z + sin(n * 3.52) * 1.2,
        );
        if (
          a.d > range - 1 &&
          a.d < 46 &&
          a.x > -a.px * 5 &&
          a.x < w + a.px * 5
        ) {
          a.tree = side > 0;
          sprites.push(a);
        }
        for (let j = 0; j < 3; j++) {
          const tu = project(
            side * (6.4 + 2.1 * sin(n + j * 7.3)),
            z + j * 0.49,
          );
          if (
            tu.d > range - 3 &&
            tu.d < 27 &&
            tu.x > -tu.px &&
            tu.x < w + tu.px
          ) {
            tu.tuft = 0.68 + 0.31 * cos(n * 5 + j);
            sprites.push(tu);
          }
        }
      }
    sprites.sort((a, b) => b.d - a.d);
    for (const a of sprites) {
      const { d, px, x, y } = a;
      const fog = clamp(1 - (d - 9) * 0.034, 0.095, 1);
      if (a.tuft) {
        c.globalAlpha = 0.8 * fog;
        c.drawImage(
          grass.canvas,
          x - px * 0.51,
          y - px * 0.48 * a.tuft,
          px * 0.91,
          px * 0.58 * a.tuft,
        );
      } else {
        const sz = px * (10.8 + (a.tree ? 2 : 0));
        c.globalAlpha = fog;
        c.drawImage(
          shadow.canvas,
          x - px * 1.4,
          y - px * 0.48,
          px * 3.4,
          px * 1.2,
        );
        const texture =
          sz < 385
            ? treeSmall[a.tree ? 0 : 1]
            : a.tree
              ? images.trees
              : images.crown;
        c.drawImage(texture, x - 0.44 * sz, y - sz * 0.977, 0.88 * sz, sz);
      }
    }
    c.globalAlpha = 1;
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
    eye = 3.93 + spread + g.input.pitch * 2 + pull * 4;
    f = h * 1.02;
    range = 6.05 + spread * 3 + pull * 7;
    horizon = h * 0.112;
    middle = w * 0.47 + (settings.shake ? sin(g.time * 74) * kick * 5 : 0);
    ground(back);
    c.drawImage(back.canvas, 0, 0);
    sprites.length = 0;
    for (const b of g.units) add(b);
    for (const b of g.allies) add(b);
    add(hero);
    sprites.sort((a, b) => b.d - a.d);
    for (const a of sprites) {
      if (!a.body || a.d > 18) continue;
      const { x, y, px } = a;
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
      c.globalAlpha = clamp(1 - (d - 10) * 0.025, 0.12, 1);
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
      if (b.state === "wind") {
        c.fillStyle = b.t < 0.18 ? "#fff7a4" : "#ee5923";
        c.save();
        c.translate(x, y - 2.28 * px);
        c.rotate(pi / 4);
        const u = clamp(px * 0.15, 5, 16);
        c.fillRect(-u / 2, -u / 2, u, u);
        c.restore();
      }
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
    c.globalAlpha = 1;
    c.drawImage(glow.canvas, 0, 0);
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
        c.fillStyle = "#ffe09b";
        c.fillRect(p.x, p.y, 1 + e.t * 6, 2 + e.t * 9);
      }
    }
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
      angle = 0;
      return;
    }
    clock += dt;
    while (clock >= 1 / 60) {
      g.step(1 / 60);
      clock -= 1 / 60;
    }
    if (!g.paused && !ui.mode) {
      target.hidden = true;
      draw(dt);
      ambience(g);
      framesDrawn++;
      elapsed += actual;
      if (elapsed > 0.5) {
        fps = framesDrawn / elapsed;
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

import { Threats } from "./threat";
import { fast } from "./fast";
import { Quality } from "./quality";
import { Lens } from "./lens";
import { ValleyCache } from "./cache";
import { start, sound, ambience, settings } from "./audio";
import * as T from "three";
import { Game } from "./game";
import { world } from "./world";
import { UI } from "./ui";
import { Batch, Army } from "./crowd";
import { Effects } from "./effects";
import { Field } from "./field";
import { cos, sin, min, max, clamp, diff } from "./config";
import { prepare } from "./meshes";
// Resolve the title relative to the page, including in the offline bundle.
// A relative URL inside a CSS variable otherwise uses Vite's assets directory.
const title = new URL("./ambush.webp", document.baseURI).href;
document
  .getElementById("front")!
  .style.setProperty("--dawn", 'url("' + title + '")');
const arrival = document.getElementById("arrival")!;
async function boot() {
  const params = new URLSearchParams(location.search),
    q = params.get("q"),
    mobile = matchMedia("(pointer:coarse)").matches;
  const low = q === "low" || (!q && mobile);
  const g = new Game(),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(54, 1, 0.09, 260);
  const canvas = document.createElement("canvas");
  const context =
    q === "fast"
      ? null
      : canvas.getContext("webgl2", {
          powerPreference: "high-performance",
          alpha: false,
          antialias: false,
        });
  const info = context?.getExtension("WEBGL_debug_renderer_info");
  const software =
    !!context &&
    !!info &&
    /swiftshader|llvmpipe|software rasterizer/i.test(
      context.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  const light = !context || (software && !q);
  function ready() {
    arrival.hidden = true;
    document.querySelector<HTMLElement>("#brand nav")!.hidden = false;
    document.querySelector<HTMLElement>("#brand .tools")!.hidden = false;
    const choice = document.querySelector<HTMLButtonElement>("#renderer")!;
    choice.hidden = !context && q !== "fast";
    choice.textContent = light ? "Switch to 3D" : "Switch to fast view";
    choice.onclick = () => {
      const next = new URL(location.href);
      if (light) next.searchParams.set("q", software ? "low" : "med");
      else next.searchParams.set("q", "fast");
      for (const flag of ["watch", "skip", "hold", "autoplay", "cine"])
        next.searchParams.delete(flag);
      location.assign(next);
    };
  }
  if (light || !context) {
    await fast(g, params, arrival.querySelector("progress")!);
    ready();
    return;
  }
  const r = new T.WebGLRenderer({
    canvas,
    context,
    antialias: false,
    powerPreference: "high-performance",
  });
  const gl = r.getContext();
  await prepare(low, (n) => (arrival.querySelector("progress")!.value = n));
  const lens =
    !low && gl.getExtension("EXT_color_buffer_float")
      ? new Lens(q === "high" ? 4 : 2)
      : null;
  r.shadowMap.enabled = !low;
  r.shadowMap.type = T.PCFShadowMap;
  document.body.append(r.domElement);
  ready();
  const threats = new Threats();
  const targetMark = document.getElementById("mark")!,
    projected = new T.Vector3(),
    point = new T.Vector3();
  const paint = world(scene, g, low, q === "high" && !!lens),
    cache = software && low ? new ValleyCache(scene) : null,
    units = new Army(scene, low ? 250 : 900, low),
    hero = new Batch(scene, 0, true, 1, low),
    fx = new Effects(scene),
    field = new Field(scene, g);
  const quality = new Quality(!!cache, low, q === "high", devicePixelRatio);
  units.ratio = quality.ratio;
  r.info.autoReset = false;
  g.count = low ? 45 : 140;
  g.bot = params.has("autoplay") || params.has("cine") || params.has("watch");
  const ui = new UI(g, r.domElement, params);
  g.event = (s, b) => {
    field.event(s, b);
    fx.fire(s, b, g.h);
    if (s === "parry" || s === "counter") impact = 1;
    if (s === "heavy" || s === "rout") impact = Math.max(impact, 0.35);
    sound(s, b);
    if (s === "hit" || s === "heavy" || s === "parry")
      g.input.rumble(s !== "hit");
  };
  window.addEventListener("pointerdown", start);
  g.start(
    params.has("hold") || params.has("watch") ? "hold" : "story",
    params.has("skip"),
  );
  if (!g.bot && !params.has("hold") && !params.has("skip")) {
    g.status = "menu";
    g.h.pose("idle", 0);
  }
  function resize() {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    const budget = cache
      ? 320000
      : low
        ? 1152000
        : q === "high"
          ? 3686400
          : 2073600;
    r.setPixelRatio(
      Math.min(quality.density, Math.sqrt(budget / (innerWidth * innerHeight))),
    );
    r.setSize(innerWidth, innerHeight);
  }
  resize();
  window.onresize = () => {
    idleFrames = 0;
    resize();
  };
  let idleFrames = 0,
    lastStatus = "",
    fps = 0,
    last = performance.now(),
    acc = 0,
    d = 3.24,
    focus = 0,
    impact = 0,
    angle = 0,
    lost = false;
  r.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    if (!g.paused) ui.pause();
  });
  r.domElement.addEventListener("webglcontextrestored", () => {
    lost = false;
    if (cache) cache.frames = 0;
    idleFrames = 0;
    resize();
  });
  const radius = new T.Mesh(
    new T.RingGeometry(2.17, 2.2, 48),
    new T.MeshBasicMaterial({ color: 0xffff66, side: 2 }),
  );
  radius.rotation.x = -Math.PI / 2;
  scene.add(radius);
  radius.visible = ui.debug;
  function render(now: number) {
    requestAnimationFrame(render);
    if (lost || document.hidden) {
      last = now;
      return;
    }
    const elapsed = max(0.001, (now - last) / 1000),
      dt = min(0.16, elapsed);
    last = now;
    g.input.poll(dt, g.status === "play" && !g.paused);
    acc += dt;
    while (acc >= 1 / 60) {
      g.step(1 / 60);
      acc -= 1 / 60;
    }
    const h = g.h,
      home = g.status === "menu",
      intro = g.stage === 0;
    if (home) {
      d = 3.24;
      focus = impact = 0;
      ui.draw(fps, r.info.render.calls, units.ratio);
      lastStatus = g.status;
      quality.reset();
      return;
    }
    angle +=
      diff(g.input.angle, angle) *
      min(1, dt * (g.bot ? 2.6 : g.focus ? 9 : 24));
    if (!g.paused) {
      impact = max(0, impact - dt * 2.4);
      focus += ((g.focus ? 1 : 0) - focus) * min(1, dt * 6);
    }
    // Open on the eyes, then widen continuously to the gameplay lens.
    const reveal = clamp((g.elapsed - 0.65) / 4.8, 0, 1);
    const portrait = intro ? 1 - reveal * reveal * (3 - 2 * reveal) : 0;
    const lensAngle =
      50 + min(5, g.near * 0.22) - focus * 5 - impact * 3 - portrait * 20;
    if (Math.abs(cam.fov - lensAngle) > 0.01) {
      cam.fov = lensAngle;
      cam.updateProjectionMatrix();
    }
    const a = ui.cine ? 0.53 * sin(g.time * 0.44) : angle;
    d +=
      (3.23 + min(2.9, max(0, g.near - 1) * 0.124) * (1 - focus * 0.73) - d) *
      min(1, dt * 3.6);
    // Separate the leading sword hand from the closest threat. Limit the
    // offset on narrower screens and let the camera centre in a dense crowd.
    const shoulder = min(
      1.51 - 0.16 * (d - 3.23) + 0.08 * focus,
      cam.aspect * 0.98,
    );
    const far = min(d, (11.5 - Math.abs(h.x)) / (Math.abs(sin(a)) + 0.001));
    const dist = clamp(far, 2.6, d);
    cam.position.set(
      h.x -
        sin(a) * (dist - impact * 0.23) +
        shoulder * cos(a) +
        (settings.shake ? fx.shake : 0),
      h.y + 1.76 + (d - 3.2) * 0.51 + g.input.pitch * d,
      -h.z + cos(a) * (dist - impact * 0.23) + shoulder * sin(a),
    );
    const aim = point.set(
      h.x + sin(a) * 3 + 0.28 * cos(a),
      h.y + 0.89,
      -h.z - cos(a) * 3 + 0.28 * sin(a),
    );
    if (intro) {
      const t = clamp(g.elapsed / 5.8, 0, 1);
      const blend = 1 - clamp((g.elapsed - 5.8) / 2.2, 0, 1);
      const bearing = -2.6 * (1 - t * t * (3 - 2 * t)) - 0.16;
      const dolly = 1.86 + t * 0.95 - 0.27 * portrait;
      const side = 0.38 + 0.32 * t - 0.16 * portrait;
      cam.position.lerp(
        new T.Vector3(
          sin(bearing) * dolly - side * cos(bearing),
          h.y + 1.69 - 0.29 * sin(t * Math.PI),
          cos(bearing) * dolly + side * sin(bearing),
        ),
        blend,
      );
      aim.lerp(
        new T.Vector3(
          -side * 0.48 * cos(bearing),
          h.y + 1.36 - 0.22 * t + 0.27 * portrait,
          0.48 * side * sin(bearing),
        ),
        blend,
      );
      h.a = 0;
    }
    if (g.status === "win" && g.boss) {
      cam.position.lerp(
        new T.Vector3(g.boss.x + 4.25, 1.94, -g.boss.z + 4.48),
        min(1, g.endTime * 0.65),
      );
      aim.set(g.boss.x, 1.38, -g.boss.z);
    }
    const eye = g.counter || g.focus;
    cam.lookAt(aim);
    targetMark.hidden = !eye;
    cam.updateMatrixWorld();
    for (const b of g.units)
      if (b.state === "wind") {
        projected.set(b.x, b.y + 2.15, -b.z).project(cam);
        if (projected.z > 0 && projected.z < 1)
          threats.place(b, 0.5 + 0.5 * projected.x, 0.5 - 0.5 * projected.y);
      }
    threats.finish();
    if (eye) {
      projected.set(eye.x, 1.46, -eye.z).project(cam);
      targetMark.hidden = projected.z > 1 || projected.z < 0;
      targetMark.style.left = 50 + 50 * projected.x + "%";
      targetMark.style.top = 50 - 50 * projected.y + "%";
      targetMark.classList.toggle("riposte", !!g.counter);
    }
    radius.position.set(h.x, 0.11, -h.z);
    paint(cam, g.elapsed);
    h.look = eye
      ? clamp(diff(Math.atan2(eye.x - h.x, eye.z - h.z), h.a), -0.58, 0.58)
      : intro
        ? -0.31 * cos(g.elapsed * 1.6)
        : 0;
    hero.add(h, 1.08, g.paused ? 0 : dt, g.time + (intro ? g.elapsed : 0));
    hero.flush();
    units.render(
      g.units,
      h,
      cam,
      dt,
      !g.paused,
      g.allies,
      g.stage,
      g.time + (intro ? g.elapsed : 0),
    );
    field.update(g.paused ? 0 : dt);
    fx.draw(g.paused ? 0 : dt, g.units, h);
    fx.ring.position.set(h.tx, 0.097, -h.tz);
    fx.ring.visible = h.volleyT > 0;
    ambience(g);
    if (!g.paused && !ui.mode && g.status === "play") {
      if (quality.sample(elapsed)) resize();
      units.ratio = quality.ratio;
      fps = quality.fps;
    } else quality.reset();
    ui.draw(fps || 1 / elapsed, r.info.render.calls, units.ratio);
    if (ui.debug) {
      document
        .getElementById("debug")!
        .append(
          "\n" +
            units.visible +
            " in view • " +
            Math.round(r.info.render.triangles / 1000) +
            "k tris • " +
            r.domElement.width +
            "×" +
            r.domElement.height,
        );
    }
    const staticView = g.paused || !!ui.mode;
    if (intro && cache && cache.frames < 4) cache.eye.x = 1000;
    if (!staticView || g.status !== lastStatus) idleFrames = 0;
    lastStatus = g.status;
    if (!staticView || idleFrames++ < 2) {
      r.info.reset();
      if (cache) cache.render(r, scene, cam);
      else if (lens) lens.render(r, scene, cam, focus);
      else r.render(scene, cam);
    }
  }
  requestAnimationFrame(render);
}
boot().catch((e: Error) => {
  console.error(e);
  arrival.hidden = false;
  arrival.textContent = e.message.startsWith("WebGL")
    ? e.message
    : "Some game files did not load.";
  const again = document.createElement("button");
  again.textContent = "Try again";
  again.onclick = () => location.reload();
  arrival.appendChild(again);
});

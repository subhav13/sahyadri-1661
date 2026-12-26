import type { Game } from "./game";
import { pass } from "./missions";
import { volume, settings, start } from "./audio";
import { atan2, diff, hypot, pi } from "./config";
import "./style.css";
const el = (id: string) => document.getElementById(id)!;
const rows = (pairs: (string | number)[][]) =>
  pairs
    .map(([k, v]) => "<dl><dt>" + k + "</dt><dd>" + v + "</dd></dl>")
    .join("");
const action = (id: string, title: string, primary = false) =>
  '<button id="' +
  id +
  '" class="' +
  (primary ? "choice gold" : "") +
  '">' +
  title +
  "</button>";
const text = (id: string, s: string) => {
  if (el(id).textContent !== s) el(id).textContent = s;
};
export class UI {
  mode = "";
  last = "";
  cine = false;
  debug = false;
  touch = matchMedia("(pointer:coarse)").matches;
  constructor(
    public g: Game,
    canvas: HTMLElement,
    params: URLSearchParams,
  ) {
    this.cine = params.has("cine");
    this.debug = params.has("debug");
    const choose = (id: string, fn: () => void) =>
      (el(id).onclick = () => {
        start();
        fn();
        g.input.clear();
      });
    const begin = (mode: string, watch = false) => {
      g.bot = watch;
      g.start(mode);
      this.menu("");
    };
    choose("campaign", () => begin("story"));
    choose("hold", () => begin("hold"));
    choose("watch", () => begin("hold", true));
    choose("takeover", () => g.takeControl());
    choose("pause", () => this.pause());
    choose("history", () => this.menu("Umberkhind, 1661"));
    choose("options", () => this.menu("Settings"));
    choose("how", () => this.menu("Controls"));
    choose("mute", () => {
      settings.mute = !settings.mute;
      this.settings();
    });
    this.settings();
    const choices = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        "#front nav button,.tools button",
      ),
    );
    const pick = (b: HTMLButtonElement) => {
      choices.forEach((c) => c.classList.toggle("picked", b === c));
    };
    choices.forEach((b) => {
      b.onmouseenter = b.onfocus = () => pick(b);
    });
    pick(choices[0]);
    window.addEventListener("keydown", (e) => {
      if (
        g.status !== "menu" ||
        this.mode ||
        !["ArrowUp", "ArrowDown"].includes(e.code)
      )
        return;
      const cursor = choices.findIndex((b) => b.classList.contains("picked"));
      choices[
        (cursor + (e.code === "ArrowUp" ? -1 : 1) + choices.length) %
          choices.length
      ].focus();
      e.preventDefault();
    });
    g.input.bind(
      canvas,
      () => this.pause(),
      () => this.accept(),
    );
    document
      .querySelectorAll<HTMLElement>("[data-move]")
      .forEach((b) => g.input.touch(b, b.dataset.move!));
    document.onvisibilitychange = () => {
      if (document.hidden && g.status === "play" && !g.paused) this.pause();
    };
    window.addEventListener("blur", () => {
      g.input.clear();
      if (g.status === "play" && !g.bot && !g.paused) this.pause();
    });
  }
  settings() {
    volume();
    document.documentElement.style.fontSize = settings.large ? "19px" : "16px";
    el("mute").innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 9h4l6-5v16l-6-5H2Z"/><path d="' +
      (settings.mute ? "M16 9l6 6m0-6-6 6" : "M16 8q4 4 0 8M19 5q7 7 0 14") +
      '"/></svg>';
  }
  pause() {
    let g = this.g;
    if (
      this.mode === "Umberkhind, 1661" ||
      this.mode === "Settings" ||
      this.mode === "Controls"
    ) {
      this.menu(g.status === "play" ? "Paused" : "");
      return;
    }
    if (g.status === "play") this.menu(this.mode ? "" : "Paused");
  }
  accept() {
    if (this.mode) {
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && el("panel").contains(active))
        active.click();
      else el("panel").querySelector("button")?.click();
      return;
    }
    if (this.g.bot && this.g.status === "play") {
      this.g.takeControl();
      return;
    }
    if (this.g.status === "menu")
      (
        document.querySelector<HTMLButtonElement>("#front .picked") ||
        el("campaign")
      ).click();
    else if (this.g.stage === 0) this.g.input.queue("strike");
    else if (this.g.mode === "hold" || this.g.status !== "play") this.g.retry();
  }
  menu(which: string) {
    this.mode = which;
    const g = this.g;
    g.input.clear();
    g.paused = !!which && g.status === "play";
    el("modal").hidden = !which;
    if (!which) return;
    const panel = el("panel");
    let s = "";
    if (which === "Umberkhind, 1661") {
      s =
        "<p>In February 1661, a Mughal column under Kartalab Khan entered the forest pass at Umberkhind. Shivaji Maharaj had placed his smaller force on the slopes above.</p><p>At the sound of a horn, hidden archers opened fire. With the pass closed, the column surrendered and was allowed to leave.</p><p>You play a fictional Maratha officer. The standards and the duel are dramatised.</p>" +
        action("back", "Back", true);
    } else if (which === "Settings") {
      for (let [key, name] of Object.entries({
        volume: "Master volume",
        music: "Drums",
        mute: "Mute",
        shake: "Camera shake",
        large: "Larger text",
        toggle: "Toggle block",
      })) {
        const val = settings[key as keyof typeof settings];
        s +=
          "<label>" +
          name +
          '<input id="' +
          key +
          'Opt" ' +
          (typeof val === "number"
            ? 'type="range" min="0" max="1" step=".01" value="' + val + '"'
            : 'type="checkbox" ' + (val ? "checked" : "")) +
          "></label>";
      }
      s += action("back", "Done", true);
    } else if (which === "Controls") {
      s =
        rows([
          ["Move / Look", "WASD / Mouse"],
          ["Focus on opponent", "T / Middle click"],
          ["Strike / Block", "J / K or left / right click"],
          ["Sweep / Shove", "F / Q"],
          ["Dodge / Volley", "Space / E"],
          ["Patta Storm", "R at full resolve"],
          ["Pause / Restart score run", "Esc / Enter"],
        ]) +
        "<p>Shove shields open. Block just before impact to parry, then strike the marked foe for triple damage. Bring down a standard to scatter its guard.</p>" +
        action("back", "Back", true);
    } else if (which === "Paused")
      s =
        action("back", "Resume", true) +
        action("retry", "Retry stage") +
        action("controls", "Controls") +
        action("config", "Settings") +
        action("home", "Main menu");
    else {
      let rank = pass.threshold.filter((t) => g.score >= t).length - 1;
      s =
        "<p>" +
        pass.ranks[rank] +
        " · " +
        g.score.toLocaleString() +
        " points</p>" +
        rows([
          ["Time", Math.round(g.time) + " s"],
          ["Longest chain", g.longest],
          ["Parries", g.parries],
          ["Hits taken", g.taken],
          ["Marathas standing", g.standing],
          ...(g.mode === "hold"
            ? [
                g.assisted
                  ? ["Exhibition", "Unranked"]
                  : ["Device best", g.best],
              ]
            : []),
        ]) +
        "<p>" +
        (rank < 4
          ? (pass.threshold[rank + 1] - g.score).toLocaleString() +
            " more points for " +
            pass.ranks[rank + 1]
          : "Highest rank") +
        "</p>" +
        action(
          "retry",
          g.status === "win" ? "Play again" : "Retry stage",
          true,
        ) +
        action("home", "Main menu");
    }
    panel.innerHTML = "<h2>" + which + "</h2>" + s;
    panel.querySelectorAll("input").forEach(
      (b) =>
        (b.oninput = () => {
          Object.assign(settings, {
            [b.id.slice(0, -3)]: b.type === "range" ? +b.value : b.checked,
          });
          this.settings();
        }),
    );
    panel.onclick = (e) => {
      switch ((e.target as HTMLElement).id) {
        case "back":
          this.pause();
          break;
        case "retry":
          g.retry();
          this.menu("");
          break;
        case "controls":
          this.menu("Controls");
          break;
        case "config":
          this.menu("Settings");
          break;
        case "home":
          g.bot = false;
          g.start();
          g.status = "menu";
          g.h.pose("idle", 0);
          this.menu("");
          break;
      }
    };
  }
  draw(fps: number, calls: number, ratio: number) {
    const g = this.g,
      h = g.h,
      i = g.input,
      home = g.status === "menu",
      play = g.status === "play";
    i.lock = play && !g.paused && g.stage > 0;
    el("front").hidden = !home;
    el("takeover").hidden = !play || !g.bot;
    el("touch").hidden = g.bot;
    i.lock = i.lock && !g.bot;
    el("mute").hidden = !home;
    el("hud").hidden = !play || this.cine || !!this.mode;
    document.body.classList.toggle("play", play && !g.paused);
    if (this.debug)
      text(
        "debug",
        fps <= 0
          ? "Ready"
          : fps.toFixed(1) +
              " FPS • " +
              (1000 / fps).toFixed(1) +
              " ms • " +
              calls +
              " draws\n" +
              g.units.length +
              " units • " +
              Math.round(ratio * 100) +
              "% LOD",
      );
    if (home) return;
    if (!play) {
      if (!this.mode && g.endTime > (g.status === "win" ? 3 : 1.15))
        this.menu(
          g.status === "loss"
            ? "Regroup and strike again"
            : g.mode === "hold"
              ? "Pass held"
              : "The column surrenders",
        );
      return;
    }
    el("hud").classList.toggle("intro", !g.stage);
    el("health").style.width = h.hp + "%";
    el("power").style.width = h.power + "%";
    el("flash").style.opacity = String(Math.max(0, h.flash * 2.2));
    text(
      "charges",
      "➶ ".repeat(h.charge) + (h.power === 100 ? " · STORM" : ""),
    );
    let b = g.target;
    let dir = b ? diff(atan2(b.x - h.x, b.z - h.z), i.angle) : 0;
    text(
      "objective",
      g.objective + (Math.abs(dir) > 0.5 ? (dir < 0 ? "  ◀" : "  ▶") : ""),
    );
    text(
      "banner",
      g.banner > 0 && (g.stage > 1 || (g.mode === "hold" && g.elapsed > 3))
        ? g.message
        : "",
    );
    el("boss").hidden = !b || b.dist > 16;
    el("boss").style.background = b
      ? "linear-gradient(to right,#efbd69 " +
        (100 * b.hp) / (b.kind === 3 ? 160 : 500) +
        "%,#291612 0)"
      : "";
    if (h.chain + "" !== this.last) {
      this.last = h.chain + "";
      el("chain").innerHTML =
        h.chain >= 2 ? h.chain + "<small>chain</small>" : "";
    }
    const key = (k: string, title: string) =>
      this.touch ? title : k + " · " + title;
    let tip = !g.stage
      ? "Skip"
      : g.units.some(
            (o) => o.hp > 0 && o.kind === 1 && o.broken <= 0 && o.dist < 3,
          ) && !i.used.has("shove")
        ? key("Q", "Shove shield")
        : h.power === 100
          ? key("R", "Patta Storm")
          : !i.used.has("strike") && g.elapsed < 14
            ? key("Click", "Strike")
            : g.near > 3 && !i.used.has("sweep")
              ? key("F", "Sweep")
              : g.elapsed > 10 && g.elapsed < 18 && !i.used.has("volley")
                ? key("E", "Call volley")
                : "";
    if (g.focus) tip = key("T", "Release focus");
    if (g.counter) tip = key("Strike", "Riposte");
    if (!g.stage) tip = this.touch ? "Tap to skip" : "Click to skip";
    text("tip", g.bot ? "" : tip);
    let danger = g.units.find(
      (o) =>
        o.state === "wind" &&
        Math.abs(diff(atan2(o.x - h.x, o.z - h.z), i.angle)) > pi * 0.38,
    );
    if (!g.bot && danger && !g.counter)
      text(
        "tip",
        diff(atan2(danger.x - h.x, danger.z - h.z), i.angle) < 0
          ? "◀ Incoming"
          : "Incoming ▶",
      );
    document.querySelector<HTMLElement>("[data-move=storm]")!.hidden =
      h.power < 100;
  }
}

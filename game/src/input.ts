import { C, clamp } from "./config";
import { settings, start } from "./audio";
export const mapping: Record<string, string> = {
  Space: "dodge",
  KeyQ: "shove",
  KeyF: "sweep",
  KeyR: "storm",
  KeyE: "volley",
  KeyJ: "strike",
};
export class Input {
  keys = new Set<string>();
  x = 0;
  z = 0;
  angle = 0;
  pitch = 0;
  block = false;
  focusRequested = false;
  press = "";
  ttl = 0;
  held = false;
  tx = 0;
  tz = 0;
  last = "";
  used = new Set<string>();
  pad?: Gamepad;
  buttons: boolean[] = [];
  pause = () => {};
  accept = () => {};
  lock = false;
  queue(s: string) {
    this.press = s;
    this.ttl = C.buffer;
    this.last = s;
    this.used.add(s);
  }
  clear() {
    this.keys.clear();
    this.focusRequested = false;
    this.tx = this.tz = 0;
    this.press = "";
    this.held = this.block = false;
  }
  guard(down: boolean) {
    if (down) this.used.add("block");
    if (settings.toggle) {
      if (down) this.block = !this.block;
    } else this.block = down;
  }
  gamepadAllowed = true;
  poll(dt: number, playing: boolean) {
    if (!this.gamepadAllowed) return;
    let p: Gamepad | null | undefined;
    try {
      p = navigator.getGamepads?.()[0];
    } catch {
      this.gamepadAllowed = false;
      return;
    }
    if (!p) {
      if (this.pad) {
        this.clear();
        this.pad = undefined;
      }
      return;
    }
    this.pad = p;
    let axis = (n: number) => (Math.abs(p.axes[n] || 0) > 0.18 ? p.axes[n] : 0);
    if (playing) {
      this.tx = axis(0);
      this.tz = -axis(1);
      this.angle += axis(2) * dt * 3;
      this.pitch = clamp(this.pitch + axis(3) * dt * 1.4, -0.12, 0.45);
    }
    const names = [
      "dodge",
      "shove",
      "strike",
      "sweep",
      "block",
      "volley",
      "block",
      "storm",
      "focus",
      "pause",
    ];
    names.forEach((s, j) => {
      const v = !!p.buttons[j]?.pressed;
      if (v === !!this.buttons[j]) return;
      this.buttons[j] = v;
      if (s === "focus" && v && playing) this.focusRequested = true;
      else if (s === "pause" && v) this.pause();
      else if (!playing && j === 0 && v) this.accept();
      else if (playing) {
        if (s === "block") this.guard(v);
        else if (v && s) this.queue(s);
        if (j === 2) this.held = v;
      }
    });
  }
  rumble(big: boolean) {
    try {
      this.pad?.vibrationActuator
        ?.playEffect("dual-rumble", {
          duration: big ? 128 : 58,
          weakMagnitude: 0.55,
          strongMagnitude: big ? 0.87 : 0.31,
        })
        ?.catch(() => {});
    } catch {}
  }
  read(dt: number) {
    const k = this.keys;
    this.angle += dt * 2.65 * (+k.has("ArrowRight") - +k.has("ArrowLeft"));
    this.x = this.tx + (+k.has("KeyD") - +k.has("KeyA"));
    this.z = this.tz + (+k.has("KeyW") - +k.has("KeyS"));
    if ((this.ttl -= dt) < 0) this.press = "";
    if (this.held && !this.press) this.queue("strike");
  }
  bind(el: HTMLElement, pause: () => void, accept: () => void) {
    this.pause = pause;
    this.accept = accept;
    window.onkeydown = (e) => {
      if (e.repeat) return;
      start();
      if (e.code === "KeyT" && this.lock) {
        this.focusRequested = true;
        return;
      }
      if (e.code === "Escape") {
        pause();
        return;
      }
      if (e.code === "Enter") {
        e.preventDefault();
        accept();
        return;
      }
      if (e.target instanceof HTMLInputElement) return;
      this.keys.add(e.code);
      if (mapping[e.code]) {
        this.queue(mapping[e.code]);
        e.preventDefault();
      }
      if (e.code === "KeyK") this.guard(true);
    };
    window.onkeyup = (e) => {
      this.keys.delete(e.code);
      if (e.code === "KeyK") this.guard(false);
    };
    el.oncontextmenu = (e) => e.preventDefault();
    el.onpointerdown = (e) => {
      if (e.pointerType === "touch") {
        if (!this.lock) this.queue("strike");
        return;
      }
      if (e.button === 1 && this.lock) this.focusRequested = true;
      if (e.button === 0) {
        this.held = true;
        this.queue("strike");
      }
      if (e.button === 2) this.guard(true);
    };
    window.addEventListener("pointerup", (e) => {
      if (e.pointerType === "touch") return;
      if (e.button === 0) this.held = false;
      if (e.button === 2) this.guard(false);
    });
    let px = 0,
      py = 0;
    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") {
        el.setPointerCapture(e.pointerId);
        px = e.clientX;
        py = e.clientY;
      }
    });
    el.onpointermove = (e) => {
      if (!this.lock) return;
      const touch = e.pointerType === "touch";
      let dx = touch ? e.clientX - px : e.movementX,
        dy = touch ? e.clientY - py : e.movementY;
      px = e.clientX;
      py = e.clientY;
      if (Math.abs(dx) < 170) {
        this.angle += dx * (touch ? 0.009 : 0.004);
        this.pitch = clamp(this.pitch + dy * 0.003, -0.13, 0.44);
      }
    };
  }
  touch(el: HTMLElement, action: string) {
    const move = (e: PointerEvent) => {
      if (action !== "stick" || !el.hasPointerCapture(e.pointerId)) return;
      const r = el.getBoundingClientRect();
      this.tx = clamp(
        ((e.clientX - r.left - r.width / 2) * 2) / r.width,
        -1,
        1,
      );
      this.tz = clamp(
        ((r.top + r.height / 2 - e.clientY) * 2) / r.height,
        -1,
        1,
      );
      el.style.setProperty("--x", this.tx * 32 + "%");
      el.style.setProperty("--y", -this.tz * 32 + "%");
    };
    el.onpointerdown = (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      if (action === "stick") move(e);
      else if (action === "block") this.guard(true);
      else {
        this.queue(action);
        if (action === "strike") this.held = true;
      }
    };
    el.onpointermove = move;
    el.onlostpointercapture = () => {
      if (action === "stick") {
        this.tx = this.tz = 0;
        el.style.cssText = "";
      }
      if (action === "strike") this.held = false;
      if (action === "block") this.guard(false);
    };
  }
}

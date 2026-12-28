// Screen-space cues stay legible at the lowest internal render resolution.
// The hollow diamond closes as the strike approaches the parry window.
import { C, clamp, type Body } from "./config";

export class Threats {
  private pool = Array.from({ length: 6 }, () => {
    const tag = document.createElement("span");
    tag.className = "threat";
    tag.hidden = true;
    tag.setAttribute("aria-hidden", "true");
    document.getElementById("hud")!.appendChild(tag);
    return tag;
  });
  private used = 0;
  place(b: Body, x: number, y: number) {
    if (
      this.used >= this.pool.length ||
      x < 0 ||
      x > 1 ||
      y < 0 ||
      y > 1 ||
      b.hp <= 0
    )
      return;
    const tag = this.pool[this.used++];
    tag.hidden = false;
    tag.style.left = x * 100 + "%";
    tag.style.top = y * 100 + "%";
    tag.classList.toggle("imminent", b.t <= C.parry);
    tag.classList.toggle("gun", b.kind === 2);
    tag.style.setProperty(
      "--approach",
      String(1 + clamp(b.t - C.parry, 0, 0.65)),
    );
  }
  finish() {
    for (let j = this.used; j < this.pool.length; j++)
      this.pool[j].hidden = true;
    this.used = 0;
  }
}

// Adjust only the renderer. Combat always gets the same 60 Hz steps.
export class Quality {
  private time = 0;
  private frames = 0;
  private fast = 0;
  private slow = 0;
  readonly maximum: number;
  readonly minimum: number;
  ratio: number;
  density: number;
  fps = 0;

  constructor(software: boolean, low: boolean, high: boolean, dpr: number) {
    this.maximum = software ? 0.68 : low ? 1 : high ? Math.min(1.5, dpr) : 1;
    this.minimum = software ? 0.44 : low ? 0.64 : 0.68;
    this.density = software ? 0.56 : low ? 0.9 : this.maximum;
    this.ratio = software ? 0.3 : 1;
  }
  reset() {
    this.time = this.frames = this.fast = this.slow = 0;
    this.fps = 0;
  }
  sample(dt: number) {
    this.frames++;
    this.time += dt;
    if (this.frames < 6 || this.time < 0.45) return false;
    this.fps = this.frames / this.time;
    this.frames = this.time = 0;
    const before = this.density;
    this.slow = this.fps < 29 ? this.slow + 1 : 0;
    this.fast = this.fps > 47 ? this.fast + 1 : 0;
    if (this.slow >= 2 || this.fps < 18) {
      this.slow = 0;
      this.ratio = Math.max(0.18, this.ratio * 0.72);
      this.density = Math.max(this.minimum, before - 0.1);
    } else if (this.fast >= 4) {
      this.fast = 0;
      this.density = Math.min(this.maximum, before + 0.05);
      this.ratio = Math.min(1, this.ratio + 0.08);
    }
    return Math.abs(this.density - before) > 1e-4;
  }
}

/**
 * Hit-stop and slow motion. The clock keeps its pace; the game controller asks how much of it counts:
 *
 *   clock.onStep((dt) => { for (let n = warp.steps(dt); n > 0; n--) sim.step(dt); });   // whole steps: same run every time
 *   clock.onFrame((dt) => { views.update(dt * warp.speed); hud.update(dt); });
 */
export class TimeWarp {
  /** How fast time runs now: 0 = frozen, 1 = normal. */
  speed = 1;
  private stop = 0;
  private slowTo = 1;
  private slowFor = 0;
  private back = 0;
  private backLeft = 0;
  private part = 0;

  /** Freeze for a moment. 0.05 s for a hit, 0.09 s for a burst. A longer one wins over a shorter one. */
  hitStop(seconds: number): void {
    this.stop = Math.max(this.stop, seconds);
    this.speed = 0;
  }

  /** Run at `speed` for `seconds`, then come back to normal within `ease` seconds. */
  slow(speed: number, seconds: number, ease = 0.25): void {
    this.slowTo = Math.min(1, Math.max(0, speed));
    this.slowFor = seconds;
    this.back = this.backLeft = Math.max(1e-6, ease);
    if (this.stop <= 0) this.speed = this.slowTo;
  }

  /** Call once per step or per frame with the clock's own dt. Returns `speed`. */
  update(dt: number): number {
    let left = dt;
    if (this.stop > 0) {
      const used = Math.min(this.stop, left);
      this.stop = this.stop - used < 1e-9 ? 0 : this.stop - used;
      left -= used;
      if (this.stop > 0) return (this.speed = 0);
    }
    if (this.slowFor > 0) {
      const used = Math.min(this.slowFor, left);
      this.slowFor = this.slowFor - used < 1e-9 ? 0 : this.slowFor - used;
      left -= used;
      if (this.slowFor > 0) return (this.speed = this.slowTo);
    }
    if (this.backLeft > 0) {
      this.backLeft = Math.max(0, this.backLeft - left);
      const t = 1 - this.backLeft / this.back;
      return (this.speed = this.slowTo + (1 - this.slowTo) * t * t * (3 - 2 * t));
    }
    return (this.speed = 1);
  }

  /** `update` for fixed steps: how many simulation steps this step of the clock is worth, 0 or 1. */
  steps(dt: number): number {
    this.part += this.update(dt);
    if (this.part < 1 - 1e-9) return 0;
    this.part = Math.max(0, this.part - 1);
    return 1;
  }

  reset(): void {
    this.speed = 1;
    this.stop = this.slowFor = this.backLeft = this.part = 0;
  }
}

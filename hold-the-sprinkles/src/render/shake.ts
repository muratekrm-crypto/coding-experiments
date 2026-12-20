// Every shake of the view passes through here, and only here is it scaled by
// the Screen shake setting (0 to 100%; docs/SPEC.md, "Stomach"). At 0 nothing
// shakes the view. The renderer holds one (`GameRenderer.shake`) and applies it
// where it places the camera.
//
// What shakes the view today:
// - the cold open's stamp: a jolt of the camera as it lands (app/coldopen.ts
//   makes its shape at 100%; `scale` turns it into what reaches the view);
// - the Glazier's working rumble: the seat, the wheel and the deck under the
//   view ride a few millimetres up and down (render/vehicles.ts, `factor`).
// Job M6-21's shake tiers (the feedback table) come in through `kick`, which
// moves the camera itself along its up and right.
//
// Not shakes of the view: the tool in the hand trembling or humming (the fork
// warming, the vac pulling, a loaded scraper), which belongs to the tool and
// tells the player something; reduced motion stills those (render/hand.ts).

interface Kick {
  /** Metres at 100%. */
  amp: number;
  secs: number;
  hz: number;
  t: number;
  /** Which way it starts, radians in the view's plane. */
  dir: number;
}

/** Kicks at once at most; a new one beyond replaces the oldest. */
const MAX_KICKS = 8;

export class ViewShake {
  /** The setting as a factor, 0..1. */
  private gain = 1;
  private readonly kicks: Kick[] = [];
  private turn = 0;

  /** The Screen shake setting, 0 to 100 (percent). */
  setPercent(percent: number): void {
    this.gain = Math.min(1, Math.max(0, percent / 100));
    if (this.gain === 0) this.kicks.length = 0;
  }

  /** The setting as a factor, 0..1: for a shake made elsewhere that is not a distance (the Glazier's rumble). */
  get factor(): number {
    return this.gain;
  }

  /** A shake made elsewhere, at its size for 100%: what reaches the view. */
  scale(amount: number): number {
    return amount * this.gain;
  }

  /** Shake the view: `amp` metres at 100%, dying away over `secs`, `hz` times a second. Nothing at 0%. */
  kick(amp: number, secs: number, hz: number): void {
    if (this.gain <= 0 || amp <= 0 || secs <= 0) return;
    if (this.kicks.length >= MAX_KICKS) this.kicks.shift();
    // each kick starts a different way round, so that two do not simply add along one line
    this.turn = (this.turn + 2.399963) % (2 * Math.PI);
    this.kicks.push({ amp, secs, hz, t: 0, dir: this.turn });
  }

  /** Kicks still shaking the view. */
  get active(): number {
    return this.kicks.length;
  }

  /** Move on by dt seconds; `out` gets the camera's offset now along its own up and right, metres (scaled). */
  update(dt: number, out: { up: number; right: number }): void {
    out.up = 0;
    out.right = 0;
    for (let i = this.kicks.length - 1; i >= 0; i--) {
      const k = this.kicks[i];
      k.t += dt;
      if (k.t >= k.secs) {
        this.kicks.splice(i, 1);
        continue;
      }
      const left = 1 - k.t / k.secs;
      const a = k.amp * left * left * Math.cos(k.t * k.hz * 2 * Math.PI);
      out.up += a * Math.cos(k.dir);
      out.right += a * Math.sin(k.dir);
    }
    out.up *= this.gain;
    out.right *= this.gain;
  }
}

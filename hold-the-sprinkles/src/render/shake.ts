// Every shake of the view passes through here, and only here is it scaled by
// the Screen shake setting (0 to 100%; docs/SPEC.md, "Stomach"). At 0 nothing
// shakes the view. The renderer holds one (`GameRenderer.shake`) and applies it
// where it places the camera.
//
// What shakes the view:
// - the feedback table's rows that matter most (src/content/feedback.ts, each
//   row's `shake`): "Screen shake is small (2, 4, 8 px tiers) and is scaled by a
//   setting that goes to zero". A tier is pixels on screen: the camera turns (it
//   does not move), so that everything in view, near or far, moves by the same
//   number of pixels, and the pixels are those of a view 800 lines tall (the
//   size the game is laid out for: 1280 x 800), the same share of any other
//   (`shakeAngle`). The picture moves by the tier at the kick's first frame and
//   swings back and forth inside it, dying away (job M6-21);
// - the cold open's stamp: a jolt of the camera as it lands (app/coldopen.ts
//   makes its shape at 100%; `scale` turns it into what reaches the view);
// - the Glazier's working rumble: the seat, the wheel and the deck under the
//   view ride a few millimetres up and down (render/vehicles.ts, `factor`).
//
// Not shakes of the view: the tool in the hand trembling or humming (the fork
// warming, the vac pulling, a loaded scraper), which belongs to the tool and
// tells the player something; reduced motion stills those (render/hand.ts).
// Reduced motion does not take the tiers away: the shake has its own setting,
// and the brief's list for reduced motion does not name it. Reduce flashing
// takes their rattle: a picture of sprinkles swinging back and forth seven
// times a second flickers (each piece's edge crosses the pixels by it, there and
// back, the flash meter's swings: tools/flash.ts), so with it a tier is one
// jolt, as large as without: out at once, then home without swinging past
// (SHAKE_CALM_HZ).

import { SHAKE_LINES, type ShakeTier } from '../content/feedback.ts';
import { saw } from '../platform/sights.ts';

interface Kick {
  /** Pixels (on a view SHAKE_LINES tall) at 100%. */
  px: number;
  secs: number;
  hz: number;
  t: number;
  /** Which way it starts, radians in the view's plane. */
  dir: number;
}

/** Kicks at once at most; a new one beyond replaces the oldest (which has nearly died away by then). */
const MAX_KICKS = 8;

/** How long a tier's shake lasts, seconds, and how many times a second it swings. */
export const SHAKE_SECS = 0.4;
export const SHAKE_HZ = 7;
/** With reduce flashing: a quarter of a swing over SHAKE_SECS, so the picture goes out once and glides home without passing it. */
export const SHAKE_CALM_HZ = 1 / (4 * SHAKE_SECS);

/**
 * The angle, radians, by which a camera with this vertical field of view (degrees) turns to move the picture
 * at the middle of the view by `px` pixels of a view SHAKE_LINES tall.
 */
export function shakeAngle(px: number, fovDeg: number): number {
  return Math.atan(((2 * px) / SHAKE_LINES) * Math.tan((fovDeg * Math.PI) / 360));
}

export class ViewShake {
  /** The setting as a factor, 0..1. */
  private gain = 1;
  private readonly kicks: Kick[] = [];
  private turn = 0;
  /** For tests: tier kicks so far. */
  kicked = 0;
  /** Reduce flashing: a tier is one jolt, without the rattle. */
  calm = false;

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

  /** A row of the feedback table shakes the view at its tier (nothing for 0, nothing at a setting of 0). */
  tier(px: ShakeTier): void {
    if (px <= 0) return;
    this.kicked++;
    saw('shake');
    this.kick(px, SHAKE_SECS, this.calm ? SHAKE_CALM_HZ : SHAKE_HZ);
  }

  /** Shake the view: `px` pixels at 100% (on a view SHAKE_LINES tall), dying away over `secs`, `hz` times a second. Nothing at 0%. */
  kick(px: number, secs: number, hz: number): void {
    if (this.gain <= 0 || px <= 0 || secs <= 0) return;
    if (this.kicks.length >= MAX_KICKS) this.kicks.shift();
    // each kick starts a different way round, so that two do not simply add along one line
    this.turn = (this.turn + 2.399963) % (2 * Math.PI);
    this.kicks.push({ px, secs, hz, t: 0, dir: this.turn });
  }

  /** Another game on screen: what shook the last one is over. */
  clear(): void {
    this.kicks.length = 0;
  }

  /** Kicks still shaking the view. */
  get active(): number {
    return this.kicks.length;
  }

  /**
   * The picture's offset for this frame, then move on by dt seconds: `out` gets it along the view's up and
   * right, pixels of a view SHAKE_LINES tall (scaled by the setting). A kick's first frame is at its full size.
   */
  update(dt: number, out: { up: number; right: number }): void {
    out.up = 0;
    out.right = 0;
    let top = 0;
    for (let i = this.kicks.length - 1; i >= 0; i--) {
      const k = this.kicks[i];
      if (k.t >= k.secs) {
        this.kicks.splice(i, 1);
        continue;
      }
      const left = 1 - k.t / k.secs;
      const a = k.px * left * left * Math.cos(k.t * k.hz * 2 * Math.PI);
      out.up += a * Math.cos(k.dir);
      out.right += a * Math.sin(k.dir);
      top = Math.max(top, k.px);
      k.t += dt;
    }
    // kicks at once never add up past the largest of them: a tier is the most the picture moves
    const r = Math.hypot(out.up, out.right);
    const k = r > top ? (top / r) * this.gain : this.gain;
    out.up *= k;
    out.right *= k;
  }
}

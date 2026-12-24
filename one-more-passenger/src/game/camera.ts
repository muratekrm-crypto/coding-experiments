import { approach, Spring } from '../engine/spring.ts';
import { FLOOR_HEIGHT } from '../render/bus.ts';
import { LANE } from '../render/scene.ts';

/** Where the joint between belly and cab stands in the street when the bus is at its stop, and the scale of the squeeze engine's room there. */
export const JOINT = 1330;
export const SCALE = 1.2;
/** The street stays at this height of the picture, whatever the zoom. */
const FOOT = LANE;
/** Cab and nose in front of the joint, in units of the room. */
const CAB = 471;
/** Luggage, and what the roof rises when the bus is full, less what the springs give way. */
const ROOF = 145;
/** Between the top of all that and the edge of the picture. A round belly gets more: its shoulders stay below the money cloud and the sign, which hang there. */
const AIR = 8;
const AIR_DOUGH = 78;

export interface Frame {
  x: number;
  y: number;
  zoom: number;
}

/**
 * What the player sees. A small bus fills the picture, a long one is seen from further away; the cab always stands at the right.
 * `base` is the quiet framing, for whatever must not jump, such as the signs. `now` has the punches on top.
 */
export class Camera {
  readonly base: Frame = { x: 960, y: 540, zoom: 1 };
  readonly now: Frame = { x: 960, y: 540, zoom: 1 };
  /** Goes in on what happened and comes back. In hundredths of the zoom. */
  private readonly punch = new Spring(0, { freq: 3.4, damping: 0.5 });
  /** A slow pull, such as towards the door in the scream. */
  private lean = 0;
  private focus = { x: 960, y: 640 };
  private want = 1;
  /** As far away as it goes. */
  least = 0.6;
  /** So long is the bus on the screen at most: the rest is for the queue and the hand. */
  long = 1400;
  private fresh = true;
  /** People, hand and effects are so many times as large as the bus: see `Body.k`. Places that others give are measured with that. */
  k = 1;
  /** So far beside its place in the street the joint stands: only in Act IV, see `Stage.own`. */
  aside = 0;
  /** Somebody else frames the street. */
  own: Frame | null = null;

  /** The zoom for a belly of this length and height, so that the luggage on the roof stays in the picture, too, when everybody holds their breath. */
  private fit(w: number, h: number): number {
    // People in a large belly are drawn `k` times as large: so much further away it may go, and they are still seen as well.
    const least = this.least / Math.max(1, this.k);
    // The tin gives at a size of about 1.4, and in a moment the bus is a dome.
    const air = AIR + (AIR_DOUGH - AIR) * Math.max(0, Math.min(1, (this.k - 1) / 0.25));
    return Math.max(least, Math.min(1.12, this.long / ((w + CAB) * SCALE), (FOOT - air) / ((FLOOR_HEIGHT + h + ROOF) * SCALE)));
  }

  /** Jump towards a place in the street. A pop 0.6, a burst -4 (away). */
  kick(k: number, x: number, y: number): void {
    this.focus.x = this.real(x, JOINT) + this.aside;
    this.focus.y = this.real(y, LANE);
    this.punch.kick(k * 22);
  }

  private real(v: number, from: number): number {
    return from + (v - from) * this.k;
  }

  /** `lean` = hundredths of zoom that it goes in, towards `at`, for as long as it is told so. */
  update(dt: number, w: number, h: number, lean = 0, at: { x: number; y: number } | null = null): void {
    const { base, now, own } = this;
    if (own) Object.assign(base, own);
    else {
      this.want = this.fit(w, h);
      base.zoom = this.fresh ? this.want : approach(base.zoom, this.want, 0.35, dt);
      base.y = FOOT - (FOOT - 540) / base.zoom;
      base.x = JOINT - (1880 - 565 * base.zoom - 960) / base.zoom;
    }
    this.fresh = false;
    this.lean = approach(this.lean, lean, 0.18, dt);
    if (at) {
      this.focus.x = approach(this.focus.x, this.real(at.x, JOINT) + this.aside, 0.1, dt);
      this.focus.y = approach(this.focus.y, this.real(at.y, LANE), 0.1, dt);
    }
    this.punch.step(dt);
    const k = 1 + Math.max(-7, Math.min(7, this.punch.value + this.lean)) / 100;
    now.zoom = base.zoom * k;
    // The place it goes in on stays where it is.
    now.x = this.focus.x - (this.focus.x - base.x) / k;
    now.y = this.focus.y - (this.focus.y - base.y) / k;
  }

  /** The next frame is a new place: no travelling there. */
  cut(): void {
    this.fresh = true;
    this.punch.snap(0);
    this.lean = 0;
  }
}

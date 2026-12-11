// The drip and the housefly between ticks (docs/SPEC.md, "Small moments";
// D134, D142). The rules say only that the mug was lifted and when its drip
// lands (s.dripLeft, s.dripTiles), and where a fly sits (s.fly, flyU, flyV) and
// when it landed, followed the player or was shooed. These two clocks turn that
// into what is seen and heard from one display frame to the next: how far the
// drip has come, and where the fly is, which way it faces and whether its wings
// beat. One clock each for the picture and the sound, so that the fly buzzes
// exactly while its wings beat and the drop is heard to fall as it is seen to
// let go. They run on world time and decide nothing.

import { DRIP_SHOW } from '../content/moments.ts';
import { wrapPi } from '../sim/dmath.ts';
import { R_TUBE, V_MAX, ringAt, tileCenterU, tileCenterV } from '../sim/geom.ts';
import { DRIP_FALL_TICKS, MOMENT_FLY } from '../sim/moments.ts';
import { TICK_HZ, type Sim, type SimEvent } from '../sim/state.ts';
import type { DripView, FlyPose } from '../render/moments.ts';

/** Seconds a fly takes to fly in and land, and to fly off when shooed. */
export const FLY_IN_SECS = 1.1;
export const FLY_OUT_SECS = 1.5;
/** It flies in from this far off and this high, and off this far and this high (metres). */
const IN_FROM = 5;
const IN_HIGH = 3.2;
const OUT_TO = 10;
const OUT_HIGH = 6.5;
/** Following the player it flies this fast (metres a second), in no less and no more time than this. */
const FOLLOW_SPEED = 7;
const FOLLOW_MIN = 0.8;
const FOLLOW_MAX = 4;
/** While it sits: a fidget every IDLE_MIN to IDLE_MAX seconds: a turn, a rub of its front legs, or a hop. */
const IDLE_MIN = 1.1;
const IDLE_MAX = 3.4;
const TURN_SECS = 0.35;
const RUB_SECS = 1.4;
export const HOP_SECS = 0.3;
/** A hop lands within this many metres of where the rules have the fly. */
export const HOP_REACH = 0.25;
/** How loud a hop's buzz is beside a whole flight's. */
export const HOP_BUZZ = 0.55;

const NONE = 0;
const FLYING = 1;
const SITTING = 2;

const FIDGET_STILL = 0;
const FIDGET_TURN = 1;
const FIDGET_RUB = 2;

interface Flight {
  u0: number;
  v0: number;
  h0: number;
  u1: number;
  v1: number;
  h1: number;
  heading: number;
  t: number;
  dur: number;
  /** Extra height at the middle of the flight, metres. */
  arc: number;
  buzz0: number;
  buzz1: number;
  /** 0: steady; 1: slowing to land; 2: speeding away. */
  ease: number;
  /** What it does when the flight ends. */
  after: number;
}

/** Metres along the surface from (u0, v0) to (u1, v1): along u, along v. */
function metres(u0: number, v0: number, u1: number, v1: number): [number, number] {
  return [wrapPi(u1 - u0) * ringAt(0.5 * (v0 + v1)), (v1 - v0) * R_TUBE];
}

/** (u, v) moved by (a, b) metres along u and v; kept on the frosting. */
function moved(u: number, v: number, a: number, b: number): [number, number] {
  const v1 = Math.max(-V_MAX + 0.002, Math.min(V_MAX - 0.002, v + b / R_TUBE));
  return [u + a / ringAt(0.5 * (v + v1)), v1];
}

/**
 * The housefly from frame to frame. `pose` is what the renderer draws and the
 * sound follows; events start its flights, and each frame it settles any
 * difference from the rules (a save loaded, a shift begun) by jumping to them.
 */
export class FlyClock {
  readonly pose: FlyPose = { on: 0, u: 0, v: 0, h: 0, heading: 0, flying: 0, buzz: 0, rub: 0, tilt: 0 };
  private mode = NONE;
  /** Where the rules have it (or where it is flying to land). */
  private au = 0;
  private av = 0;
  private readonly f: Flight = { u0: 0, v0: 0, h0: 0, u1: 0, v1: 0, h1: 0, heading: 0, t: 0, dur: 1, arc: 0, buzz0: 0, buzz1: 0, ease: 0, after: NONE };
  /** While it sits: the fidget under way, its time, the next one's wait, and a turn's start and end headings. */
  private fidget = FIDGET_STILL;
  private ft = 0;
  private idle = 0;
  private turn0 = 0;
  private turn1 = 0;
  private seed = 1;
  /** Flights begun (for the tests): in, after the player, off, and hops. */
  readonly counts = { in: 0, follow: 0, out: 0, hops: 0, turns: 0, rubs: 0 };

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0;
    return this.seed / 4294967296;
  }

  /** Forget everything: the next frame takes the fly (or none) from the rules. */
  reset(): void {
    this.mode = NONE;
    this.pose.on = 0;
  }

  event(ev: SimEvent, sim: Sim): void {
    if (ev.t === 'flyLanded') {
      const p = this.pose;
      if (this.mode === SITTING || (this.mode === FLYING && this.f.after === SITTING)) {
        // it follows the player: from where it is now to where the rules put it down
        const [a, b] = metres(p.u, p.v, ev.u, ev.v);
        const d = Math.hypot(a, b);
        this.fly(p.u, p.v, p.h, ev.u, ev.v, 0, Math.min(FOLLOW_MAX, Math.max(FOLLOW_MIN, 0.4 + d / FOLLOW_SPEED)), 0.3 + Math.min(3, 0.25 * d), 1, 1, 0, SITTING);
        this.counts.follow++;
      } else {
        // a new fly: in from a few metres off and up, slowing to land
        this.seed = ((Math.floor(ev.u * 1e6) * 73856093) ^ (Math.floor((ev.v + 2) * 1e6) * 19349663) ^ sim.s.momentN[MOMENT_FLY]) >>> 0 || 1;
        const a = this.rnd() * Math.PI * 2;
        const [u0, v0] = moved(ev.u, ev.v, Math.cos(a) * IN_FROM, Math.sin(a) * IN_FROM);
        this.fly(u0, v0, IN_HIGH, ev.u, ev.v, 0, FLY_IN_SECS, 0.4, 1, 1, 1, SITTING);
        this.counts.in++;
      }
      this.au = ev.u;
      this.av = ev.v;
    } else if (ev.t === 'flyShooed' && this.mode !== NONE) {
      // off and away from the player, faster and fainter as it goes
      const p = this.pose;
      const s = sim.s.p;
      let [a, b] = metres(s.u, s.v, p.u, p.v);
      const d = Math.hypot(a, b);
      if (d < 0.05) {
        a = Math.cos(p.heading);
        b = Math.sin(p.heading);
      } else {
        a /= d;
        b /= d;
      }
      const [u1, v1] = moved(p.u, p.v, a * OUT_TO, b * OUT_TO);
      this.fly(p.u, p.v, p.h, u1, v1, OUT_HIGH, FLY_OUT_SECS, 0.5, 1, 0, 2, NONE);
      this.counts.out++;
    }
  }

  private fly(u0: number, v0: number, h0: number, u1: number, v1: number, h1: number, dur: number, arc: number, buzz0: number, buzz1: number, ease: number, after: number): void {
    const f = this.f;
    Object.assign(f, { u0, v0, h0, u1, v1, h1, t: 0, dur, arc, buzz0, buzz1, ease, after });
    const [a, b] = metres(u0, v0, u1, v1);
    f.heading = Math.hypot(a, b) > 1e-4 ? Math.atan2(b, a) : this.pose.heading;
    this.mode = FLYING;
    this.fidget = FIDGET_STILL;
  }

  /** Sit still at (u, v), facing as it does, until the next fidget. */
  private sit(u: number, v: number): void {
    this.mode = SITTING;
    const p = this.pose;
    p.on = 1;
    p.u = u;
    p.v = v;
    p.h = 0;
    p.flying = 0;
    p.buzz = 0;
    p.rub = 0;
    p.tilt = 0;
    this.fidget = FIDGET_STILL;
    this.idle = IDLE_MIN + this.rnd() * (IDLE_MAX - IDLE_MIN);
  }

  /** One display frame of `dt` seconds of world time. */
  update(dt: number, sim: Sim): void {
    const s = sim.s;
    const toSit = this.mode === SITTING || (this.mode === FLYING && this.f.after === SITTING);
    // settle any difference from the rules by jumping to them
    if (s.fly === 0 && toSit) {
      this.mode = NONE;
    } else if (s.fly !== 0 && (!toSit || Math.abs(wrapPi(this.au - s.flyU)) > 1e-9 || Math.abs(this.av - s.flyV) > 1e-9)) {
      this.au = s.flyU;
      this.av = s.flyV;
      this.seed = ((Math.floor(s.flyU * 1e6) * 73856093) ^ (Math.floor((s.flyV + 2) * 1e6) * 19349663)) >>> 0 || 1;
      this.sit(s.flyU, s.flyV);
    }
    const p = this.pose;
    if (this.mode === NONE) {
      p.on = 0;
      p.flying = 0;
      p.buzz = 0;
      return;
    }
    if (this.mode === FLYING) {
      const f = this.f;
      f.t += dt;
      if (f.t >= f.dur) {
        if (f.after === NONE) {
          this.mode = NONE;
          p.on = 0;
          p.flying = 0;
          p.buzz = 0;
          return;
        }
        p.heading = f.heading;
        this.sit(f.u1, f.v1);
        return;
      }
      const k = f.t / f.dur;
      const e = f.ease === 1 ? 1 - (1 - k) * (1 - k) * (1 - k) : f.ease === 2 ? k * k : k * k * (3 - 2 * k);
      p.on = 1;
      p.u = f.u0 + wrapPi(f.u1 - f.u0) * e;
      p.v = f.v0 + (f.v1 - f.v0) * e;
      p.h = f.h0 + (f.h1 - f.h0) * e + f.arc * Math.sin(Math.PI * k);
      p.heading = f.heading;
      p.flying = 1;
      p.buzz = f.buzz0 + (f.buzz1 - f.buzz0) * k;
      p.rub = 0;
      // nose up while climbing away, level coming in to land
      p.tilt = f.h1 > f.h0 + 0.5 ? 0.35 : 0.12;
      return;
    }
    // sitting: now and then it turns, rubs its front legs, or hops a step
    p.flying = 0;
    p.buzz = 0;
    p.h = 0;
    if (this.fidget === FIDGET_TURN) {
      this.ft += dt;
      const k = Math.min(1, this.ft / TURN_SECS);
      p.heading = this.turn0 + (this.turn1 - this.turn0) * k * k * (3 - 2 * k);
      if (k >= 1) this.fidget = FIDGET_STILL;
      return;
    }
    if (this.fidget === FIDGET_RUB) {
      this.ft += dt;
      const k = Math.min(1, this.ft / RUB_SECS);
      p.rub = Math.sin(Math.PI * k);
      if (k >= 1) {
        p.rub = 0;
        this.fidget = FIDGET_STILL;
      }
      return;
    }
    this.idle -= dt;
    if (this.idle > 0) return;
    this.idle = IDLE_MIN + this.rnd() * (IDLE_MAX - IDLE_MIN);
    const r = this.rnd();
    this.ft = 0;
    if (r < 0.45) {
      this.fidget = FIDGET_TURN;
      this.turn0 = p.heading;
      this.turn1 = p.heading + (this.rnd() < 0.5 ? -1 : 1) * (0.7 + this.rnd() * 1.2);
      this.counts.turns++;
    } else if (r < 0.75) {
      this.fidget = FIDGET_RUB;
      this.counts.rubs++;
    } else {
      // a hop to somewhere near where the rules have it, with a short buzz
      const a = this.rnd() * Math.PI * 2;
      const d = this.rnd() * HOP_REACH;
      const [u1, v1] = moved(this.au, this.av, Math.cos(a) * d, Math.sin(a) * d);
      const heading = p.heading;
      this.fly(p.u, p.v, 0, u1, v1, 0, HOP_SECS, 0.12, HOP_BUZZ, HOP_BUZZ, 0, SITTING);
      if (Math.hypot(...metres(p.u, p.v, u1, v1)) < 0.03) this.f.heading = heading;
      this.counts.hops++;
    }
  }
}

/**
 * The drip from frame to frame: seconds since the mug was lifted, from the
 * rules' own count of ticks until it lands and how far the world is into its
 * next tick, and where it lands. The tiles stay after it has landed, for the
 * splash and the puddle.
 */
export class DripClock implements DripView {
  since = -1;
  u = 0;
  v = 0;
  tiles: number[] = [];
  private last = -1;

  /** Forget the drip under way: the next frame takes it (or none) from the rules, with no sound for a part already past. */
  reset(): void {
    this.since = -1;
    this.last = -1;
  }

  /** Once a display frame; `sub` is how far the world is into its next tick (0..1). True on the frame the drop lets go. */
  update(sim: Sim, sub: number): boolean {
    const s = sim.s;
    if (s.dripLeft <= 0 || s.dripTiles.length === 0) {
      this.since = -1;
      this.last = -1;
      return false;
    }
    if (this.tiles.length !== s.dripTiles.length || this.tiles.some((t, i) => t !== s.dripTiles[i])) {
      this.tiles = s.dripTiles.slice();
      this.u = tileCenterU(this.tiles[0]);
      this.v = tileCenterV(this.tiles[0]);
    }
    this.since = Math.min(DRIP_FALL_TICKS, DRIP_FALL_TICKS - s.dripLeft + Math.max(0, Math.min(1, sub))) / TICK_HZ;
    const letGo = this.last >= 0 && this.last < DRIP_SHOW.detach && this.since >= DRIP_SHOW.detach;
    this.last = this.since;
    return letGo;
  }
}

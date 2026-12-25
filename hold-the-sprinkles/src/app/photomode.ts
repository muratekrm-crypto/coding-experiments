// Photo mode's camera (docs/SPEC.md, stretch goals: "a photo mode"; job S-3). While it is open the world stands still
// and this is the eye: it starts where the player's eyes are and flies, level with the glaze, by the walking controls,
// up and down, and looks as the player looks. It moves only while something is held: nothing glides on, sways or
// drifts. It keeps over the frosting, out of the Pass's furniture and within PHOTO.reach of the player, inside what the
// near field can show without its end being seen (the numbers below were chosen from pictures: docs/DECISIONS.md,
// job S-3). Plain numbers, no page: the shift itself is never touched.

import { PASS_PROPS } from '../content/pass.ts';
import { CAST_PROPS } from '../render/castmap.ts';
import type { PhotoView } from '../render/renderer.ts';
import { R_MAJOR, R_TUBE, V_MAX, ringAt, surfDist, surfaceFrame, surfacePoint, uvOfPoint } from '../sim/geom.ts';

export const PHOTO = {
  /** How far from the player the camera may go, metres along the frosting. */
  reach: 40,
  /** Its lowest and highest over the glaze, metres. */
  low: 0.25,
  high: 7.5,
  /** The field of view, across, degrees: the narrowest and the widest. */
  narrow: 20,
  wide: 110,
  /** Metres a second at the glaze, and what each metre of height adds. */
  pace: 2.4,
  paceByHeight: 0.5,
  /** Up and down, metres a second. */
  climb: 2.2,
  /** A notch of the wheel, and a second of a held button, narrow or widen the field of view by this factor. */
  notch: 1.1,
  zoomRate: 2.2,
  /** How far the camera keeps from the furniture's sides and tops, metres. */
  clear: 0.2,
  /** The figure at the Glazier's wheel is not drawn round a camera this near its head, metres. */
  head: 0.9,
} as const;

/** The head of the figure at the Glazier's wheel, over the glaze (glaziermodel.ts). */
const HEAD_H = 1.5;
const PITCH = 1.45;

/** The top of each piece of the Pass's furniture, metres: the boxes its shadow is made of (castmap.ts, eight numbers each, the seventh the top). */
const TOPS: readonly number[] = PASS_PROPS.map((p) => CAST_PROPS[p.id].reduce((m, x, i) => (i % 8 === 6 ? Math.max(m, x) : m), 0));
const AXIS_X: readonly number[] = PASS_PROPS.map((p) => -Math.sin(p.facing));
const AXIS_Y: readonly number[] = PASS_PROPS.map((p) => Math.cos(p.facing));

const wrapPi = (a: number): number => a - 2 * Math.PI * Math.floor(a / (2 * Math.PI) + 0.5);
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

export class PhotoCamera implements PhotoView {
  u = 0;
  v = 0;
  h = 1.7;
  yaw = 0;
  pitch = 0;
  hfov = 80;
  /** The player is wanted in the picture (only at the Glazier's wheel is there somebody to see). */
  player = true;
  /** The field of view the player plays with: looking slows down as the picture narrows past it. */
  private own = 80;
  private homeU = 0;
  private homeV = 0;
  private riding = false;
  private readonly uv = [0, 0];
  private readonly p = [0, 0, 0];
  private readonly f = [0, 0, 0, 0, 0, 0, 0, 0, 0];

  /** From the eyes: at `at`, looking along `fwd` (both in the world), over a player who stands (or sits, `riding`) at (u, v). */
  start(at: { x: number; y: number; z: number }, fwd: { x: number; y: number; z: number }, hfov: number, u: number, v: number, riding: boolean): void {
    uvOfPoint(at.x, at.y, at.z, this.uv);
    this.u = this.uv[0];
    this.v = this.uv[1];
    surfacePoint(this.u, this.v, 0, this.p);
    const f = this.f;
    surfaceFrame(this.u, this.v, f);
    this.h = (at.x - this.p[0]) * f[6] + (at.y - this.p[1]) * f[7] + (at.z - this.p[2]) * f[8];
    this.yaw = Math.atan2(fwd.x * f[3] + fwd.y * f[4] + fwd.z * f[5], fwd.x * f[0] + fwd.y * f[1] + fwd.z * f[2]);
    this.pitch = clamp(Math.asin(clamp(fwd.x * f[6] + fwd.y * f[7] + fwd.z * f[8], -1, 1)), -PITCH, PITCH);
    this.hfov = clamp(hfov, PHOTO.narrow, PHOTO.wide);
    this.own = this.hfov;
    this.homeU = u;
    this.homeV = v;
    this.riding = riding;
    this.player = true;
  }

  /** There is somebody to have in the picture: the figure at the Glazier's wheel (on foot the game has no body to show). */
  get somebody(): boolean {
    return this.riding;
  }

  /** The figure is drawn: wanted, there, and not round the camera itself. */
  get driver(): boolean {
    if (!this.player || !this.riding) return false;
    const d = this.away;
    const up = this.h - HEAD_H;
    return d * d + up * up > PHOTO.head * PHOTO.head;
  }

  /** How far the camera's foot is from the player, metres along the frosting. */
  get away(): number {
    return surfDist(this.homeU, this.homeV, this.u, this.v);
  }

  /** Turn by radians right and down, as the player looks; slower in a narrower picture than their own, never faster. */
  look(dx: number, dy: number): void {
    const k = Math.min(1, Math.tan((this.hfov * Math.PI) / 360) / Math.tan((this.own * Math.PI) / 360));
    this.yaw = wrapPi(this.yaw - dx * k);
    this.pitch = clamp(this.pitch - dy * k, -PITCH, PITCH);
  }

  /** Narrow (k under 1) or widen the picture. */
  zoom(k: number): void {
    this.hfov = clamp(this.hfov * k, PHOTO.narrow, PHOTO.wide);
  }

  /** Fly for `dt` seconds: forward, right and up, each -1 to 1 (`share`: the speed limiter's, 0 to 1). */
  fly(mf: number, ms: number, up: number, share: number, dt: number): void {
    const m = Math.sqrt(mf * mf + ms * ms);
    const k = m > 1 ? 1 / m : 1;
    if (m > 0) {
      const d = (PHOTO.pace + PHOTO.paceByHeight * this.h) * share * k * dt;
      const c = Math.cos(this.yaw);
      const s = Math.sin(this.yaw);
      const high = 1 + this.h / R_TUBE;
      // (the step is the camera's own, not its foot's: a little less along the frosting the higher it is)
      this.u += ((mf * c + ms * s) * d) / (ringAt(this.v) + this.h * Math.sin(this.v));
      this.v += ((mf * s - ms * c) * d) / (R_TUBE * high);
    }
    this.h = clamp(this.h + clamp(up, -1, 1) * PHOTO.climb * share * dt, PHOTO.low, PHOTO.high);
    this.keep();
  }

  /** Back inside the limits: over the frosting, near the player, out of the furniture. */
  private keep(): void {
    for (let i = 0; i < 8; i++) {
      this.v = clamp(this.v, -V_MAX, V_MAX);
      const d = this.away;
      if (d <= PHOTO.reach) break;
      // drawn straight in; again while it is out, as a step along u is worth another length at another v
      const k = (PHOTO.reach - 1e-6) / d;
      this.u = this.homeU + wrapPi(this.u - this.homeU) * k;
      this.v = this.homeV + (this.v - this.homeV) * k;
    }
    this.standClear();
    this.u -= 2 * Math.PI * Math.floor(this.u / (2 * Math.PI));
    // (a hair under nothing comes round as the whole turn)
    if (this.u >= 2 * Math.PI) this.u = 0;
  }

  /** Beside each piece of the Pass's furniture, or over it. */
  private standClear(): void {
    let x = wrapPi(this.u) * R_MAJOR;
    let y = this.v * R_TUBE;
    if (x * x + y * y > 36) return;
    let moved = false;
    for (let pass = 0; pass < 4; pass++) {
      let again = false;
      for (let i = 0; i < PASS_PROPS.length; i++) {
        if (this.h >= TOPS[i] + PHOTO.clear) continue;
        const pr = PASS_PROPS[i];
        const k = clamp((x - pr.x) * AXIS_X[i] + (y - pr.y) * AXIS_Y[i], -pr.half, pr.half);
        const ox = x - (pr.x + AXIS_X[i] * k);
        const oy = y - (pr.y + AXIS_Y[i] * k);
        const r = pr.radius + PHOTO.clear;
        const o = Math.sqrt(ox * ox + oy * oy);
        if (o >= r - 1e-9) continue;
        again = true;
        moved = true;
        // (dead centre: out toward the open side)
        x += o > 1e-6 ? (ox / o) * (r - o) : 0;
        y += o > 1e-6 ? (oy / o) * (r - o) : r;
      }
      if (!again) break;
    }
    if (!moved) return;
    this.u = x / R_MAJOR;
    this.v = y / R_TUBE;
  }
}

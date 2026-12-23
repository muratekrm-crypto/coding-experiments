import type { HandPose } from '../render/hand.ts';
import type { Mood } from '../render/people.ts';
import { INSIDE } from '../squeeze/index.ts';
import { REAR, type Person, type Stage, type Take } from './stage.ts';
import { T } from './tune.ts';

const ROOF = T.body.floor - T.body.h;
/** Doors and holes: where there is room changes, so look before you stuff. */
export const HOLES: NonNullable<Take['openings']> = [
  { id: 'door', a: { x: REAR, y: T.body.floor - 48 }, b: { x: REAR, y: T.body.floor - 162 }, open: 1 },
  { id: 'window', a: { x: REAR, y: T.body.floor - 214 }, b: { x: REAR, y: T.body.floor - 322 }, open: 1 },
  { id: 'hatch', a: { x: -470, y: ROOF }, b: { x: -346, y: ROOF }, open: 1 },
];

/** B: take anybody by the scruff and stuff them in wherever there is a gap. */
export class Stuff implements Take {
  readonly name: string = 'stuff';
  readonly openings = HOLES;
  readonly rack = { at: 0.77, size: 0.55 };
  private who: Person | null = null;
  private t = 0;
  private grip = 0;
  private near: string | null = null;
  private pull = { x: 0, y: 0 };
  /** People crowd where somebody just came in. It takes a while until they have shuffled on. */
  readonly heat: Record<string, number> = { door: 0, window: 0, hatch: 0 };

  constructor(private readonly s: Stage) {}

  reset(): void {
    this.who = null;
    this.near = null;
    for (const k in this.heat) this.heat[k] = 0;
  }

  down(p: { x: number; y: number } | null): void {
    const { s } = this;
    if (s.phase !== 'board' || this.who) return;
    const at = p ?? s.pointer;
    const who = s.pick(at.x, at.y, 60);
    if (!who) return;
    s.pull(who);
    this.who = who;
    this.t = 0;
    this.grip = at.y - who.bean.y;
    s.world.kick(who.bean.id, 0, -260, 0.8);
  }

  up(): void {
    const { s, who } = this;
    if (!who) return;
    this.who = null;
    s.world.release(who.bean.id);
    const b = who.bean;
    const o = this.near ? s.world.container!.opening(this.near) : undefined;
    const e = o ? ((o.ax - b.x) * o.nx + (o.ay - b.y) * o.ny) / b.a : -9;
    if (o && this.near && e > -0.45) {
      s.world.pop(b.id, this.near, 760);
      this.last = who;
    } else s.back(who);
  }
  private last: Person | null = null;

  step(dt: number): void {
    const { s } = this;
    this.t += dt;
    for (const k in this.heat) this.heat[k]! *= Math.pow(2, -dt / T.stuff.heatHalfLife);
    if (s.phase !== 'board' || !this.who) {
      s.trip.lean = 0;
      return;
    }
    const b = this.who.bean;
    // The grip slides up to the scruff.
    this.grip += (-0.75 * b.a - this.grip) * Math.min(1, dt * 14);
    const tx = s.pointer.x;
    const ty = s.pointer.y - this.grip;
    this.near = null;
    let gx = tx;
    let gy = ty;
    for (const o of s.world.container!.openings) {
      const along = (tx - o.cx) * -o.ny + (ty - o.cy) * o.nx;
      const out = (tx - o.cx) * o.nx + (ty - o.cy) * o.ny;
      if (Math.abs(along) > 105 || out > 150 || out < -230) continue;
      this.near = o.id;
      // The hole draws them to its middle, more the closer they are.
      const k = Math.max(0, 1 - Math.max(0, out) / 150);
      gx -= -o.ny * along * k;
      gy -= o.nx * along * k;
      const tight = this.tight(o.id);
      s.trip.lean = out < 60 ? Math.min(1, (60 - out) / 160) * tight : 0;
      // A crowd that is full of air does not let anybody in: there the pull gets less than the push back.
      const give = 0.25 + 0.75 * Math.max(s.trip.quality(), 1 - s.trip.fill * 1.1);
      const deepest = -0.35 * b.a * (1 - give) + 260 * give;
      const depth = Math.min(-out, deepest);
      gx += -o.nx * (depth + out);
      gy += -o.ny * (depth + out);
      break;
    }
    this.pull.x = gx;
    this.pull.y = gy;
    s.world.grab(b.id, gx, gy, T.stuff.pull);
  }

  /** 0 = room here, 1 = jammed. */
  tight(id: string): number {
    const { s } = this;
    const o = s.world.container!.opening(id)!;
    const p = s.tightAt(o.cx - o.nx * 60, o.cy - o.ny * 60);
    return Math.min(1, p * 0.55 + this.heat[id]! * (0.4 + s.trip.fill));
  }

  boarded(p: Person, id: string): void {
    const { s } = this;
    const tight = this.tight(id);
    s.trip.shove(0.55 + T.stuff.local * tight);
    const o = s.world.container!.opening(id)!;
    s.thump(o.cx, o.cy, { x: -o.nx, y: -o.ny }, 0.4 + 0.8 * tight);
    this.heat[id]! += T.stuff.heat;
    if (p === this.who) this.who = null;
    if (p === this.last) this.last = null;
  }

  mood(p: Person): Mood {
    if (p !== this.who) return 'flying';
    return this.near ? (p.bean.squeeze > 0.35 ? 'crushed' : 'squeezed') : 'shocked';
  }

  hand(): HandPose | null {
    if (!this.who) return null;
    const b = this.who.bean;
    const stretch = Math.min(1, Math.hypot(this.pull.x - b.x, this.pull.y - b.y) / 160);
    return { x: b.x + Math.sin(b.tilt) * b.a * 0.7, y: b.y - b.a * 1.12, gesture: 'grab', angle: 0.35, press: 0.2 * stretch, strain: this.near ? stretch * s01(this.s.trip.fill) : 0, scale: 0.82 };
  }

  state(): Record<string, unknown> {
    const b = this.who?.bean;
    return {
      mode: this.who ? 'carry' : 'free', near: this.near, held: b ? { x: b.x, y: b.y, layer: b.layer === INSIDE ? 'in' : 'out' } : null,
      tight: Object.fromEntries(HOLES.map((o) => [o.id, this.s.world.container!.opening(o.id) ? this.tight(o.id) : 0])),
    };
  }
}

const s01 = (x: number): number => Math.max(0, Math.min(1, x));

import { TRICK_SHOUT, TRICK_TALK } from '../core/data/text3.ts';
import type { GameEvent } from '../core/index.ts';
import { alarmClock, coil, countDown } from '../render/bunch-clock.ts';
import type { InkBatch } from '../render/ink.ts';
import type { Spot } from './stage.ts';
import type { Roof } from './tricks-roof.ts';
import type { Placed, TrickSet } from './tricks-set.ts';

/** The bar has nine eighths, and it ticks on some of them: with so many bars to go on every third, then in pairs, and at last on every one. */
const BEATS: readonly (readonly [number, readonly number[]])[] = [[3, [0, 1, 2, 3, 4, 5, 6, 7, 8]], [6, [0, 1, 3, 4, 6, 7]], [Infinity, [0, 3, 6]]];

/**
 * Trick three: somebody in there has packed an alarm clock. It sits on the parcel and says how long it takes, it is to be heard wherever one is, and
 * from inside a small one hangs on the board of the big bus. When it rings the parcel springs open. If the bus has left before that it was express.
 */
export class Clock {
  private eighth = -1;
  private n = 0;
  /** Jumps with every tick, 1 → 0; and to which side. */
  private beat = 0;
  private side = 1;
  /** It sprang out of its parcel here, on the lane: seconds since. */
  private sprung: { t: number; at: Placed; roof: boolean } | null = null;
  private warned = false;
  /** Where it was in the last picture: when it rings the rules have forgotten it already. On the lane. */
  private last: Placed | null = null;
  ticks = 0;
  rung = 0;
  inTime = 0;

  constructor(private readonly set: TrickSet, private readonly roof: Roof) {}

  reset(): void {
    this.eighth = -1;
    this.beat = 0;
    this.sprung = null;
    this.last = null;
    this.warned = (this.insight?.left ?? 99) <= 3;
  }
  private get insight(): NonNullable<NonNullable<TrickSet['game']['inside']>['clock']> | null {
    return this.set.game.inside?.clock ?? null;
  }
  /** The parcel that ticks, on the lane. */
  private get parcel(): Placed | null {
    const { set, roof, insight } = this;
    if (!insight) return null;
    const up = roof.where(insight.parcel);
    if (up) return up;
    const s = set.house.home.dough.on ? set.house.home.dough.parcels?.sight(insight.parcel) : null;
    return s ? set.toLane({ x: s.x, y: s.y, w: s.size, rot: s.rot }) : null;
  }

  note(e: GameEvent): void {
    const { set } = this;
    const { home } = set.house;
    const out = set.below.street && set.below.depth === 0;
    if (e.type === 'ticks' && e.left === e.of) {
      this.warned = false;
      set.after(1.9, () => this.insight && this.talk('first', 2.2));
    } else if (e.type === 'ticks' && e.left <= 3 && !this.warned) {
      this.warned = true;
      this.talk('soon', 1.8);
    } else if (e.type === 'rings' || (e.type === 'slid' && e.why === 'rings')) {
      this.rung++;
      const at = this.last ?? this.roof.where(e.parcel.id);
      set.play('rings', { x: at && out ? set.toScreen(at).x : undefined });
      if (at) this.sprung = { t: 0, at: { x: at.x, y: at.y, w: at.w, rot: at.rot }, roof: e.type === 'slid' };
      const { dough, shake, fx } = home;
      const place = at && out ? set.toScreen(at) : null;
      const plate = set.house.hud.above.plates[0]!.at;
      if (place) {
        const s = place;
        fx.stamp(TRICK_SHOUT.rings, Math.min(1500, Math.max(700, s.x)), Math.max(300, s.y - 1.15 * s.w - 90), { grade: 2, size: 0.9, hold: 0.6, tilt: 0.07 });
        shake.add(0.4);
      } else if (set.below.depth > 0) {
        set.house.hud.above.jolt(0, -1);
        fx.stamp(TRICK_SHOUT.rings, plate.x + 20, plate.y + 190, { grade: 1, size: 0.55, hold: 0.55, tilt: 0.07 });
      }
      if (e.type === 'rings') {
        if (dough.on) dough.jolt(0.45, 0.12, 0.9);
        dough.parcels?.hop(e.parcel.id, 1.6);
        set.after(0.16, () => set.play('opens', { x: place?.x }));
      }
      set.after(0.75, () => out && at && set.say('clock', set.line('rings', TRICK_TALK.clock['rings']!), { x: set.toScreen(at).x, y: set.toScreen(at).y - 0.5 * set.toScreen(at).w }));
    } else if (e.type === 'express') {
      this.inTime++;
      // The praise for the shove has the first word.
      set.after(1.4, () => {
        const { hud } = set.house;
        const v = home.app.visible;
        if (!set.below.street || set.below.depth > 0) return;
        set.play('express');
        home.fx.stamp(TRICK_SHOUT.clock, v.x + 0.56 * v.width, v.y + 350 * hud.scale, { grade: 3, size: 0.72, hold: 0.85, tilt: -0.06, sub: `+${short(e.coins)}` });
      });
      set.after(2.9, () => set.driver(set.line('inTime', TRICK_TALK.clock['inTime']!), 1.8));
    }
  }
  private talk(what: 'first' | 'soon', seconds: number): void {
    const { set } = this;
    const text = set.line(`clock ${what}`, TRICK_TALK.clock[what]!);
    if (set.below.depth > 0) {
      const { at } = set.house.hud.above.plates[0]!;
      return set.say('out there', text, { x: at.x, y: at.y + 60 }, seconds);
    }
    const p = this.parcel;
    if (!p) return;
    const s = set.toScreen(p);
    set.say('clock', text, { x: s.x, y: s.y - 0.55 * s.w }, seconds);
  }

  frame(dt: number): void {
    const { set, insight: c } = this;
    const { far, near, mid } = set;
    const { breath, bus } = set.game;
    const { parcels } = set.house.home.dough;
    if (this.sprung && (this.sprung.t += dt) > 1.1) this.sprung = null;
    const wag = parcels?.wag;
    if (wag) wag.id = -1;
    if (far && set.below.street && this.sprung) this.springs(far, this.sprung);
    if (!c || !far || !near || !mid) return void (this.eighth = -1);

    const hot = Math.max(0, Math.min(1, (4 - c.left) / 3.5));
    const eighth = Math.floor((breath.bar + breath.phase) * 9);
    if (eighth !== this.eighth && this.eighth >= 0 && bus.phase === 'board' && dt > 0) {
      const beats = BEATS.find(([bars]) => c.left <= bars)![1];
      if (beats.includes(eighth % 9)) {
        this.beat = 1;
        this.side = -this.side;
        this.ticks++;
        const p = this.parcel;
        set.play('tick', { n: this.n++, force: 0.25 + 0.75 * hot, x: p && set.below.depth === 0 ? set.toScreen(p).x : undefined });
      }
    }
    this.eighth = eighth;
    this.beat *= Math.pow(2, -dt / 0.055);
    const swing = this.side * this.beat;
    if (wag) {
      wag.id = c.parcel;
      wag.by = (0.05 + 0.1 * hot) * swing;
    }
    const left = c.left / c.of;
    const face = (b: InkBatch, x: number, y: number, r: number): void => {
      const big = r * (1 + (0.05 + 0.13 * hot) * this.beat);
      alarmClock(b, { x, y, r: big, rot: 0.2 * swing, left, hot, hammer: hot > 0.6 ? swing : 0.15 * swing });
      if (c.left <= 3.02 && c.left > 0.02) countDown(b, Math.ceil(c.left), x - 1.8 * r, y - 0.5 * r, (0.062 + 0.02 * this.beat) * r);
    };
    const p = this.parcel;
    this.last = p && { x: p.x, y: p.y, w: p.w, rot: p.rot };
    if (p && set.below.street) {
      // On its corner, and never so small that one cannot read it.
      const { zoom } = set.house.home;
      const r = Math.min(0.24 * p.w, 62 / zoom, Math.max(0.19 * p.w, 36 / zoom));
      const [u, v] = [-0.34 * p.w, -0.68 * p.w];
      const [cs, sn] = [Math.cos(p.rot), Math.sin(p.rot)];
      const held = this.roof.held;
      if (held?.id !== c.parcel) face(far, p.x + cs * u - sn * v, p.y + sn * u + cs * v, r);
      else face(near, held.x - 0.34 * held.w, held.y - 0.68 * held.w, 0.24 * held.w);
    }
    if (set.below.depth > 0 && !set.below.dive.flying) {
      const { at } = set.house.hud.above.plates[0]!;
      face(mid, at.x + 168 * at.scale, at.y + 62 * at.scale, 36 * at.scale);
    }
  }
  /** Out of the paper with a spring, high over everybody, and gone. */
  private springs(b: InkBatch, { t, at, roof }: { t: number; at: Placed; roof: boolean }): void {
    const { zoom } = this.set.house.home;
    const r = Math.min(0.24 * at.w, 62 / zoom);
    const u = Math.min(1, t / 0.16);
    const far = (roof ? 0.75 : 1.25) * at.w * (u * (2 - u)) * (1 + 0.16 * Math.sin(t * 34) * Math.exp(-4 * t)) * (t > 0.85 ? Math.max(0, 1 - (t - 0.85) / 0.25) : 1);
    const lean = 0.22 * Math.sin(t * 13);
    const [x0, y0] = [at.x, at.y - 0.55 * at.w];
    const [x1, y1] = [x0 + Math.sin(lean) * far, y0 - Math.cos(lean) * far];
    coil(b, x0, y0, x1, y1, 0.36 * r, 1 / zoom);
    alarmClock(b, { x: x1, y: y1 - 0.8 * r, r: 1.15 * r, rot: lean + 0.24 * Math.sin(t * 90), left: 0, hot: 1, hammer: Math.sin(t * 120) });
  }
  /** On the lane, for whoever points at it. */
  get at(): Spot | null {
    return this.parcel;
  }

  state(): Record<string, unknown> {
    const p = this.parcel;
    const s = p && this.set.below.street ? this.set.toScreen(p) : null;
    return { left: this.insight ? Math.round(this.insight.left * 10) / 10 : null, at: s && [Math.round(s.x), Math.round(s.y), Math.round(s.w)], ticks: this.ticks, rung: this.rung, inTime: this.inTime, sprung: this.sprung !== null };
  }
}

const short = (n: number): string => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1000)}K` : String(Math.round(n)));

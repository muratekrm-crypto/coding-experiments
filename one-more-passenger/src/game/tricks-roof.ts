import { TRICK_SHOUT, TRICK_TALK } from '../core/data/text3.ts';
import type { GameEvent, Refusal } from '../core/index.ts';
import { approach, Spring } from '../engine/spring.ts';
import type { HandPose } from '../render/hand.ts';
import type { InkBatch } from '../render/ink.ts';
import { PARCEL } from '../render/interior/index.ts';
import { INK, PAPER, SUNFLOWER } from '../render/palette.ts';
import { LANE } from '../render/scene.ts';
import { Parcels } from './parcels.ts';
import type { Spot } from './stage.ts';
import type { Placed, TrickSet } from './tricks-set.ts';

/** Where the tower stands: so far behind the cab, in parts of the belly. Neither the purse nor the sign hangs there. */
const PLACE = 0.33;
/** How wide a parcel is up there, in parts of the height of the belly, and how much smaller each one is than the one below it. */
const WIDE = 0.17;
const TAPER = 0.9;
/** One sits on the bow of the other. */
const HIGH = (PARCEL.h - 4) / PARCEL.w;
/** Seconds of the throw. */
const THROW = 0.36;
/** Lane units per second², and seconds from the roof to the street. */
const G = 3600;
const FALL = 0.72;
/** So many of those who were in it are to be seen. */
const WALK = 13;

interface Piece extends Placed {
  id: number;
  /** Units of the belly: how wide it is when it stands. */
  wide: number;
  mode: 'throw' | 'stands' | 'slides' | 'off';
  t: number;
  from: Placed;
  vx: number;
  vy: number;
  spin: number;
  hops: number;
  squash: Spring;
  high: number;
  well: boolean;
}
/** The one in the hand, or on its way back out of it. On the screen. */
interface Held extends Placed {
  id: number;
  t: number;
  /** Where the hand has it, less where the pointer is: melts away. */
  dx: number;
  dy: number;
  start: Spot;
  vx: number;
  vy: number;
  turn: Spring;
  back: Placed | null;
}

/** So far round a pocket of air, in belly heights, the hand is for the air and not for a parcel that lies there. */
const RIM = 0.05;

/**
 * Trick one: a parcel off the pile and up on the roof. There it takes no room; and if the bus screams the topmost comes down again, into the street.
 * The one in the hand is on the glass, the tower stands on the bus and rocks with it.
 */
export class Roof {
  readonly pieces: Piece[] = [];
  held: Held | null = null;
  /** The parcel under the pointer. */
  hot: number | null = null;
  /** Thrown so far, and how many of them against the breath, one after the other. */
  thrown = 0;
  private wrong = 0;
  /** What the rules had to say about the last throw. */
  private no: Refusal | null = null;
  private readonly lean = new Spring(0, { freq: 1.15, damping: 0.14 });
  private side = 1;
  private hop = 0;

  constructor(private readonly set: TrickSet) {}

  private get parcels(): Parcels | null {
    return this.set.house.home.dough.parcels;
  }
  private get insight(): NonNullable<NonNullable<TrickSet['game']['inside']>['roof']> | null {
    return this.set.game.inside?.roof ?? null;
  }

  reset(): void {
    this.pieces.length = 0;
    this.held = null;
    this.hot = null;
    this.wrong = 0;
    this.lean.snap(0);
    this.set.house.home.dough.stack = 0;
    this.sync(true);
    if (this.pieces.length > 0) this.set.house.home.dough.stack = this.height;
  }

  // ------------------------------------------------------------------------------------------------------------------ the hand

  /** Is there a parcel to take, and does the press not belong to somebody else? People, the door and the air in the dough go first. */
  over(x: number, y: number): number | null {
    const { set, parcels, insight } = this;
    const { home, hud } = set.house;
    const { bus, belly } = set.game;
    if (!parcels || !insight || insight.pile.length === 0 || this.held || bus.hand || belly?.hand || bus.phase !== 'board') return null;
    const { door } = hud.places;
    if (x < door.x + 0.55 * door.width) return null;
    const p = set.inBelly(x, y);
    // They breathe and hop: the one that the hand is at may jump a little without being lost.
    const id = parcels.hit(p.x, p.y) ?? parcels.hit(p.x, p.y, this.hot === null ? 0.05 : 0.35);
    if (id === null || !insight.pile.includes(id)) return null;
    const r = home.toRoom(x, y);
    if (home.crowd.pick(r.x, r.y, 10)?.role === 'queue') return null;
    // One presses behind a bubble, at its rim: that is still the air's.
    const rim = RIM * Math.abs(home.dough.spot(0.5, 1).y - home.dough.spot(0.5, 0).y);
    if (home.dough.pockets.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < q.r + rim)) return null;
    return id;
  }
  grab(x: number, y: number): void {
    const { set, parcels } = this;
    const id = this.over(x, y);
    const at = id !== null && parcels?.sight(id);
    if (!at) return;
    const s = set.toScreen(set.toLane({ x: at.x, y: at.y, w: at.size, rot: at.rot }));
    parcels!.out.set(id, 'hand');
    this.held = { ...s, id, t: 0, dx: s.x - x, dy: s.y - (y + 0.86 * HIGH * this.grip), start: { x, y }, vx: 0, vy: 0, turn: new Spring(0, { freq: 2.4, damping: 0.3 }), back: null };
    this.hot = null;
    set.play('lift', { x });
  }
  /** How wide the one in the hand is, on the screen. */
  private get grip(): number {
    return 1.3 * this.wideOf(0) * this.set.glass;
  }
  /** The button is up. Far enough up, or flung upwards: there it goes. */
  drop(x: number, y: number, cancelled: boolean): void {
    const h = this.held;
    if (!h || h.back) return;
    const { set, set: { house: { home, give } } } = this;
    const high = home.dough.belly!.body.m.h * set.glass;
    const g = this.goal;
    const near = Math.abs(x - g.x) < 0.95 * high;
    // A good part of the way up; or it is thrown. (In a bus that is not high the pile nearly reaches the roof.)
    const up = y < Math.min(g.y + 0.5 * high, g.y + 0.7 * Math.max(0, h.start.y - g.y)) || (h.vy < -800 && y < g.y + 0.9 * high) || h.vy < -1700;
    const far = Math.hypot(x - h.start.x, y - h.start.y) > 24;
    if (!cancelled && near && up && far && this.insight) {
      const no = (this.no = give({ type: 'hoist', parcel: h.id }));
      if (no === null) return;
      if (no === 'used-up') this.full();
    }
    this.back(far && !cancelled);
  }
  /** Down again to where it lay: nothing has happened to it. */
  back(heard = false): void {
    const h = this.held;
    if (!h || h.back) return;
    h.back = { x: h.x, y: h.y, w: h.w, rot: h.rot };
    h.t = 0;
    if (heard) this.set.play('lift', { x: h.x });
  }
  full(): void {
    this.set.driver(this.set.line('full', TRICK_TALK.roof['full']!));
  }
  /** By key: the largest one. */
  toss(): boolean {
    const { insight, parcels, set } = this;
    if (!insight || this.held || !parcels) return false;
    const id = this.largest;
    if (id === null) return insight.parcels.length >= insight.most && (this.full(), true);
    return set.house.give({ type: 'hoist', parcel: id }) === null;
  }
  get largest(): number | null {
    let best: number | null = null;
    let most = 0;
    for (const id of this.insight?.pile ?? []) {
      const s = this.parcels?.sight(id);
      if (s && s.size > most) [best, most] = [id, s.size];
    }
    return best;
  }

  pose(at: Spot): HandPose | null {
    const { held: h, set } = this;
    const scale = Math.max(0.7, set.house.home.scale) * 0.82;
    if (h && !h.back) return { x: h.x + Math.sin(h.rot) * 0.86 * HIGH * h.w, y: h.y - Math.cos(h.rot) * 0.86 * HIGH * h.w, gesture: 'grab', angle: 0.3 + 0.4 * h.rot, scale };
    if (this.hot !== null) return { x: at.x, y: at.y, gesture: 'grab', angle: -0.55 + 0.06 * Math.sin(set.time * 7), scale };
    return null;
  }

  // ------------------------------------------------------------------------------------------------------------------ the core

  note(e: GameEvent): void {
    const { set, parcels, pieces } = this;
    const { home } = set.house;
    if (e.type === 'hoisted' && e.level === 0) {
      const { id } = e.parcel;
      const h = this.held?.id === id ? this.held : null;
      const s = parcels?.sight(id);
      const from = h ? set.fromScreen(h) : s ? set.toLane({ x: s.x, y: s.y, w: s.size, rot: s.rot }) : set.toLane(this.slot(e.high - 1));
      if (h) this.held = null;
      const p = this.piece(id, e.high - 1);
      Object.assign(p, from, { from, mode: 'throw', t: 0, high: e.high, well: e.well });
      pieces.push(p);
      parcels?.out.set(id, 'roof');
      this.thrown++;
      this.wrong = e.well ? 0 : this.wrong + 1;
      set.play('throw', { x: set.toScreen(p).x });
    } else if (e.type === 'slid') {
      const p = pieces.find((q) => q.id === e.parcel.id);
      if (!p) return;
      const { door } = set.house.hud.places;
      // Over the tail and down in front of the queue. Where that is, only the screen knows.
      const [x] = home.laneOf(door.x - 150, 0);
      Object.assign(p, { mode: 'slides', t: 0, hops: 0, from: { x: p.x, y: p.y, w: p.w, rot: p.rot }, vx: (x - p.x) / FALL, vy: (LANE + 26 - p.y - (G * FALL * FALL) / 2) / FALL, spin: (-2 * Math.PI - 0.25) / FALL });
      set.play('slides', { x: set.toScreen(p).x });
      if (set.below.street) home.shake.add(0.12);
      // Whoever stands under it looks up.
      else if (set.below.depth > 0) this.fromInside(e.why);
      if (e.why === 'scream') set.after(0.25, () => this.talk('slides', 0.9));
    } else if (e.type === 'burst' && e.level === 0) {
      if (parcels) for (const [i, p] of pieces.entries()) if (p.mode === 'stands' || p.mode === 'throw') parcels.put(p.id, { ...this.slot(i), size: p.wide, rot: 0 });
      for (let i = pieces.length - 1; i >= 0; i--) if (pieces[i]!.mode !== 'slides') pieces.splice(i, 1);
      this.held = null;
    } else if (e.type === 'dived' && e.to > 0) this.back();
  }
  private fromInside(why: 'scream' | 'rings'): void {
    const { hud } = this.set.house;
    const { at } = hud.above.plates[0]!;
    if (why === 'scream') this.set.say('out there', this.set.line('slides', TRICK_TALK.roof['slides']!), { x: at.x, y: at.y + 60 });
  }
  /** Somebody up there. */
  private talk(what: 'up' | 'knock' | 'wobble' | 'slides', seconds = 1.9): void {
    const { set } = this;
    if (!set.below.street || set.below.depth > 0) return;
    const p = this.pieces.findLast((q) => q.mode === 'stands' || q.mode === 'slides');
    if (!p) return;
    const s = set.toScreen(p);
    // No sky left over a tall tower: a bubble would hide it.
    if (s.y - s.w < 130 * set.house.hud.scale) return;
    set.say('roof', set.line(what, TRICK_TALK.roof[what]!), { x: s.x + 0.3 * s.w, y: s.y - 0.5 * s.w }, seconds, 0.85 * s.w);
  }

  // ------------------------------------------------------------------------------------------------------------------- places

  private wideOf(i: number): number {
    return WIDE * this.set.house.home.dough.belly!.body.m.h * Math.pow(TAPER, i);
  }
  private piece(id: number, i: number): Piece {
    const at = { x: 0, y: 0, w: 1, rot: 0 };
    return { ...at, id, wide: this.wideOf(i), mode: 'stands', t: 0, from: at, vx: 0, vy: 0, spin: 0, hops: 0, squash: new Spring(0, { freq: 3.4, damping: 0.22 }), high: i + 1, well: true };
  }
  /** The next free place. */
  get standing(): number {
    return this.pieces.filter((p) => p.mode === 'stands' || p.mode === 'throw').length;
  }
  /** So high is the tower, in units of the belly. */
  private get height(): number {
    let y = 0;
    for (let i = 0; i < this.standing; i++) y += this.wideOf(i) * HIGH * 0.92;
    // Over the roof of a small bus there is some sky already; over a large one there is none.
    return 0.92 * y;
  }
  /** Place number i of the tower, from below, in units of the belly: each one leans a little more than the one that it stands on. */
  slot(i: number): Placed {
    const { body } = this.set.house.home.dough.belly!;
    const o = { x: 0, y: 0 };
    const ring = body.roofAt(PLACE);
    body.at(ring, 0, o);
    // The rubber gives way under the first one.
    o.y += 0.1 * this.wideOf(0);
    let rot = 0.3 * body.angle(ring) + 0.35 * this.lean.value;
    for (let n = 0; n < i; n++) {
      const p = this.pieces.filter((q) => q.mode === 'stands' || q.mode === 'throw')[n];
      const h = this.wideOf(n) * HIGH * 0.92 * (1 - (p?.squash.value ?? 0));
      o.x += Math.sin(rot) * h;
      o.y -= Math.cos(rot) * h;
      rot += 0.6 * this.lean.value;
    }
    return { ...o, w: this.wideOf(i), rot };
  }
  /** Where a parcel is that is not on the pile: up there, or in the hand. On the lane. */
  where(id: number): Placed | null {
    const p = this.pieces.find((q) => q.id === id);
    if (p) return p;
    return null;
  }

  /** The rules know who is up there. */
  private sync(now: boolean): void {
    const { set, pieces, parcels } = this;
    const up = this.insight?.parcels ?? [];
    if (!set.house.home.dough.on) return void (pieces.length = 0);
    up.forEach((r, i) => {
      if (!pieces.some((p) => p.id === r.id)) {
        const p = this.piece(r.id, i);
        if (now) Object.assign(p, set.toLane(this.slot(i)));
        pieces.push(p);
      }
      parcels?.out.set(r.id, 'roof');
    });
    // The bus is there, and everybody gets off: the tower hops down and away.
    for (const p of pieces) if ((p.mode === 'stands' || p.mode === 'throw') && !up.some((r) => r.id === p.id)) {
      const own = (p.id * 0.618034) % 1;
      Object.assign(p, { mode: 'off', t: 0, hops: 0, vx: -900 - 500 * own, vy: -620 - 260 * own, spin: -5 - 3 * own });
    }
    if (this.held && !set.game.bus.riders.some((p) => p.id === this.held!.id)) this.held = null;
  }

  // --------------------------------------------------------------------------------------------------------------------- time

  frame(dt: number, pointer: Spot): void {
    const { set, pieces, held: h, parcels, lean } = this;
    const { home } = set.house;
    const { dough } = home;
    if (!dough.on || !dough.belly) return;
    this.sync(false);
    const { bus, breath } = set.game;
    const wobble = this.insight?.wobble ?? 0;
    const { time } = set;
    // It swings with the road, and with the scream that is coming.
    const n = this.standing;
    lean.target = 0.012 * breath.air + 0.02 * Math.sin(time * 1.9) + wobble * (0.2 * Math.sin(time * 6.1) + 0.07 * Math.sin(time * 9.7)) - 0.00009 * home.crowd.world.lean;
    lean.step(dt);
    if (n > 0 && wobble > 0.04 && bus.phase === 'board') {
      const side = Math.sign(Math.sin(time * 6.1));
      if (side !== this.side) {
        this.side = side;
        set.play('sways', { force: wobble, x: set.toScreen(set.toLane(this.slot(0))).x });
      }
      if (wobble > 0.35 && time > this.spoke + 9) {
        this.spoke = time;
        this.talk('wobble');
      }
    }
    dough.stack = dt > 0 ? approach(dough.stack, this.height, 0.35, dt) : this.height;

    if (h) {
      h.t += dt;
      if (h.back) this.returns(h);
      else if (bus.phase !== 'board' || bus.hand || !this.insight?.pile.includes(h.id)) this.back();
      else {
        const k = Math.pow(2, -dt / 0.035);
        const w = h.w + (this.grip - h.w) * (1 - Math.pow(2, -dt / 0.05));
        h.dx *= k;
        h.dy *= k;
        const [x, y] = [pointer.x + h.dx, pointer.y + 0.86 * HIGH * this.grip + h.dy];
        if (dt > 0) {
          const s = 1 - Math.pow(2, -dt / 0.03);
          h.vx += ((x - h.x) / dt - h.vx) * s;
          h.vy += ((y - h.y) / dt - h.vy) * s;
        }
        h.turn.target = Math.max(-0.5, Math.min(0.5, h.vx / 2600));
        h.turn.step(dt);
        Object.assign(h, { x, y, w, rot: h.turn.value });
      }
    }

    let i = 0;
    for (let q = 0; q < pieces.length; q++) {
      const p = pieces[q]!;
      p.t += dt;
      p.squash.step(dt);
      if (p.mode === 'stands' || p.mode === 'throw') {
        const to = set.toLane(this.slot(i++));
        if (p.mode === 'stands') Object.assign(p, to);
        else {
          const u = Math.min(1, p.t / THROW);
          const { from } = p;
          const arc = Math.max(120, 0.3 * Math.hypot(to.x - from.x, to.y - from.y));
          p.x = from.x + (to.x - from.x) * u;
          p.y = from.y + (to.y - from.y) * u - arc * 4 * u * (1 - u) * (1 - 0.25 * u);
          p.w = from.w + (to.w - from.w) * u;
          p.rot = from.rot + (to.rot - from.rot) * u + 0.9 * Math.sin(Math.PI * u) * (p.id % 2 ? 1 : -1);
          if (u >= 1) this.lands(p, i);
        }
      } else if (this.falls(p, dt)) pieces.splice(q--, 1);
    }
    this.draw();
  }
  private spoke = -99;

  /** There it stands. */
  private lands(p: Piece, high: number): void {
    const { set } = this;
    const { home } = set.house;
    const { dough, rig, shake, fx } = home;
    p.mode = 'stands';
    const hard = p.well ? 1 : 1.7;
    for (const q of this.pieces) if (q.mode === 'stands') q.squash.kick(q === p ? 5.5 * hard : 2.6 * hard);
    this.lean.kick((p.id % 2 ? 1 : -1) * 0.9 * hard);
    const at = this.slot(0);
    dough.belly!.shove(at.x, at.y, 0, 620 * hard * dough.belly!.scale, 170 * dough.belly!.scale);
    rig.sag.kick(110 * hard);
    set.play(p.well ? 'lands' : 'knock', { n: high - 1, force: p.well ? 0.6 : 1, x: set.toScreen(p).x });
    if (!set.below.street) return;
    shake.add(p.well ? 0.16 : 0.34);
    for (const a of p.well ? [-2.7, -0.44] : [-2.9, -2.2, -0.9, -0.24]) fx.pop(p.x + Math.cos(a) * 0.4 * p.w, p.y - 4, 'dull', { angle: a, size: 0.42 });
    if (p.well) {
      const s = set.toScreen(p);
      fx.stamp(TRICK_SHOUT.roof, s.x - 40, Math.max(home.app.visible.y + 120, s.y + 150), { grade: 1, size: 0.46, hold: 0.55, tilt: -0.08 });
    }
    set.after(0.55, () => this.talk(p.well ? 'up' : 'knock'));
    // Twice against the breath: then somebody says what the picture says.
    if (this.wrong >= 2) set.after(2.6, () => set.driver(TRICK_TALK.roof['breath']![0]!, 2.4));
  }

  /** Through the air to the street. True = it is no more. */
  private falls(p: Piece, dt: number): boolean {
    const { set } = this;
    const { home } = set.house;
    p.vy += G * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    // It comes towards us, and nobody can overlook it.
    if (p.mode === 'slides') p.w = p.from.w * (1 + 0.95 * Math.min(1, p.t / FALL));
    const street = LANE + 26;
    if (p.y > street && p.vy > 0) {
      p.y = street;
      const slides = p.mode === 'slides';
      if (slides && p.hops > 0) {
        if (!set.below.street) return true;
        home.dough.onTear({ x: p.x, y: p.y - 0.3 * p.w });
        home.crowd.topple(set.toStreet(p.x), -30, WALK, 46);
        for (const a of [-2.8, -2, -1.1, -0.3]) home.fx.pop(p.x, p.y - 0.4 * p.w, 'good', { angle: a, size: 0.9 });
        set.play('opens', { x: set.toScreen(p).x });
        home.shake.add(0.2);
        // They sit there and count their legs, and then they walk.
        set.after(1.5, () => set.game.bus.phase !== 'burst' && home.crowd.walkers.rise());
        return true;
      }
      if (p.hops++ === 0) {
        set.play('lands', { n: 0, force: 1, x: set.toScreen(p).x });
        if (set.below.street) home.fx.dust(p.x, p.y, -Math.PI / 2, 0.7);
      }
      p.vy = slides ? -760 : -430;
      p.vx *= slides ? 0.28 : 0.9;
      p.spin = slides ? -1.6 : p.spin * 0.8;
      p.squash.kick(6);
    }
    if (p.mode === 'off' && set.toScreen(p).x < home.app.visible.x - 200) return true;
    return p.t > 4;
  }

  private returns(h: Held): void {
    const { set, parcels } = this;
    const s = parcels?.sight(h.id);
    const u = Math.min(1, h.t / 0.24);
    if (!s || !h.back) return void (this.held = null);
    const to = set.toScreen(set.toLane({ x: s.x, y: s.y, w: s.size, rot: s.rot }));
    const e = u * u * (3 - 2 * u);
    h.x = h.back.x + (to.x - h.back.x) * e;
    h.y = h.back.y + (to.y - h.back.y) * u * u;
    h.w = h.back.w + (to.w - h.back.w) * e;
    h.rot = h.back.rot + (to.rot - h.back.rot) * e;
    if (u < 1) return;
    this.held = null;
    parcels!.out.delete(h.id);
    parcels!.hop(h.id, 0.5);
  }

  /** While nobody has done it yet one of them jumps up and down, and wants to be asked. */
  invite(dt: number): void {
    this.hop -= dt;
    const { largest } = this;
    if (this.hot !== null) this.hop = 1.2;
    if (this.hop > 0 || largest === null || this.held) return;
    this.hop = 1.7;
    this.parcels!.hop(largest, 1.1);
  }
  point(x: number, y: number): void {
    const was = this.hot;
    this.hot = this.over(x, y);
    if (this.hot !== null && this.hot !== was) this.parcels!.hop(this.hot, 0.2);
  }

  // --------------------------------------------------------------------------------------------------------------------- view

  private draw(): void {
    const { set, pieces, held: h } = this;
    const { far, near } = set;
    if (!far || !near) return;
    const { prints } = set.house.home.dough;
    const show = (b: InkBatch, p: Placed & { id: number; squash?: Spring }): void => {
      const k = p.w / PARCEL.w;
      const flat = Math.max(-0.25, Math.min(0.3, p.squash?.value ?? 0));
      b.pic(prints!.pics[Parcels.pic(p.id)]!, { x: p.x, y: p.y, rot: p.rot, sx: k * (1 + 0.7 * flat), sy: k * (1 - flat) });
    };
    if (set.below.street) for (const p of pieces) {
      if (p.mode === 'slides' || p.mode === 'off') {
        // Its shadow waits for it in the street.
        const s = p.w * 0.42 * (0.6 + 0.4 * Math.min(1, Math.max(0, 1 - (LANE - p.y) / 900)));
        far.area([p.x - s, LANE + 26, p.x - 0.5 * s, LANE + 18, p.x + 0.5 * s, LANE + 18, p.x + s, LANE + 26, p.x + 0.5 * s, LANE + 34, p.x - 0.5 * s, LANE + 34], INK, undefined, 0.34);
        // It turns about its middle in the air.
        const m = 0.5 * HIGH * p.w;
        show(far, { ...p, x: p.x - Math.sin(p.rot) * m, y: p.y - m + Math.cos(p.rot) * m });
      } else show(far, p);
    }
    if (h) {
      if (!h.back) this.ghost(this.insight?.gives ?? false);
      show(near, h);
    }
  }
  /** Where it would stand, in dashes; while they breathe in the outline is thick and yellow, and swells: now. */
  ghost(gives: boolean): void {
    const { set, set: { far, time } } = this;
    const p = set.toLane(this.slot(this.standing));
    const [c, s] = [Math.cos(p.rot), Math.sin(p.rot)];
    const k = p.w * (gives ? 1.1 + 0.04 * Math.sin(time * 16) : 1);
    const at = (u: number, v: number): [number, number] => [p.x + (c * u - s * v) * k, p.y + (s * u + c * v) * k];
    const shape: [number, number][] = [];
    // A box with round corners, and a bow on it.
    const [a, b, r] = [0.47, 0.64, 0.12];
    for (const [x, y, from] of [[a - r, -r, 0], [a - r, -b + r, -90]] as const) for (let i = 0; i <= 4; i++) shape.push([x + r * Math.cos(((from + 90 - i * 22.5) * Math.PI) / 180), y + r * Math.sin(((from + 90 - i * 22.5) * Math.PI) / 180)]);
    for (const [x, y] of [[0.05, -b], [0.2, -b - 0.2], [0.05, -b - 0.12], [0, -b], [-0.05, -b - 0.12], [-0.2, -b - 0.2], [-0.05, -b]] as const) shape.push([x, y]);
    for (const [x, y, from] of [[-a + r, -b + r, -90], [-a + r, -r, -180]] as const) for (let i = 0; i <= 4; i++) shape.push([x + r * Math.cos(((from - i * 22.5) * Math.PI) / 180), y + r * Math.sin(((from - i * 22.5) * Math.PI) / 180)]);
    shape.push(shape[0]!);
    const line: number[] = [];
    for (let i = 1; i < shape.length; i++) {
      const [p0, p1] = [shape[i - 1]!, shape[i]!];
      const n = Math.max(1, Math.round(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 0.035));
      for (let j = 0; j < n; j++) line.push(...at(p0[0] + ((p1[0] - p0[0]) * j) / n, p0[1] + ((p1[1] - p0[1]) * j) / n));
    }
    const w = (gives ? 0.026 : 0.017) * p.w;
    const run = gives ? 0 : Math.floor(time * 6);
    const n = line.length / 2;
    const dash = (width: number, color: number): void => {
      if (gives) return far!.ribbon([...line, line[0]!, line[1]!], width, color);
      for (let i = run % 6; i < n; i += 6) {
        const d: number[] = [];
        for (let j = 0; j < 4; j++) d.push(line[((i + j) % n) * 2]!, line[((i + j) % n) * 2 + 1]!);
        far!.ribbon(d, width, color);
      }
    };
    dash(w + 3.2, INK);
    dash(w, gives ? SUNFLOWER : PAPER);
  }
  /** From the one that jumps to where it could be: dots that fly there. */
  arc(): void {
    const { set, set: { far, time }, largest } = this;
    const s = largest === null ? null : this.parcels!.sight(largest);
    if (!far || !s || this.held) return;
    this.ghost(false);
    const from = set.toLane({ x: s.x, y: s.y - s.size * HIGH, w: 1, rot: 0 });
    const g = this.slot(this.standing);
    const to = set.toLane({ ...g, y: g.y - 0.35 * g.w });
    const high = 0.1 * Math.abs(from.y - to.y) + 40;
    for (let i = 0; i < 8; i++) {
      const u = (i + ((time * 1.4) % 1)) / 8;
      const r = 15 * Math.min(1, 6 * u, 7 * (1 - u)) * (0.7 + 0.3 * u) / set.house.home.zoom;
      if (r < 1) continue;
      far.disc(from.x + (to.x - from.x) * u + 40 * Math.sin(Math.PI * u), from.y + (to.y - from.y) * u - high * 4 * u * (1 - u), r, SUNFLOWER, 0.3 * r);
    }
  }
  /** Where the throw ends, on the screen. */
  get goal(): Placed {
    const { set } = this;
    return set.toScreen(set.toLane(this.slot(this.standing)));
  }

  state(): Record<string, unknown> {
    const { set, held: h } = this;
    const on = (p: Placed): number[] => (({ x, y, w }) => [Math.round(x), Math.round(y), Math.round(w)])(set.toScreen(p));
    const up = this.insight;
    return {
      held: h && { id: h.id, x: Math.round(h.x), y: Math.round(h.y), back: h.back !== null }, hot: this.hot, thrown: this.thrown, no: this.no, lean: Math.round(this.lean.value * 1000) / 1000,
      pieces: this.pieces.map((p) => ({ id: p.id, mode: p.mode, at: on(p) })),
      pile: set.house.home.dough.on ? (up?.pile ?? []).flatMap((id) => {
        const s = this.parcels?.sight(id);
        return s ? [{ id, at: on(set.toLane({ x: s.x, y: s.y - 0.35 * s.size, w: s.size, rot: 0 })) }] : [];
      }) : [],
      goal: up && set.house.home.dough.on && set.below.street ? on(set.toLane(this.slot(this.standing))) : null,
    };
  }
}

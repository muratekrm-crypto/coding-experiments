/**
 * What somebody looks at, chosen anew at every tick: what a gesture is about, the shelf the mind is at, whoever they talk
 * to or wait for, somebody who comes near, the way ahead, and in quiet moments this and that. No three.js here.
 */
import { headingTo, turnBetween } from '../../shared/heading';
import type { Body, Gesture } from '../../sim/state/people';
import { chance, type Manner } from './manner';
import type { Point } from './acts';
import type { Counter, Thing } from './things';

/** Everybody else, as far as eyes care. The player has the number 0. */
export interface Somebody {
  id: number;
  x: number;
  z: number;
  eye: number;
  /** It squeezes past somebody at this moment. */
  squeezes: boolean;
}

export interface Surroundings {
  tick: number;
  others: readonly Somebody[];
  /** The middle of a slot, or null if there is no such slot. */
  slotAt(id: string): Point | null;
  /** The unit that stands at a point, or null if none is known there. */
  thingAt(at: Point): Thing | null;
  /** The counter where somebody unpacks who stands here, or null. */
  counterAt(at: { x: number; z: number }): Counter | null;
  /** The slot the mind of this body is at. */
  gazeOf(id: number): string | null;
}

export interface Look {
  /** Metres in the room; not used if `isFree`. */
  x: number;
  y: number;
  z: number;
  /** Not at a thing, but in this direction, seen from the body: radians. */
  isFree: boolean;
  yaw: number;
  pitch: number;
  /** With another name the eyes jump. */
  key: string;
  /** 0 to 1: how much of a hurry the head is in. */
  haste: number;
  /** How much of the way there the head goes, 0 to 1. The rest of it stays with whoever is opposite. */
  much: number;
}

/** Metres in which others are worth a glance, and radians to the side. */
const NEAR = 2.6;
const WIDE = 1.25;
/** Metres and radians in which one makes way for somebody else. */
const CLOSE = 1.25;
const ROUND = 2;
/** Ticks for which nobody looks at the same person again. */
const AGAIN = 90;
/** Radians to the side in which somebody is opposite, over a counter. */
const OPPOSITE = 0.9;
/** How much a head goes to what the hands are at there. Nobody bows over money: it is the eyes that go down. */
const GOES = { put: 0.4, pay: 0.3, sign: 0.45, point: 0.4, receive: 0.25 } as const;
/** The part of the time in which somebody lays money down when the eyes are on it. Before that and after it they are on whoever gets it. */
const LAYS = [0.22, 0.86] as const;

export class Gaze {
  readonly now: Look = { x: 0, y: 0, z: 0, isFree: true, yaw: 0, pitch: 0, key: '', haste: 0.4, much: 1 };
  /** Whoever is behind the counter at which it stands, or null. */
  opposite: Somebody | null = null;
  /** Whom it glances at, until when, and when it last looked at whom. */
  private glance: { id: number; until: number } | null = null;
  private readonly met = new Map<number, number>();
  private free = { until: 0, count: 0 };
  /** Whom it has let pass or squeezed past, and when. */
  private readonly passed = new Map<number, number>();
  /** Set when it looks at somebody who makes way, for as long as nobody has taken it: worth a nod. */
  nods = false;

  reset(): void {
    this.glance = null;
    this.met.clear();
    this.passed.clear();
    this.nods = false;
    this.free = { until: 0, count: 0 };
    this.now.key = '';
    this.opposite = null;
  }

  choose(body: Body, { seed }: Manner, isWalking: boolean, around: Surroundings): void {
    const { tick } = around;
    const { gesture } = body;
    const isOn = gesture && (gesture.duration === null || tick <= gesture.start + gesture.duration + 1);
    this.opposite = around.counterAt(body) ? this.nearest(body, around, NEAR, OPPOSITE) : null;
    const meant = isOn && !(gesture.target && (gesture.kind === 'nod' || gesture.kind === 'shake')) && isMeant(gesture, tick) ? (this.opposite ?? this.nearest(body, around, NEAR, Math.PI / 2)) : null;
    if (meant) {
      this.person(meant, 'answer', 0.7);
      return;
    }
    if (isOn && gesture.target && gesture.kind !== 'sweep' && gesture.kind !== 'talk') {
      this.at(gesture.target, `${gesture.kind} ${gesture.start}`, gesture.kind === 'look' ? 1 : 0.7, this.opposite && gesture.kind in GOES ? GOES[gesture.kind as keyof typeof GOES] : 1);
      return;
    }
    if (isOn && gesture.kind === 'look') {
      // Looks round once more: to one side, to the other, and up.
      const part = Math.floor((tick - gesture.start) / 4);
      const side = chance(seed, gesture.start) < 0.5 ? 1 : -1;
      this.freely([0.75, -0.6, 0.25][part % 3] as number * side, [0.05, 0, 0.22][part % 3] as number, `round ${gesture.start} ${part}`, 0.7);
      return;
    }
    if (isOn && gesture.kind === 'put' && body.hands.left?.kind === 'basket') {
      // After what goes into the basket.
      this.freely(0.32, -0.8, `stow ${gesture.start}`, 0.6);
      return;
    }
    if (this.excuses(body, seed, around)) return;
    if (isOn && gesture.kind === 'sweep') {
      // On the floor before the broom, and for a moment at whoever comes near.
      if (!this.glances(body, seed, false, true, around)) this.freely(-0.1, -0.95, 'floor', 0.5);
      return;
    }
    const talk = isOn && gesture.kind === 'talk' ? gesture : null;
    const talksTo = talk && !talk.target ? this.nearest(body, around, 2.2, Math.PI) : null;
    if (talk && (talksTo || talk.target)) {
      // Nobody stares: now and then the eyes go elsewhere for a moment.
      const part = Math.floor(tick / 7);
      if (chance(seed, 3000 + part) < 0.72) {
        if (talksTo) this.person(talksTo, 'talk', 0.5);
        else this.at(talk.target as Point, `talk ${talk.start}`, 0.5);
      }
      else this.freely((chance(seed, 4000 + part) - 0.5) * 0.9, -0.15 + chance(seed, 4500 + part) * 0.3, `away ${part}`, 0.4);
      return;
    }

    const slot = around.gazeOf(body.id);
    const place = slot === null ? null : around.slotAt(slot);
    if (this.glances(body, seed, isWalking, place !== null, around)) return;
    if (place) {
      this.reads(place, slot as string, body, seed, tick);
      return;
    }
    if (isWalking) {
      // The way ahead, a little downwards; now and then something beside it.
      this.idle(seed, tick, 11, 26, 0.42, -0.16, 0.14);
      return;
    }
    const waited = body.waitsFor === null ? null : around.others.find(({ id }) => id === body.waitsFor);
    if (waited && chance(seed, 6000 + Math.floor(tick / 23)) < 0.4) {
      this.person(waited, 'wait', 0.4);
      return;
    }
    this.idle(seed, tick, 12, 46, 0.95, -0.12, 0.3);
  }

  /** Eyes go over what stands on a shelf: along the board, back to the one, and now and then to the boards above and below. */
  private reads({ x, y, z }: Point, slot: string, body: Body, seed: number, tick: number): void {
    const part = Math.floor((tick + seed % 7) / 7);
    const luck = chance(seed, 50_000 + part);
    if (luck < 0.45 || body.speed > 0.35) {
      this.at({ x, y, z }, slot, 0.55);
      return;
    }
    const far = Math.max(0.3, Math.hypot(x - body.x, z - body.z));
    const aside = (chance(seed, 60_000 + part) - 0.5) * 0.7;
    const up = luck > 0.85 ? (y > 1.2 ? -0.38 : 0.38) : (chance(seed, 70_000 + part) - 0.5) * 0.12;
    this.at({ x: x + ((z - body.z) / far) * aside, y: y + up, z: z - ((x - body.x) / far) * aside }, `${slot} ${part}`, 0.35);
  }

  /** Two who squeeze past each other look at each other for a moment, whatever else they are at. */
  private excuses(body: Body, seed: number, around: Surroundings): boolean {
    const { tick } = around;
    const isMine = body.gait === 'squeeze';
    let other: Somebody | null = null;
    let least = CLOSE;
    for (const one of around.others) {
      if (one.id === body.id || !(isMine || one.squeezes)) continue;
      const far = Math.hypot(one.x - body.x, one.z - body.z);
      if (far >= least || Math.abs(turnBetween(body.heading, headingTo(body, one))) > ROUND) continue;
      other = one;
      least = far;
    }
    if (!other) return false;
    const since = this.passed.get(other.id);
    if (since === undefined || tick - since > AGAIN) {
      this.passed.set(other.id, tick);
      if (this.passed.size > 24) this.passed.delete(this.passed.keys().next().value as number);
      this.nods = body.mood > -0.6 && (isMine || chance(seed, 9000 + tick) < 0.7);
    } else if (tick - since > 9 + 5 * chance(seed, 9500 + since)) return false;
    this.met.set(other.id, tick);
    this.person(other, 'excuse', 0.8);
    return true;
  }

  /** Looks at whoever comes near, once, and a little longer if it is in a good mood. */
  private glances(body: Body, seed: number, isWalking: boolean, isBusy: boolean, around: Surroundings): boolean {
    const { tick } = around;
    if (this.glance && tick < this.glance.until) {
      const { id } = this.glance;
      const other = around.others.find((one) => one.id === id);
      if (other && Math.abs(turnBetween(body.heading, headingTo(body, other))) < 1.6) {
        this.person(other, 'glance', 0.5);
        return true;
      }
    }
    this.glance = null;
    const other = this.nearest(body, around, isWalking ? NEAR : 2, WIDE);
    if (!other) return false;
    const seen = this.met.get(other.id);
    if (seen !== undefined && tick - seen < AGAIN) return false;
    this.met.set(other.id, tick);
    if (this.met.size > 24) this.met.delete(this.met.keys().next().value as number);
    // Whoever is reading a shelf looks up less often; the shopkeeper is seen by nearly everybody.
    if (chance(seed, 8000 + tick) > (other.id === 0 ? 0.85 : 0.55) * (isBusy ? 0.5 : 1)) return false;
    this.glance = { id: other.id, until: tick + 5 + Math.floor((body.mood + 1) * 2 + chance(seed, 8500 + tick) * 6) };
    this.person(other, 'glance', 0.5);
    return true;
  }

  private nearest(body: Body, { others }: Surroundings, near: number, wide: number): Somebody | null {
    let best: Somebody | null = null;
    let least = near;
    for (const other of others) {
      if (other.id === body.id) continue;
      const far = Math.hypot(other.x - body.x, other.z - body.z);
      if (far >= least || Math.abs(turnBetween(body.heading, headingTo(body, other))) > wide) continue;
      best = other;
      least = far;
    }
    return best;
  }

  private idle(seed: number, tick: number, from: number, to: number, wide: number, middle: number, high: number): void {
    if (tick >= this.free.until || tick < this.free.until - 200) {
      const count = this.free.count + 1;
      this.free = { count, until: tick + from + Math.floor(chance(seed, 10_000 + count) * (to - from)) };
    }
    const { count } = this.free;
    // Every second look comes back to the middle.
    const aside = count % 2 === 0 ? 0.12 : 1;
    this.freely((chance(seed, 20_000 + count) - 0.5) * 2 * wide * aside, middle + (chance(seed, 30_000 + count) - 0.5) * high, `idle ${count}`, 0.2 + 0.3 * chance(seed, 40_000 + count));
  }

  private at({ x, y, z }: Point, key: string, haste: number, much = 1): void {
    Object.assign(this.now, { x, y, z, isFree: false, key, haste, much });
  }

  private person({ id, x, z, eye }: Somebody, why: string, haste: number): void {
    Object.assign(this.now, { x, y: eye - 0.03, z, isFree: false, key: `${why} ${id}`, haste, much: 1 });
  }

  private freely(yaw: number, pitch: number, key: string, haste: number): void {
    Object.assign(this.now, { isFree: true, yaw, pitch, key, haste, much: 1 });
  }
}

/** Whether eyes are on whoever is there, not on the thing it is about: thanks and answers go to people, and whoever waits looks up now and then. */
function isMeant({ kind, start, duration }: Gesture, tick: number): boolean {
  if (kind === 'nod' || kind === 'shake') return true;
  if (kind === 'pay' && duration !== null) return tick < start + duration * LAYS[0] || tick > start + duration * LAYS[1];
  if (kind !== 'receive' && kind !== 'point') return false;
  if (duration !== null) return kind === 'receive' && tick > start + duration * 0.6;
  return (tick - start) % 22 > 12;
}

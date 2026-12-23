/**
 * What somebody does with arms, back and head besides standing and walking: every gesture of the simulation becomes one
 * or two clips that come in and go out again, timed so that the hand is there when the simulation says so. No three.js here.
 */
import type { Gesture } from '../../sim/state/people';
import type { Clip } from './cast';
import { chance, type Manner } from './manner';

/** Which joints a clip has: everybody's masks are in kit.ts. */
export type MaskName = 'all' | 'upper' | 'right' | 'left' | 'head' | 'none';

export interface Point {
  x: number;
  y: number;
  z: number;
}

export interface Act {
  name: string;
  clip: Clip;
  mask: MaskName;
  /** Seconds on the clock of the simulation, and frames of the clip at these times, straight lines between. */
  times: number[];
  frames: number[];
  /** Goes round from the last time on until it is told to end. */
  loops: boolean;
  /** Seconds in which it comes and goes. */
  comes: number;
  goes: number;
  /** When it is over. */
  ends: number;
  /** Where a hand goes, in the room, and where the other things belong that it has with it. */
  target: Point | null;
  others?: readonly Point[];
  /** What it is for: `take` closes the hand round something, `give` lets go of it. */
  hand: 'take' | 'give' | null;
  /** The moment the hand is at its place. */
  at: number;
  /** It moves the feet: down on a knee, or on tiptoe. */
  leads: boolean;
}

const TICK = 0.1;
/** The frames of `scratch_head` up to which the hand is on its way up, and from which on it is there. */
const OVER_THE_EAR = [6, 13] as const;
/** Seconds that somebody who signs, or takes something, needs for it if nobody says so, and part of them until the hand has it. */
const USUAL = 0.9;
const TAKEN = 0.45;
/** Seconds of a smile after a nod. */
const SMILES = 0.8;

/** What acts.ts has to know about the person and what it holds. */
export interface Situation {
  clips: Record<string, Clip>;
  fps: number;
  manner: Manner;
  /** Metres. */
  height: number;
  hasBasket: boolean;
  /** Something is in the right hand. */
  isHolding: boolean;
  /** The left hand has something that is not a basket, or both hands carry. */
  isLaden: boolean;
  walks: boolean;
}

export class Acts {
  readonly list: Act[] = [];
  private count = 0;

  reset(): void {
    this.list.length = 0;
  }

  /** How much of an act is to be seen at this time. */
  static share({ times, comes, goes, ends }: Act, now: number): number {
    const inwards = (now - (times[0] as number)) / comes;
    const outwards = (ends - now) / goes;
    const part = Math.min(1, Math.max(0, Math.min(inwards, outwards)));
    return part * part * (3 - 2 * part);
  }

  static frame({ clip, times, frames, loops }: Act, now: number, fps: number): number {
    const last = times.length - 1;
    if (now >= (times[last] as number)) {
      if (!loops) return frames[last] as number;
      return ((frames[last] as number) + (now - (times[last] as number)) * fps) % clip.frames;
    }
    let k = 0;
    while (k < last - 1 && now >= (times[k + 1] as number)) k++;
    const [from, to] = [times[k] as number, times[k + 1] as number];
    const part = Math.min(1, Math.max(0, (now - from) / Math.max(1e-6, to - from)));
    return (frames[k] as number) + ((frames[k + 1] as number) - (frames[k] as number)) * part;
  }

  /** Whatever has nothing to say any more goes. */
  tidy(now: number): void {
    for (let k = this.list.length - 1; k >= 0; k--) if ((this.list[k] as Act).ends <= now) this.list.splice(k, 1);
  }

  /** The acts that are still on give way. */
  private yield(now: number, seconds: number): void {
    for (const act of this.list) {
      const share = Acts.share(act, now);
      act.goes = seconds;
      act.ends = Math.min(act.ends, now + seconds * (0.35 + 0.65 * share));
      act.loops = act.loops && act.ends > now;
    }
  }

  private add(act: Act): Act {
    if (this.list.length > 3) this.list.shift();
    this.list.push(act);
    return act;
  }

  /** A new gesture has begun, or the last one is over without another one (null). */
  begin(gesture: Gesture | null, now: number, s: Situation): Act | null {
    this.count++;
    this.rise(now, s.fps);
    const luck = chance(s.manner.seed, 40 + this.count);
    if (!gesture) {
      // Only what goes on until something else begins has to be told; the others end by themselves.
      for (const act of this.list) if (act.ends === Infinity) Object.assign(act, { ends: now + 0.35, goes: 0.35 });
      return null;
    }
    const start = gesture.start * TICK;
    const long = gesture.duration === null ? Infinity : gesture.duration * TICK;
    const { kind, target } = gesture;
    const isFree = !s.hasBasket && !s.isLaden && !s.isHolding;
    switch (kind) {
      case 'reach':
        return target ? this.reach(start, long, target, 'take', now, s) : null;
      case 'put':
        if (target) return Object.assign(this.reach(start, long, target, 'give', now, s), { others: gesture.others });
        return s.hasBasket ? this.stow(start, long, now, s) : null;
      case 'pay':
        return this.pay(start, long, target, now, s);
      case 'sign':
      case 'point':
      case 'receive':
        return target ? this.overCounter(kind, start, long, target, now, s) : null;
      case 'shake': {
        this.yield(now, 0.2);
        const ends = start + (Number.isFinite(long) ? long : USUAL);
        // actor.ts turns the head.
        return this.add({ name: 'shake', clip: s.clips.nod as Clip, mask: 'none', times: [start, ends], frames: [0, 0], loops: false, comes: 0.1, goes: 0.2, ends, target: null, hand: null, at: Infinity, leads: false });
      }
      case 'nod': {
        const act = this.once(start, 'nod', 'head', 1, now, s);
        // The smile stays a little longer.
        act.times.push((act.ends += SMILES));
        act.frames.push(act.clip.frames - 1);
        return act;
      }
      case 'talk':
        return this.loop(start, long, ['talk_1', 'talk_2', 'talk_3'][Math.floor(luck * (s.hasBasket || s.isLaden ? 2 : 3))] as string, now, s, 0.3);
      case 'wave':
        return this.once(start, 'wave_hello', 'upper', 1.1, now, s);
      case 'sigh':
        return this.once(start, luck < 0.45 && isFree ? 'look_at_watch' : 'shrug', 'upper', luck < 0.45 ? 1 : 0.8, now, s);
      case 'shrug':
        return this.once(start, 'shrug', 'upper', 1, now, s);
      case 'watch':
        return s.hasBasket || s.isLaden ? null : this.once(start, 'look_at_watch', 'upper', 1, now, s);
      case 'scratch':
        return s.isHolding ? null : this.scratch(start, 1, now, s);
      case 'fold':
        return isFree ? this.loop(start, long, 'wait_folded', now, s, 0.5) : null;
      case 'kneel':
        return this.kneel(start, long, now, s);
      case 'sweep':
        return s.clips.sweep ? this.loop(start, long, 'sweep', now, s, 0.3) : null;
      case 'look':
        // Something is weighed up: now and then a hand goes to the head.
        return !target && luck < 0.4 && !s.isHolding ? this.scratch(start, 1.25, now, s) : null;
      default:
        return null;
    }
  }

  private reach(start: number, long: number, target: Point, hand: 'take' | 'give', now: number, s: Situation): Act {
    const share = target.y / s.height;
    const name = share < 0.36 ? 'reach_low' : share < 0.8 ? 'reach_middle' : 'reach_high';
    const clip = s.clips[name] as Clip;
    const grab = clip.marks?.find(([, what]) => what === 'grab')?.[0] ?? clip.frames / 2;
    const lasts = Number.isFinite(long) ? long : grab / s.fps;
    const at = start + lasts;
    // A hand that comes from the last reach begins on its way there, not at the side of the body.
    const again = this.list.some(({ hand: other, ends }) => other && ends > now + 0.1);
    // On the knee it is only if it was down there already.
    const isDown = this.list.some((act) => act.leads && act.name !== 'reach_middle' && act.name !== 'reach_high' && act.ends > now + 0.5);
    const first = !again ? 0 : name !== 'reach_low' ? grab * 0.4 : isDown ? grab * 0.55 : 0;
    this.yield(now, 0.22);
    const back = (clip.frames - 1 - grab) / s.fps / 1.2;
    return this.add({
      name, clip, mask: s.walks ? 'upper' : 'all', times: [start, at, at + back], frames: [first, grab, clip.frames - 1], loops: false,
      comes: Math.min(0.24, lasts * (hand === 'give' ? 0.6 : 0.4)), goes: 0.32, ends: at + back, target, hand, at, leads: true,
    });
  }

  /** What the right hand holds goes into the basket on the left arm. */
  private stow(start: number, long: number, now: number, s: Situation): Act {
    const clip = s.clips.put_in_basket as Clip;
    const drop = clip.marks?.find(([, what]) => what === 'drop')?.[0] ?? 19;
    const lasts = Number.isFinite(long) ? long : drop / s.fps;
    const at = start + Math.max(0.36, lasts * 0.84);
    // What is still getting up from the knees does so underneath.
    for (const act of this.list) if (!act.leads || act.clip.goals === undefined) act.ends = Math.min(act.ends, now + act.goes);
    return this.add({
      name: 'put_in_basket', clip, mask: 'upper', times: [start, at, at + (clip.frames - 1 - drop) / s.fps], frames: [0, drop, clip.frames - 1], loops: false,
      comes: 0.26, goes: 0.3, ends: at + (clip.frames - 1 - drop) / s.fps, target: null, hand: 'give', at, leads: false,
    });
  }

  /** The purse comes out, coins are looked for, and the hand goes to the tray. */
  private pay(start: number, long: number, target: Point | null, now: number, s: Situation): Act {
    const clip = s.clips.pay as Clip;
    const coins = clip.marks?.find(([, what]) => what === 'coins')?.[0] ?? 56;
    const lasts = Number.isFinite(long) ? long : (clip.frames - 1) / s.fps;
    const at = start + (lasts * coins) / (clip.frames - 1);
    this.yield(now, 0.25);
    return this.add({
      name: 'pay', clip, mask: 'upper', times: [start, at, Math.max(start + lasts, at + 0.5)], frames: [lasts < 1.2 ? 24 : 0, coins, clip.frames - 1], loops: false,
      comes: Math.min(0.35, (at - start) * 0.75), goes: 0.3, ends: Math.max(start + lasts, at + 0.5), target, hand: 'give', at, leads: false,
    });
  }

  /**
   * The right hand writes or points, until the time is over; or it takes something and goes into the pocket. Without a time it
   * points, or is held out, until something else begins. hands.ts leads it there; the clip has only where the pocket is.
   */
  private overCounter(name: 'sign' | 'point' | 'receive', start: number, long: number, target: Point, now: number, s: Situation): Act {
    const isOpen = !Number.isFinite(long) && name !== 'sign';
    const lasts = Number.isFinite(long) ? long : USUAL;
    this.yield(now, 0.25);
    return this.add({
      name, clip: s.clips.idle_pocket as Clip, mask: name === 'receive' && !isOpen ? 'right' : 'none', times: [start, start + lasts], frames: [0, 0], loops: false,
      comes: Math.min(0.3, lasts * 0.4), goes: 0.35, ends: isOpen ? Infinity : start + lasts + 0.35, target, hand: 'give',
      at: isOpen ? Infinity : start + lasts * (name === 'receive' ? TAKEN : 1), leads: false,
    });
  }

  private loop(start: number, long: number, name: string, now: number, s: Situation, comes: number): Act {
    this.yield(now, comes);
    const clip = s.clips[name] as Clip;
    // Each time from another place in the round.
    const first = Math.floor(chance(s.manner.seed, 90 + this.count) * clip.frames);
    return this.add({
      name, clip, mask: s.isLaden ? 'head' : 'upper', times: [start], frames: [first], loops: true,
      comes, goes: 0.35, ends: Number.isFinite(long) ? start + long + 0.2 : Infinity, target: null, hand: null, at: Infinity, leads: false,
    });
  }

  private once(start: number, name: string, mask: MaskName, speed: number, now: number, s: Situation): Act {
    this.yield(now, 0.25);
    const clip = s.clips[name] as Clip;
    const ends = start + (clip.frames - 1) / s.fps / speed;
    return this.add({ name, clip, mask, times: [start, ends], frames: [0, clip.frames - 1], loops: false, comes: 0.2, goes: 0.3, ends, target: null, hand: null, at: Infinity, leads: false });
  }

  /** Between two frames of its clip the forearm turns over at once. They are left out: one act brings the hand up, and the next one takes over. */
  private scratch(start: number, speed: number, now: number, s: Situation): Act {
    const act = this.once(start, 'scratch_head', 'upper', speed, now, s);
    const [last, first] = OVER_THE_EAR;
    const at = (frame: number) => start + frame / s.fps / speed;
    const isThere = at(first) + 0.1;
    this.list.splice(-1, 0, { ...act, times: [start, at(last)], frames: [0, last], ends: isThere, goes: 0.01 });
    return Object.assign(act, { times: [at(last - 2), at(first), act.ends], frames: [first, first, act.clip.frames - 1], comes: isThere - at(last - 2) });
  }

  /** Down on a knee, for as long as it takes. */
  private kneel(start: number, long: number, now: number, s: Situation): Act {
    const clip = s.clips.reach_low as Clip;
    const down = clip.goals?.[0]?.frames[1] ?? 31;
    const stays = start + Math.max(1, Number.isFinite(long) ? long - 0.9 : 1);
    this.yield(now, 0.25);
    const act: Act = {
      name: 'kneel', clip, mask: 'all', times: [start, start + down / s.fps, stays, stays + (clip.frames - 40) / s.fps], frames: [0, down - 5, down - 5, clip.frames - 1], loops: false,
      comes: 0.2, goes: 0.3, ends: Number.isFinite(long) ? stays + (clip.frames - 40) / s.fps : Infinity, target: null, hand: null, at: Infinity, leads: true,
    };
    if (act.ends === Infinity) {
      act.times.length = 2;
      act.frames.length = 2;
    }
    return this.add(act);
  }

  /** Whoever knelt for as long as it took gets up. */
  private rise(now: number, fps: number): void {
    for (const act of this.list) {
      if (act.name !== 'kneel' || act.ends !== Infinity) continue;
      const long = (act.clip.frames - 40) / fps;
      act.times = [act.times[0] as number, now, now + long];
      act.frames = [0, act.frames[1] as number, act.clip.frames - 1];
      act.ends = now + long;
    }
  }
}

/**
 * Looks at everybody while a game is lived, and measures what a pair of eyes would stumble over: a foot
 * that slides, somebody who stands in a bench or in somebody else, and somebody who waits for nothing.
 */
import { Vector3 } from 'three';
import { ACTS } from '../../src/content/story/acts.ts';
import type { PersonId } from '../../src/sim/index.ts';
import type { Asked } from '../../src/world/scenes/cast/performer.ts';
import { under } from '../../src/world/scenes/cast/lanes.ts';
import type { Side } from '../../src/world/people/puppet-rig.ts';
import { SIDES } from '../../src/world/people/puppet-rig.ts';
import type { Stage } from '../../tools/story/stage.ts';
import { boneAt } from '../puppet/people.ts';
import { Bare } from './bare.ts';
import { POSE } from './bare.ts';

/** Metres that a sole may give, and that two people keep between their middles. */
const SLIDES = 0.006;
const SINKS = 0.02;
const APART = 0.42;
/** And who squeezes past whom. */
const PAST = 0.34;
/** Half a shoulder: whoever leans against something is close to it. */
const SLIM = 0.13;
const TOUCHES: ReadonlySet<string> = new Set(['leans', 'gets_in', 'gets_out', 'looks_into', 'sits', 'pushes']);
/** In a doorway over there nobody sees where somebody comes from. */
const DOORS = 20.3;
/** Seconds: a shoulder that brushes another one is no accident yet, and nobody is on the way for longer than that. */
const BRUSH = 0.6;
const WAY = 9;
const SPEECHLESS = 20;
/** Her father stands where a car has its back seat, or its wheel, until he can sit in one (task 1.30e: this goes then). */
const later = (asked: Asked | null): boolean => asked?.at === 'back seat' || asked?.does === 'father.wheel';
/** Half a car, and half of somebody seen from the side. */
const CAR = [0.8 + 0.2, 2.03 + 0.15] as const;

export interface Wrong {
  /** Seconds of play. */
  readonly at: number;
  readonly who: string;
  readonly what: string;
  readonly much: number;
}

interface Known {
  readonly carries: Record<Side, Vector3 | null>;
  rides: boolean;
  readonly stood: Vector3;
  /** Seconds that something has lasted. */
  lasts: Map<string, number>;
  since: number;
  readonly last: Vector3;
  /** Where he would be a step further on. */
  readonly next: Vector3;
  seen: boolean;
}

export class Watch {
  readonly bare: Bare;
  readonly wrong: Wrong[] = [];
  /** How often everybody did what. */
  readonly did = new Map<string, number>();
  poses = 0;
  readonly #known = new Map<PersonId, Known>();
  #since = -1;
  #waited = 0;

  static async on(stage: Stage): Promise<Watch> {
    return new Watch(await Bare.on(stage));
  }

  private constructor(bare: Bare) {
    this.bare = bare;
    bare.onPose = () => this.#looks();
  }

  #says(who: string, what: string, much: number): void {
    const { now } = this.bare.stage.director.story;
    const before = this.wrong.findLast((one) => one.who === who && one.what === what);
    // The same thing for a while is one thing, as bad as its worst moment.
    if (before !== undefined && now - before.at < 4) {
      if (much > before.much) this.wrong[this.wrong.indexOf(before)] = { ...before, much, at: now };
    } else this.wrong.push({ at: now, who, what, much });
  }

  #lasts(known: Known, what: string, is: boolean, most: number): number {
    const lasts = is ? (known.lasts.get(what) ?? 0) + POSE : 0;
    known.lasts.set(what, lasts);
    return lasts > most ? lasts : 0;
  }

  #looks(): void {
    const { bare } = this;
    this.poses++;
    const p = new Vector3();
    for (const [who, { person, plays, leaves }] of bare.troupe.all) {
      const { puppet } = person;
      const { moves } = puppet;
      const { asked, stage, rides } = plays.now;
      const doing = `${asked?.does ?? 'nothing'} @${asked?.at} ${stage}${person.doing.length > 0 ? ` (${person.doing.join()})` : ''}`;
      let known = this.#known.get(who);
      if (known === undefined || !known.seen) {
        this.#known.set(who, known = { carries: { r: null, l: null }, rides, lasts: new Map(), since: -1, stood: moves.root.clone(), last: moves.root.clone(), next: moves.root.clone(), seen: true });
        if (bare.stage.director.facts.open && !rides && bare.sees(moves.root.clone().setY(1.2)) && moves.root.z < DOORS && this.poses > 3) this.#says(who, `is there from one moment to the next, ${doing}`, 0);
      }
      const key = `${asked?.does}`;
      if (stage === 'does' && plays.now.time < POSE * 1.5) this.did.set(key, (this.did.get(key) ?? 0) + 1);
      if (!Number.isFinite(moves.root.x + boneAt(puppet, 'head').y)) this.#says(who, `is nowhere, ${doing}`, 1);
      if (!moves.sits && !rides && flat(known.last, moves.root) > 0.35) this.#says(who, `jumps, ${doing}`, flat(known.last, moves.root));
      known.next.copy(moves.root).multiplyScalar(2).sub(known.last);
      known.last.copy(moves.root);
      known.rides = rides;
      for (const side of SIDES) {
        const foot = moves.feet[side];
        const ball = boneAt(puppet, `toe_${side}`);
        const was = known.carries[side];
        if (!foot.planted || foot.pitch < 0 || moves.seated > 0.05 || rides) known.carries[side] = null;
        else if (was === null) known.carries[side] = ball;
        else if (flat(ball, was) > SLIDES) this.#says(who, `a foot slides, ${doing}`, flat(ball, was));
        if (moves.seated < 0.05 && !rides && ball.y < -SINKS) this.#says(who, `sinks, ${doing}`, -ball.y);
      }
      if (later(asked)) continue;
      if (moves.sits || rides) continue;
      const car = bare.car(who);
      if (car?.rolls === true && !person.doing.some((clip) => clip === 'pushes' || clip === 'gets_in' || clip === 'gets_out')) {
        const { x, z } = p.setFromMatrixPosition(car.at);
        if (under({ x, z, turn: 0 }, moves.root, ...CAR)) this.#says(who, `is driven over, ${doing}`, CAR[0] - Math.abs(moves.root.x - x));
      }
      const inside = bare.ways.fits(moves.root.x, moves.root.z, SLIM);
      // Whoever leans on something, or is half in a car, touches it.
      const touches = person.doing.some((clip) => TOUCHES.has(clip));
      const stuck = this.#lasts(known, 'in', !inside && person.still && !touches, BRUSH);
      if (stuck > 0) this.#says(who, `stands in something, ${doing}`, stuck);
      for (const [other, { person: { puppet: { moves: theirs }, still }, plays: { now: { asked: wants } } }] of bare.troupe.all) {
        if (other <= who || theirs.sits || later(wants)) continue;
        const both = this.#lasts(known, other, flat(moves.root, theirs.root) < (still && person.still ? APART : PAST), BRUSH);
        if (both > 0) this.#says(who, `stands in ${other}, ${doing}`, both);
      }
      const close = this.#lasts(known, 'you', bare.you.y > 1 && flat(moves.root, bare.you) < APART, BRUSH);
      if (close > 0) this.#says(who, `stands in you, ${doing}`, close);
      if (known.since !== asked?.since) [known.since, known.lasts] = [asked?.since ?? -1, new Map()];
      const far = this.#lasts(known, 'way', stage === 'goes' && flat(known.stood, moves.root) < 0.25, WAY);
      if (flat(known.stood, moves.root) > 0.25) known.stood.copy(moves.root);
      if (far > 0) this.#says(who, `is on the way and doesn't get on, ${doing}`, far);
      const gone = this.#lasts(known, 'gone', leaves || asked?.at === 'away', 60);
      if (gone > 0) this.#says(who, `goes and never gets away, ${doing}`, gone);
      p.copy(moves.root);
    }
    for (const [who, known] of this.#known) if (!bare.troupe.all.has(who)) {
      if (known.seen && !known.rides && bare.stage.director.facts.open && bare.sees(known.next.clone().setY(1.2)) && known.last.z < DOORS) this.#says(who, 'is gone from one moment to the next', 0);
      known.seen = false;
    }
    const speech = bare.stage.director.story.mouth.now;
    if (speech === null || speech.since !== this.#since) [this.#since, this.#waited] = [speech?.since ?? -1, 0];
    const says = speech === null ? null : bare.troupe.all.get(speech.who)?.plays.now.says ?? null;
    if (speech !== null && (says === null || says.since !== speech.since)) this.#waited += POSE;
    if (this.#waited > SPEECHLESS) this.#says(speech!.who, `never gets to say "${speech!.bubbles[0]}"`, this.#waited);
  }

  /** What there is to say about it, the worst first. */
  report(): string[] {
    return this.wrong.map(({ at, who, what, much }) => `${at.toFixed(1).padStart(7)} ${who} ${what}: ${much.toFixed(3)}`);
  }
}

const flat = (a: Vector3, b: Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Acts that were asked for and whose movement is one of ours. */
export const isMoved = (does: keyof typeof ACTS): boolean => ACTS[does].like !== 'world';

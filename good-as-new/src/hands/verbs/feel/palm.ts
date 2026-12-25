/**
 * A flat hand on whatever there is. Cold iron it lies on. Warm iron it trusts slowly. What is too hot it
 * doesn't get to: the heat stops it on the way, further off the hotter it is, and there it feels what blows.
 * It trembles with what trembles, and what is wet or greasy it has on its skin afterwards, and looks at it.
 */
import { Vector3 } from 'three';
import type { SlotId } from '../../../sim/index.ts';
import type { PullReport } from '../../../input/gestures/types.ts';
import { Wobble, clamp, soft } from '../../ease.ts';
import { FLAT, PALM } from '../../holds.ts';
import type { Goal } from '../../job.ts';
import type { Side } from '../../limb.ts';
import type { SkinPlace } from '../../skin.ts';
import { AHEAD, RIGHT, STAND } from '../../stand.ts';
import type { Work } from '../../work.ts';
import { HOT, Hurt, bears } from '../hurt.ts';
import { Arm } from './arm.ts';
import type { Ask } from './ask.ts';
import { Held } from './held.ts';

type Stuff = Parameters<Work['foley']['knock']>[0];

const UP = new Vector3(0, 1, 0);
/** Metres above it where it waits, and seconds it takes from there down. */
const WAITS = 0.045;
const FALLS = 0.2;
const STAYS = 0.55;
/** From so many degrees on air alone tells enough, and how far off a hand stops then: a hand's breadth at the most. */
const GLOWS = { from: 100, to: 260, near: 0.02, far: 0.085 } as const;
/** Metres a puff of gas throws a palm up that hangs over it, at the hardest there is, and how long it lasts, in turns of the cam. */
const THROWS = 0.026;
const PUFF = 0.11;
/** Seconds one looks at a hand that has come back wet. */
const LOOKS = 0.75;
/** Something is on it from here on. */
const ON_SKIN = { water: 0.15, oil: 0.32 } as const;
const PLACES: readonly SkinPlace[] = ['palm', 'index', 'middle', 'ring', 'little'];

export class OnSurface extends Held {
  readonly side: Side;
  readonly #ask: Ask;
  readonly #slot: SlotId;
  readonly #at: Vector3;
  readonly #stuff: Stuff;
  readonly #arm: Arm;
  readonly #blown = new Wobble();
  #high = WAITS;
  #landed = false;
  #told = false;
  #slides = new Vector3();
  /** Seconds it has been looked at, or null. */
  #looks: number | null = null;
  #jerk = 0;
  /** Seconds since it is as near as it gets. */
  #time = 0;

  constructor(work: Work, ask: Ask, slot: SlotId, at: Vector3, stuff: Stuff) {
    super(work);
    [this.#ask, this.#slot, this.#at, this.#stuff] = [ask, slot, at.clone(), stuff];
    this.#arm = Arm.either(work, at, PALM, UP.clone().addScaledVector(AHEAD, -0.5).normalize());
    this.side = this.#arm.side;
  }

  override pulled({ moved }: PullReport): void {
    // It may be drawn a little over the thing, but not off it.
    if (moved !== null) this.#slides.copy(moved).addScaledVector(this.#arm.back, -moved.dot(this.#arm.back)).clampLength(0, 0.03);
  }

  #put(into: Goal, away: number, closed: number, where: string): void {
    this.#arm.put(into, this.#at.clone().add(this.#slides).addScaledVector(this.#arm.back, away), { hold: FLAT, closed, where });
  }

  waits(into: Goal): void {
    this.#put(into, WAITS, 0.5, `palm ${this.#slot}`);
  }

  protected near(into: Goal, back: boolean): void {
    this.#put(into, WAITS, back ? 0.4 : 0.6, back ? 'leaves palm' : 'hold palm');
  }

  protected feel(dt: number, into: Goal): boolean {
    const { work } = this;
    if (this.#looks !== null) return this.#look(dt, into);
    const { hand } = work.limbs[this.side];
    const { degrees, puffs } = this.#ask.heat(this.#slot);
    // Heat is felt before anything is touched, and slows a hand down.
    const glow = clamp((degrees - GLOWS.from) / (GLOWS.to - GLOWS.from), 0, 1);
    const stops = Math.max(degrees > GLOWS.from ? GLOWS.near + (GLOWS.far - GLOWS.near) * glow : 0, puffs > 0.03 ? 0.028 : 0);
    const care = clamp((degrees - HOT.warm) / (HOT.burns - HOT.warm), 0, 1);
    hand.wary = this.#landed ? 0.35 * care : care;
    const pace = (WAITS / FALLS) * (1 - 0.72 * care);
    this.#high = this.#high > stops ? Math.max(stops, this.#high - pace * dt) : this.#high + (stops - this.#high) * (1 - Math.exp(-dt * 6));
    const hangs = stops > 0;
    const blown = this.#blow(dt, puffs);
    if (!this.#landed && !hangs && this.#high === 0) {
      this.#landed = true;
      this.#time = 0;
      work.foley.knock(this.#stuff, 0.13, this.#at.toArray());
      if (degrees >= HOT.burns) {
        this.#tell();
        work.start(new Hurt(work, this.side, 'burnt', this.#arm.back, 'middle'));
        return true;
      }
    }
    if (this.#landed || hangs) this.#time += dt;
    this.#put(into, this.#high + blown, hangs ? 0.35 : 0.6 + 0.4 * soft(this.#time / 0.15), 'hold palm');
    if (hangs) {
      // The hotter the air, the less a hand keeps still in it.
      const t = work.time;
      into.at.addScaledVector(this.#arm.fore, 0.004 * (0.4 + glow) * Math.sin(t * 5.1)).addScaledVector(UP, 0.003 * (0.4 + glow) * Math.sin(t * 7.3));
    } else if (this.#landed) this.#trembles(dt, into);
    // In hot air it can stay for as long as it likes. On hot iron it can't.
    const most = hangs ? Infinity : bears(degrees);
    if (this.#time < Math.min(hangs ? 1.1 : STAYS, most)) return false;
    this.#tell();
    if (this.#time >= most) this.down = false;
    return this.#wet();
  }

  /** Each stroke of the hole throws the palm up, and it falls back before the next. */
  #blow(dt: number, puffs: number): number {
    const { now, rules: { spec: { engine } } } = this.#ask;
    let push = 0;
    if (puffs > 0.03) {
      now.engine.gap.forEach((wide, i) => {
        // It breathes out half a turn after it has fired.
        const since = (((now.crank - engine.cylinders[i]!.fires - 0.5) % 2) + 2) % 2 / 2;
        if (since < PUFF) push += Math.sqrt(wide) * Math.sin((since / PUFF) * Math.PI);
      });
    }
    const near = clamp(1.4 - this.#high / 0.05, 0.25, 1);
    if (push > 0.05) this.work.foley.air.hiss(0.25 * push * near, 4, this.#at.toArray());
    return this.#blown.step(dt, push * THROWS * near, 9, 0.5);
  }

  #trembles(dt: number, into: Goal): void {
    const { work } = this;
    const { buzz, gritty } = this.#ask.buzz(this.#slot);
    const t = work.time * Math.PI * 2;
    // What runs smoothly hums under the palm. Balls that fall into pits come through one by one.
    const chance = Math.abs(Math.sin(work.time * 791.3) * 43758.5453) % 1;
    if (gritty > 0.06 && chance < dt * (6 + 26 * gritty)) {
      this.#jerk = 0.6 + 0.4 * chance;
      work.foley.knock('iron', 0.05 + 0.16 * gritty, this.#at.toArray());
    }
    this.#jerk *= Math.exp(-dt * 26);
    into.at.addScaledVector(this.#arm.back, 0.0018 * clamp(buzz, 0, 1) * (0.7 + 0.3 * Math.sin(t * 21.7)) * Math.sin(t * 13.9) + 0.0045 * Math.sqrt(gritty) * this.#jerk);
  }

  #tell(): void {
    if (this.#told) return;
    this.#told = true;
    this.#ask.did({ kind: this.#ask.turns ? 'buzz' : 'heat', slot: this.#slot });
    this.work.note('felt', this.#slot);
  }

  /** Whether that was all. With something on the skin one looks at it first. */
  #wet(): boolean {
    if (!this.#landed || this.down) return true;
    const { water, oil } = this.#ask.wet(this.#slot);
    if (water < ON_SKIN.water && oil < ON_SKIN.oil) return true;
    const { hand } = this.work.limbs[this.side];
    if (water >= ON_SKIN.water) hand.wear.wet = Math.max(hand.wear.wet, clamp(0.4 + 0.6 * water, 0, 1));
    if (oil >= ON_SKIN.oil) for (const place of PLACES) hand.wear.oil[place] = Math.max(hand.wear.oil[place], clamp(1.1 * oil, 0, 1));
    this.#looks = 0;
    if (water >= ON_SKIN.water) this.work.foley.liquid.drip(4, 'tin', this.#at.toArray());
    return false;
  }

  /** Up before the eyes, and it shines or it doesn't. */
  #look(dt: number, into: Goal): boolean {
    this.#looks! += dt;
    const out = this.side === 'right' ? 1 : -1;
    into.at.set(...STAND.at).addScaledVector(AHEAD, 0.52).addScaledVector(RIGHT, 0.13 * out).addScaledVector(UP, -0.05);
    into.out.copy(AHEAD).addScaledVector(UP, 0.35).addScaledVector(RIGHT, 0.15 * out).normalize();
    into.along.copy(into.out).cross(UP).normalize().multiplyScalar(-out);
    into.along.addScaledVector(into.out, -into.along.dot(into.out)).normalize();
    // It turns a little, so that the light runs over it, and thumb and fingers rub what they have.
    into.out.applyAxisAngle(into.along, 0.16 * Math.sin(this.#looks! * 7));
    Object.assign(into, { hold: FLAT, closed: 0.6 + 0.4 * Math.sin(this.#looks! * 17), elbow: 10, where: 'looks at hand' });
    return this.#looks! > LOOKS;
  }

  override leave(): void {
    this.work.limbs[this.side].hand.wary = 0;
  }
}

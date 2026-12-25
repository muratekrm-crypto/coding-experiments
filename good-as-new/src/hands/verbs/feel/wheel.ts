/**
 * Two fingers on the rim of something that sits on a bearing. Without its belt it goes round with them, and
 * on by itself after a push. With the belt on it can't, and there is only one thing left to ask it: whether it
 * rocks. Which of the two it is, the hand's way over the rim says.
 */
import { Vector3 } from 'three';
import type { PullReport } from '../../../input/gestures/types.ts';
import type { SlotId } from '../../../sim/index.ts';
import { Wobble, clamp, soft } from '../../ease.ts';
import type { Goal } from '../../job.ts';
import type { Side } from '../../limb.ts';
import { AHEAD } from '../../stand.ts';
import type { Work } from '../../work.ts';
import { Arm } from './arm.ts';
import type { Ask } from './ask.ts';
import { Bearing, PUSH } from './bearing.ts';
import type { Shaft } from './bearing.ts';
import { Held } from './held.ts';
import type { OnTop } from './on-top.ts';
import { TWO, TWO_TIPS } from './poses.ts';
import { strains } from './strains.ts';

/** Metres of mouse after which it is clear which way somebody means. */
const MEANS = 0.006;
/** Radians round the rim a hand can take it before the fingers slip off. */
const REACHES = 1.15;
/** Metres in front of the rim where the fingers wait. */
const WAITS = 0.024;
/** Metres of mouse for as hard as a wheel is rocked, and how much further than in the bearing it goes at the rim, for the eye. */
const ROCKS = 0.022;
const SHOWN = 3;
/** Swings a second in which it gets from one side of its play to the other. */
const FALLS = 9;
/** Seconds a push of its own takes, for whoever only clicks, and how far it goes. */
const PUSHES = { long: 0.16, far: 0.75 } as const;
/** Seconds the fingers stay to feel whether it still turns. */
const LISTENS = 0.35;

const UP = new Vector3(0, 1, 0);

/** Every wheel that somebody has pushed. They turn on when the hand is elsewhere. */
export class Wheels {
  readonly #work: Work;
  readonly #ask: Ask;
  readonly #top: OnTop;
  readonly #all = new Map<SlotId, { readonly bearing: Bearing; shaft: Shaft }>();
  /** Those that have been spun since the belt came off. The next push is the same look at them. */
  readonly #spun = new Set<SlotId>();

  constructor(work: Work, ask: Ask, top: OnTop) {
    [this.#work, this.#ask, this.#top] = [work, ask, top];
  }

  of(slot: SlotId): Bearing {
    let one = this.#all.get(slot);
    if (one === undefined) this.#all.set(slot, (one = { bearing: new Bearing(), shaft: { rough: 0, coasts: 5 } }));
    return one.bearing;
  }

  spun(slot: SlotId): void {
    this.#ask.did({ kind: 'spin', slot }, this.#spun.has(slot));
    this.#spun.add(slot);
  }

  /** The belt is on them: whatever comes after it has been off again is a new look. */
  belted(): void {
    this.#spun.clear();
  }

  /** Reads anew what kind of a bearing it is. */
  shaft(slot: SlotId): Shaft {
    const bearing = this.of(slot);
    const { rough, coasts } = this.#ask.spin(slot);
    const shaft = { rough, coasts };
    this.#all.set(slot, { bearing, shaft });
    return shaft;
  }

  clear(): void {
    this.#all.clear();
    this.#spun.clear();
  }

  step(dt: number): void {
    for (const [slot, { bearing, shaft }] of this.#all) {
      // The belt is back on, or the engine turns it.
      if (this.#ask.turns || this.#ask.rules.part('belt').fitted) {
        bearing.let(0);
        continue;
      }
      bearing.step(dt, shaft);
      this.#top.turned.set(slot, bearing.angle);
      this.sounds(slot, bearing);
    }
  }

  sounds(slot: SlotId, { ticks }: Bearing): void {
    if (ticks.length === 0) return;
    const at = this.#top.wheel(slot)?.at.toArray();
    // The thin shell of the one rings, the wet iron of the other doesn't.
    for (const hard of ticks) this.#work.foley.knock(slot === 'alternator' ? 'steel' : 'iron', 0.06 + 0.42 * hard, at);
  }
}

export class OnWheel extends Held {
  readonly side: Side;
  readonly #ask: Ask;
  readonly #top: OnTop;
  readonly #wheels: Wheels;
  readonly #slot: SlotId;
  readonly #bearing: Bearing;
  readonly #arm: Arm;
  readonly #at: Vector3;
  readonly #middle: Vector3;
  readonly #axis: Vector3;
  /** From the middle to the fingers, and the way the rim goes there. */
  readonly #out: Vector3;
  readonly #round: Vector3;
  readonly #r: number;
  readonly #belted: boolean;
  #from = 0;
  #means: 'spin' | 'rock' | null = null;
  #moved = new Vector3();
  #shaft: Shaft | null = null;
  #mm = 0;
  readonly #tilt = new Wobble();
  #side = 0;
  /** Seconds since the fingers have left the rim. */
  #off: number | null = null;
  #pushed = 0;

  constructor(work: Work, ask: Ask, top: OnTop, wheels: Wheels, slot: SlotId, at: Vector3) {
    super(work);
    [this.#ask, this.#top, this.#wheels, this.#slot] = [ask, top, wheels, slot];
    this.#bearing = wheels.of(slot);
    this.#belted = ask.rules.part('belt').fitted;
    if (this.#belted) wheels.belted();
    const { at: middle, axis } = top.wheel(slot)!;
    [this.#middle, this.#axis] = [middle, axis];
    const out = at.clone().sub(middle);
    out.addScaledVector(axis, -out.dot(axis));
    this.#r = Math.max(0.02, out.length());
    this.#out = out.normalize();
    this.#round = axis.clone().cross(this.#out);
    // The back of the hand faces the player, and a little the way out from the middle.
    this.#arm = Arm.either(work, at, TWO_TIPS, AHEAD.clone().negate().addScaledVector(UP, 0.55).addScaledVector(this.#out, 0.25).normalize());
    this.side = this.#arm.side;
    this.#at = at.clone();
  }

  override pulled({ moved }: PullReport): void {
    if (moved === null) return;
    this.#moved.copy(moved);
    if (this.#means !== null || moved.length() < MEANS) return;
    this.#means = this.#belted || Math.abs(moved.dot(this.#out)) > 1.3 * Math.abs(moved.dot(this.#round)) ? 'rock' : 'spin';
  }

  /** Where on the rim the fingers are, so many radians on. */
  #rim(angle: number, away = 0): Vector3 {
    const radius = this.#out.clone().multiplyScalar(this.#r).applyAxisAngle(this.#axis, angle);
    const deep = this.#at.clone().sub(this.#middle).dot(this.#axis);
    return this.#middle.clone().add(radius).addScaledVector(this.#axis, deep).addScaledVector(this.#arm.back, away);
  }

  protected near(into: Goal, back: boolean): void {
    const angle = back ? clamp(this.#bearing.angle - this.#from, -REACHES, REACHES) : 0;
    this.#arm.put(into, this.#rim(back ? angle * 0.6 : 0, back ? WAITS : 0), { hold: TWO, closed: back ? 0.4 : 0.9, where: back ? 'leaves wheel' : 'hold wheel' });
  }

  waits(into: Goal): void {
    this.#arm.put(into, this.#rim(0, WAITS), { hold: TWO, closed: 0.6, where: `wheel ${this.#slot}` });
  }

  protected feel(dt: number, into: Goal): boolean {
    const { work } = this;
    if (this.#shaft === null) {
      this.#shaft = this.#wheels.shaft(this.#slot);
      this.#mm = this.#ask.play(this.#slot).mm;
      this.#from = this.#bearing.angle;
      work.foley.knock(this.#slot === 'alternator' ? 'steel' : 'iron', 0.09, this.#at.toArray());
    }
    if (this.#means === 'rock' || (this.#belted && this.#means === null)) return this.#rock(dt, into);
    return this.#spin(dt, into, this.#shaft);
  }

  // ---- Round --------------------------------------------------------------------------------------

  #spin(dt: number, into: Goal, shaft: Shaft): boolean {
    const bearing = this.#bearing;
    if (this.#off !== null) {
      // The fingers hang in the air beside it, and wait whether it comes to rest.
      this.#off += dt;
      const angle = clamp(bearing.angle - this.#from, -REACHES, REACHES);
      this.#arm.put(into, this.#rim(angle, WAITS * soft(this.#off / 0.12)), { hold: TWO, closed: 0.45, where: 'hold wheel' });
      return this.#off > LISTENS;
    }
    let wants = this.#moved.dot(this.#round) / this.#r;
    const alone = !this.down && this.#means === null;
    if (alone) {
      // Nobody has said how: a push, as one gives it without thinking.
      this.#pushed += dt;
      wants = PUSHES.far * soft(Math.min(1, this.#pushed / PUSHES.long));
    }
    const slips = Math.abs(wants) > REACHES;
    bearing.drive(dt, this.#from + clamp(wants, -REACHES, REACHES), shaft);
    this.#wheels.sounds(this.#slot, bearing);
    this.#top.turned.set(this.#slot, bearing.angle);
    // The hand goes where the rim goes, and not where the mouse is: that is all there is to feel.
    const jerk = bearing.ticks.reduce((sum, hard) => sum + hard, 0);
    this.#arm.put(into, this.#rim(bearing.angle - this.#from, 0.0025 * jerk), { hold: TWO, closed: 0.9 + 0.1 * clamp(Math.abs(bearing.strain) * 3, 0, 1), where: 'hold wheel' });
    strains(this.work, this.side, clamp(Math.abs(bearing.strain) * 2.2, 0, 0.8));
    if (slips || (alone && this.#pushed >= PUSHES.long) || (!this.down && !alone)) {
      bearing.let(alone ? PUSH : bearing.rate);
      this.#off = 0;
      this.#wheels.spun(this.#slot);
      this.work.note('spun', this.#slot);
    }
    return false;
  }

  // ---- To and fro ---------------------------------------------------------------------------------

  #rock(dt: number, into: Goal): boolean {
    const { work } = this;
    // Whichever way the mouse goes most: up is away, and so is out from the middle.
    const [up, out] = [this.#moved.dot(UP), this.#moved.dot(this.#out)];
    let force = clamp((Math.abs(up) > Math.abs(out) ? up : out) / ROCKS, -1, 1);
    // Who only holds it gets it rocked once to and once fro.
    if (this.#means === null) force = Math.sin(Math.min(1, this.on / 0.42) * Math.PI * 2);
    const play = (this.#mm * SHOWN) / 1000;
    const wants = Math.abs(force) < 0.12 ? this.#side * 0.6 : Math.sign(force);
    const before = this.#tilt.value;
    this.#tilt.step(dt, wants, FALLS, 0.75);
    const at = clamp(this.#tilt.value, -1, 1);
    const side = Math.abs(at) > 0.94 ? Math.sign(at) : 0;
    if (side !== 0 && side !== this.#side) {
      const hit = clamp(Math.abs(this.#tilt.value - before) / dt / 40, 0.2, 1);
      // Metal on metal at the end of the way, and nothing at all if there is none.
      if (play > 6e-4) work.foley.knock(this.#slot === 'alternator' ? 'steel' : 'iron', clamp(0.12 + 0.05 * this.#mm, 0, 0.5) * hit, this.#middle.toArray());
      this.#side = side;
    }
    this.#top.tilt(this.#slot, this.#round, (-at * play) / this.#r);
    // What has no play is as if it were one with the engine, and that moves a hair.
    const firm = 1 - clamp(play / 0.004, 0, 1);
    work.strain(this.#axis.clone().multiplyScalar(-0.35 * force * firm));
    strains(work, this.side, 0.75 * Math.abs(force) * firm);
    const rim = this.#rim(0).addScaledVector(this.#axis, at * play);
    const t = work.time * Math.PI * 2;
    rim.addScaledVector(this.#round, 0.0006 * firm * Math.abs(force) * Math.sin(t * 10.7));
    this.#arm.put(into, rim, { hold: TWO, closed: 1, where: 'hold wheel' });
    return this.on > 0.44;
  }

  override leave(): void {
    this.#top.tilt(this.#slot, null);
    if (this.#shaft !== null && this.#off === null) {
      if (!this.#belted) this.#bearing.let(this.#means === 'rock' ? 0 : this.#bearing.rate);
      if (this.#means !== 'spin') {
        this.#ask.did({ kind: 'play', slot: this.#slot });
        this.work.note('rocked', this.#slot);
      }
    }
  }
}

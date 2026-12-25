/** A finger that stays on something: it shuts a thin pipe, or keeps a sheet of tin still. The machine hears of it at once, and again when it goes. */
import { Vector3 } from 'three';
import type { SlotId } from '../../../sim/index.ts';
import { Wobble, clamp, soft } from '../../ease.ts';
import type { Hold } from '../../holds.ts';
import type { Goal } from '../../job.ts';
import type { Side } from '../../limb.ts';
import type { Work } from '../../work.ts';
import { HOT, Hurt, bears } from '../hurt.ts';
import { Arm } from './arm.ts';
import type { Ask } from './ask.ts';
import { Held } from './held.ts';
import type { OnTop } from './on-top.ts';

/** Seconds a finger lies lightly before it presses. In that time it feels what it is about to stop. */
const LIGHT = 0.16;
const PRESSES = 0.14;
const STAYS = 0.45;
const WAITS = 0.024;
/** Metres a sheet gives that only hangs on its screws. Three times what it is, for the eye. */
const GIVES = 0.009;
/** Swings a second in which it goes down and comes up again. */
const SPRINGS = 11;

export interface OnWhat {
  readonly slot: SlotId;
  readonly at: Vector3;
  readonly part: Vector3;
  readonly back: Vector3;
  readonly hold: Hold;
  /** For something thin that runs this way: a hand may come to it from any side. */
  readonly round?: Vector3;
  /** Which way across it a tremble goes. */
  readonly across: Vector3;
  readonly sounds: 'rubber' | 'sheet';
}

export class Fingertip extends Held {
  readonly side: Side;
  readonly #ask: Ask;
  readonly #top: OnTop;
  readonly #what: OnWhat;
  readonly #arm: Arm;
  readonly #down = new Wobble();
  #touched = false;
  #shut = false;
  /** How much it buzzed when the finger came. */
  #buzz = 0;
  /** Metres that it gives under the finger, and whether it has come up against what is behind it. */
  #gives = 0;
  #sits = false;

  constructor(work: Work, ask: Ask, top: OnTop, what: OnWhat) {
    super(work);
    [this.#ask, this.#top, this.#what] = [ask, top, what];
    this.#arm = Arm.either(work, what.at, what.part, what.back, what.round);
    this.side = this.#arm.side;
  }

  #put(into: Goal, away: number, closed: number, where: string): void {
    const { at, hold } = this.#what;
    this.#arm.put(into, at.clone().addScaledVector(this.#arm.back, away), { hold, closed, where });
  }

  waits(into: Goal): void {
    this.#put(into, WAITS, 0.2, `finger ${this.#what.slot}`);
  }

  protected near(into: Goal, back: boolean): void {
    this.#put(into, back ? WAITS : 0, back ? 0.15 : 0.45, back ? 'leaves finger' : 'hold finger');
  }

  protected feel(dt: number, into: Goal): boolean {
    const { work } = this;
    const { slot, at, across, sounds } = this.#what;
    if (!this.#touched) {
      this.#touched = true;
      this.#buzz = this.#ask.buzz(slot).buzz + this.#rattles(slot);
      this.#gives = sounds === 'sheet' ? GIVES * this.#ask.slack(slot) : 0;
      work.foley.knock(sounds, sounds === 'rubber' ? 0.14 : 0.1, at.toArray());
      const { degrees } = this.#ask.heat(slot);
      if (degrees >= HOT.burns) {
        work.start(new Hurt(work, this.side, 'burnt', this.#arm.back));
        return true;
      }
    }
    const press = soft((this.on - LIGHT) / PRESSES);
    if (!this.#shut && press > 0.5) {
      this.#shut = true;
      this.#ask.finger(slot);
      work.note('holds', slot);
    }
    // A sheet that hangs loose goes down with the finger until it sits on something.
    const down = this.#gives * this.#down.step(dt, press, SPRINGS, 0.45);
    if (this.#gives > 0) this.#top.move(slot, this.#arm.back.clone().multiplyScalar(-down));
    if (!this.#sits && down > 0.95 * this.#gives && this.#gives > 0.001) {
      this.#sits = true;
      work.foley.knock('sheet', 0.1 + 24 * this.#gives, at.toArray());
    }
    this.#put(into, -0.0012 * press - down, 0.8 + 0.2 * press, 'hold finger');
    // What still shakes, shakes the finger. Pressed down it is as quiet as whatever it presses on.
    const left = this.#buzz * (1 - press) + 0.3 * this.#ask.buzz(slot).buzz * press;
    const t = work.time * Math.PI * 2;
    into.at.addScaledVector(across, 0.0019 * clamp(left, 0, 1.4) * (Math.sin(t * 23.3) + 0.7 * Math.sin(t * 17.9 + 1)));
    const { degrees } = this.#ask.heat(slot);
    if (this.on > bears(degrees)) this.draw();
    return this.on > STAYS;
  }

  /** How loud this very sheet is just now. A hand on it knows that better than an ear. */
  #rattles(slot: SlotId): number {
    const { node } = this.#ask.rules.spec.slots[slot]!;
    return this.#ask.now.noises.filter(({ kind, at }) => at === node && (kind === 'rattle' || kind === 'scrape')).reduce((most, { loud }) => Math.max(most, loud), 0);
  }

  override leave(): void {
    if (this.#gives > 0) {
      this.#top.move(this.#what.slot, null);
      if (this.#sits) this.work.foley.knock('sheet', 0.06 + 12 * this.#gives, this.#what.at.toArray());
    }
    if (!this.#shut) return;
    this.#shut = false;
    this.#ask.finger(null);
    this.work.note('lets go', this.#what.slot);
  }
}

/** What becomes wet hears of it in handfuls and not in drops: the rules needn't know about each of them. */
import type { Fluid, SlotId } from '../../../sim/index.ts';
import type { Ask, Deed } from './ask.ts';

/** Seconds between two tellings, and without a drop until all that is left over is told. */
const EVERY = 0.1;
const OVER = 0.25;
/** Seconds of a full jet until a place is as wet as it gets, and until one has got everything off it. */
const SOAKED = 0.7;
const CLEANS = 1.6;

interface Handful {
  readonly deed: (amount: number) => Deed;
  /** Whether it would still change anything. */
  readonly counts: () => boolean;
  much: number;
}

export class Soaks {
  readonly #ask: Ask;
  readonly #all = new Map<string, Handful>();
  #left = 0;
  #dry = 0;
  /** Whether this go has cost its minutes. */
  #paid = false;
  #told: string | null = null;

  constructor(ask: Ask) {
    this.#ask = ask;
  }

  /** Somebody tips it anew. */
  begins(): void {
    this.#paid = false;
    this.#told = null;
  }

  splash(slot: SlotId, much: number): void {
    const region = this.#region(slot);
    this.#add(`wet ${region}`, much / SOAKED, (amount) => ({ type: 'car.splash', region, amount }), () => (this.#ask.run.car.grime[region]?.wet ?? 1) < 0.995);
  }

  wipe(slot: SlotId, much: number): void {
    const region = this.#region(slot);
    this.#add(`clean ${region}`, much / CLEANS, (amount) => ({ type: 'car.wipe', region, care: Math.min(1, amount) }));
  }

  /** `much` of what fits in there at all. */
  pour(fluid: Fluid, much: number): void {
    this.#add(`in ${fluid}`, much, (amount) => ({ type: 'fluid.pour', fluid, amount }));
  }

  step(dt: number): void {
    this.#left -= dt;
    this.#dry += dt;
    if (this.#all.size === 0 || this.#left > 0) return;
    this.#left = EVERY;
    // While it runs one place is told and stays the one. A book in which two of them take turns is no use to anybody.
    const most = [...this.#all].sort(([a, x], [b, y]) => Number(b === this.#told) - Number(a === this.#told) || y.much - x.much);
    for (const [key, one] of this.#dry > OVER ? most : most.slice(0, 1)) {
      this.#all.delete(key);
      this.#told = key;
      if (one.counts()) this.#say(one.deed(one.much));
    }
  }

  clear(): void {
    this.#all.clear();
    this.begins();
  }

  #region(slot: SlotId): string {
    return this.#ask.run.spec.slots[slot]!.region;
  }

  #add(key: string, much: number, deed: Handful['deed'], counts: Handful['counts'] = () => true): void {
    this.#dry = 0;
    const one = this.#all.get(key);
    if (one === undefined) this.#all.set(key, { deed, counts, much });
    else one.much += much;
  }

  #say(deed: Deed): void {
    if (this.#paid) this.#ask.more(deed);
    else this.#ask.rules.act(deed);
    this.#paid = true;
  }
}

/**
 * The only way from the hands to the car: commands go in, news come out. Everything else in here asks
 * this what there is, and nobody decides alone that something comes off.
 */
import { observe, runFor, stays } from '../../sim/index.ts';
import type { Act, BoltId, BoltState, CarId, CarSpec, CarState, Command, Game, GameEvent, Grade, PartState, SlotId, Why } from '../../sim/index.ts';
import type { Machine } from '../work.ts';

/** Why something doesn't go, and what is in the way. */
export interface Stops {
  readonly on: string;
  readonly why: Why;
  readonly stops: readonly string[];
}

type Bare<A> = A extends unknown ? Omit<A, 'car' | 'by'> : never;

/** From here on fingers are enough, and a bolt holds nothing any more. The rules say so (`acts.ts`), and this only asks before it tries. */
const LOOSE = 0.15;
/** Up to here something with a slot swings by hand. */
const SWINGS = 0.5;
/** Millimetres a belt has to give before somebody walks it over the edge of a pulley. */
const WALKS = 18;
/** Whose hands these are in the ledger. */
const WHO = 'you';

export class CarRules implements Machine {
  /** Another game may take its place, with the same car in it. */
  game: Game;
  /** Which car that is. `verbs.on` says so when it is another one. */
  id: CarId;
  readonly #heard: (event: GameEvent) => void;

  /**
   * `heard` gets everything the rules say while the hands work, in order: the hands empty `game.drain()`,
   * and whoever else waits for news of this game is told by this.
   */
  constructor(game: Game, id: CarId, heard: (event: GameEvent) => void = () => {}) {
    [this.game, this.id, this.#heard] = [game, id, heard];
  }

  get car(): CarState {
    const car = this.game.state.cars[this.id];
    if (car === undefined) throw new Error(`There is no car '${this.id}'`);
    return car;
  }

  get spec(): CarSpec {
    return this.game.content.cars[this.car.model]!;
  }

  #send(command: Command): readonly GameEvent[] {
    this.game.dispatch(command);
    const news = this.game.drain();
    for (const event of news) this.#heard(event);
    return news;
  }

  /** Does it, or says why not. */
  act(act: Bare<Act>): Stops | null {
    const news = this.#send({ ...act, car: this.id, by: WHO } as Command);
    return news.find((event) => event.type === 'act.blocked') ?? null;
  }

  bolt(id: BoltId): BoltState {
    return this.car.bolts[id]!;
  }

  part(slot: SlotId): PartState {
    return this.car.parts[slot]!;
  }

  /** The part that is screwed in itself and is this bolt: a cap, a plug. It comes and goes with its thread. */
  is: (bolt: BoltId) => SlotId | null = () => null;

  /** New ones of such parts, out of their box: these go in next. */
  readonly ready = new Map<SlotId, Grade>();

  /** Turns a bolt to where it is now in the hand. */
  turn(bolt: BoltId, to: number): boolean {
    const part = this.is(bolt);
    if (part !== null && to > 0 && !this.part(part).fitted) {
      if (this.on(part, this.ready.get(part) ?? null) !== null) return false;
      this.ready.delete(part);
    }
    const own = this.bolt(bolt);
    // What has no thread left goes in the bin, and a new one comes out of the tin. So does one that somebody has lost.
    if ((own.missing || (own.stripped && own.turn < 0.1)) && to > 0) this.act({ type: 'bolt.fit', bolt });
    // The rules stop where a bolt creaks, and again where it gives. A hand feels both by itself, and has pulled on.
    while (Math.abs(this.bolt(bolt).turn - to) >= 1e-3) {
      const before = this.bolt(bolt).turn;
      if (this.act({ type: 'bolt.turn', bolt, to }) !== null) return false;
      if (this.bolt(bolt).turn === before) break;
    }
    if (part !== null && to <= 0) this.off(part);
    return true;
  }

  off(slot: SlotId): Stops | null {
    return this.act({ type: 'part.off', slot });
  }

  /** The part that lies there, or a new one of some `grade`. */
  on(slot: SlotId, grade: Grade | null = null): Stops | null {
    return this.act(grade === null ? { type: 'part.on', slot } : { type: 'part.fit', slot, grade });
  }

  /** What would keep it from coming off or going on, without trying. */
  stops(slot: SlotId): Stops | null {
    const { slots } = this.spec;
    const { behind, fixed, spins } = slots[slot]!;
    const { fitted } = this.part(slot);
    if (fixed === true) return { on: slot, why: 'never', stops: [] };
    if (spins === true && this.car.live.rpm !== 0) return { on: slot, why: 'turning', stops: [] };
    const front = behind.filter((one) => this.part(one).fitted);
    if (front.length > 0) return { on: slot, why: 'behind', stops: front };
    const tight = fitted ? this.boltsOf(slot).filter((id) => this.holds(id)) : [];
    if (tight.length > 0) return { on: slot, why: 'bolted', stops: tight };
    const taut = slot === this.spec.belt.slot ? this.#taut() : [];
    return taut.length > 0 ? { on: slot, why: 'bolted', stops: taut } : null;
  }

  /** What keeps the belt so tight that nobody gets it over the edge of a pulley, off or on. The rules would let you. */
  #taut(): readonly BoltId[] {
    const { belt: { slot, arm }, slots } = this.spec;
    if (!this.part(arm).fitted) return [];
    const holds = (slots[arm]!.frees ?? []).filter((id) => this.grip(id) > SWINGS);
    if (holds.length === 0) return [];
    const { parts } = this.car;
    const car = { ...this.car, parts: { ...parts, [slot]: { ...parts[slot]!, fitted: true } } };
    return this.#gives(car) < WALKS ? holds : [];
  }

  /** The same belt once it is on or off: whatever tightens it has swung out of its way. */
  slacken(slot: SlotId): void {
    const { belt } = this.spec;
    if (slot === belt.slot && this.part(belt.arm).fitted) this.adjust(belt.arm, 0);
  }

  boltsOf(slot: SlotId): readonly BoltId[] {
    return Object.entries(this.spec.bolts).filter(([, { holds }]) => holds.includes(slot)).map(([id]) => id);
  }

  /** From 0 to 1, how much of a bolt holds. */
  grip(id: BoltId): number {
    const { turn, stripped, missing } = this.bolt(id);
    return missing ? 0 : Math.min(1, turn) * (stripped ? 0.35 : 1);
  }

  /** What has come out of this car for something new, and how bad it was. */
  get removed(): readonly { readonly slot: SlotId; readonly bad: number }[] {
    const job = this.game.state.jobs.find(({ car, stage }) => car === this.id && stage !== 'done');
    return Object.entries(job?.removed ?? {}).map(([slot, { bad }]) => ({ slot, bad }));
  }

  /** Whether a bolt keeps in its place what it goes through. */
  holds(id: BoltId): boolean {
    return this.grip(id) > LOOSE;
  }

  /** Whether anybody could see it at all: something that covers it may still be on. */
  covered(slot: SlotId): boolean {
    return this.spec.slots[slot]!.under.some((one) => this.part(one).fitted);
  }

  adjust(slot: SlotId, to: number): Stops | null {
    return this.act({ type: 'part.adjust', slot, to });
  }

  /** The same while it still moves, so that one hears it: as often as one likes, for nothing. `held` by a hand it needs no bolts. */
  lean(slot: SlotId, to: number, held: boolean): void {
    this.#send({ type: 'car.lean', car: this.id, slot, to, held });
  }

  /** From 0 to 1, whether something stays where it is left with its bolts that tight. */
  stays(grips: readonly number[]): number {
    return stays(grips);
  }

  /** Millimetres the belt gives under a thumb. About 10 is right. */
  give(): number {
    return this.#gives(this.car);
  }

  #gives(car: CarState): number {
    const seen = observe(runFor(car, this.game.content), { kind: 'press' });
    if (seen.test !== 'press') throw new Error('The thumb was asked and something else answered');
    return seen.mm;
  }
}

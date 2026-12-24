/** The car behind the picture: the real rules, asked by name. */
import { cars } from '../content/cars/index.ts';
import { createGame, observe, runFor, stays } from '../sim/index.ts';
import type { Game, GameEvent } from '../sim/index.ts';
import type { Command } from '../sim/index.ts';
import type { Machine } from './work.ts';

const CAR = 'bench';

export class CarMachine implements Machine {
  /** Another one may take its place, with a car of the same name in it. `Hands.recall` then looks at that. */
  game: Game;
  readonly #id: string;
  /** Everything the rules said, in order. */
  readonly said: GameEvent[] = [];

  /** The car `id` of a game that is already going on. Without one, a sound car of its own for the bench. */
  constructor(game?: Game, id = CAR) {
    this.game = game ?? createGame(cars, 14);
    this.#id = id;
    if (game === undefined) this.#do({ type: 'car.arrive', car: { id, model: 'keklik', owner: 'bench', odo: 41_000 } });
  }

  /** `false` when the car says no. */
  #do(command: Command): boolean {
    this.game.dispatch(command);
    const news = this.game.drain();
    this.said.push(...news);
    return !news.some(({ type }) => type === 'act.blocked');
  }

  get #car() {
    return this.game.state.cars[this.#id]!;
  }

  bolt(id: string): { turn: number; stripped: boolean } {
    return this.#car.bolts[id]!;
  }

  part(slot: string): { fitted: boolean; adjust: number; wear: number } {
    return this.#car.parts[slot]!;
  }

  /** Turns a bolt to where it is now in the hand. */
  turn(bolt: string, to: number): boolean {
    const own = this.bolt(bolt);
    // What has no thread left goes in the bin, and a new one comes out of the tin.
    if (own.stripped && to > 0 && own.turn < 0.1) this.#do({ type: 'bolt.fit', car: this.#id, by: 'you', bolt });
    // The rules stop where a bolt creaks, and again where it gives. A hand feels both by itself, and has pulled on.
    while (Math.abs(this.bolt(bolt).turn - to) >= 1e-3) {
      const before = this.bolt(bolt).turn;
      if (!this.#do({ type: 'bolt.turn', car: this.#id, by: 'you', bolt, to })) return false;
      if (this.bolt(bolt).turn === before) break;
    }
    return true;
  }

  off(slot: string): boolean {
    return this.#do({ type: 'part.off', car: this.#id, by: 'you', slot });
  }

  on(slot: string): boolean {
    return this.#do({ type: 'part.on', car: this.#id, by: 'you', slot });
  }

  adjust(slot: string, to: number): boolean {
    return this.#do({ type: 'part.adjust', car: this.#id, by: 'you', slot, to });
  }

  /** The same while it still moves, so that one hears it: as often as one likes, for nothing. `held` by a hand it needs no bolts. */
  lean(slot: string, to: number, held: boolean): void {
    this.#do({ type: 'car.lean', car: this.#id, slot, to, held });
  }

  /** What the rules believe to be in a hand. */
  get hand(): string | null {
    return this.#car.live.hand ?? null;
  }

  /** From 0 to 1, whether something stays where it is left with its bolts that tight. */
  stays(grips: readonly number[]): number {
    return stays(grips);
  }

  /** Millimetres the belt gives under a thumb. About 10 is right. */
  give(): number {
    const seen = observe(runFor(this.#car, this.game.content), { kind: 'press' });
    if (seen.test !== 'press') throw new Error('The thumb was asked and something else answered');
    return seen.mm;
  }
}

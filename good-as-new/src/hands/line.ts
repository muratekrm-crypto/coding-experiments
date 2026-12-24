/**
 * A pull that goes on. Whoever pulls one bolt and draws on over its neighbours without letting go
 * has them do what the first one did. The first pull has a direction, so nobody has to guess
 * whether "out" or "in" is meant, however tight or tired a bolt is.
 */
import type { Vector3 } from 'three';
import type { Bolt } from './bolts.ts';
import { LINE, PULL, TURN } from './feel.ts';

export type Sense = 'undo' | 'do up';

export class Line {
  /** What the first one does. Null as long as it could be either. */
  sense: Sense | null;
  /** The cursor has left the first bolt for good. */
  going = false;
  readonly #first: Bolt;
  /** How tight that was at the press. */
  readonly #turn: number;
  /** The way that undoes it, as its handle stood then. */
  readonly #way: Vector3;
  readonly #seen: Set<Bolt>;
  readonly #lying: boolean;
  readonly #empty: boolean;
  /** When it began to be pulled the other way. */
  #turnedAt: number | null = null;
  /** Metres from the press it has been at most. */
  #most = 0;
  /** Passed while the cursor could still have been pulling. They count once it turns out it wasn't. */
  readonly #passed: Bolt[] = [];

  readonly #nips: boolean;

  /** `lying`: the first one was taken out of the dish, and that can only go in. `nips`: an old hand, whose line does the last bit, too. */
  constructor(first: Bolt, way: Vector3, lying = false, nips = false) {
    this.#first = first;
    this.#turn = first.thread.turn;
    this.#way = way;
    this.#seen = new Set([first]);
    this.sense = lying ? 'do up' : null;
    this.#lying = lying;
    this.#nips = nips && this.#turn > LINE.tight - 0.02;
    this.#empty = !first.in;
  }

  /** It began at a bolt that sat already: whoever does that up and has done it often means the last bit. */
  get nips(): boolean {
    return this.#nips;
  }

  /** `t` seconds after the press the cursor is `moved` metres from there and over that bolt. Gives the ones to be done from now on. */
  draw(t: number, moved: Vector3, over: Bolt | null): readonly Bolt[] {
    if (!this.going) this.#feel(t, moved, over);
    if (over !== null && !this.#seen.has(over)) {
      this.#seen.add(over);
      this.#passed.push(over);
    }
    return this.going ? this.#passed.splice(0) : [];
  }

  #feel(t: number, moved: Vector3, over: Bolt | null): void {
    const { where, thread } = this.#first;
    const far = moved.length();
    const along = moved.dot(this.#way);
    // Once it has given it was undone, wherever the cursor goes after that.
    const undone = this.#turn > 0 && (where === 'rising' || where === 'ring' || where === 'loose' || thread.turn < Math.min(this.#turn, TURN.loose + 0.01));
    if (undone) this.sense = 'undo';
    // Along the handle nothing is meant, however far somebody goes.
    else if (!this.#lying && Math.abs(along) > Math.max(LINE.means, PULL.along * far)) this.#mean(t, along > 0 ? 'undo' : 'do up');
    this.#most = Math.max(this.#most, far);
    // Four in a hand's breadth: nobody can draw on over those, but back over them once the first is out, or in and the others aren't.
    const first = undone || (this.sense === 'do up' && where === 'hole' && thread.turn > LINE.tight && (this.#nips || over?.where === 'loose'));
    if (first && over !== null && over !== this.#first && this.#most > LINE.back[1] && far < this.#most * LINE.back[0]) this.going = true;
    if (this.going || far < LINE.aside) return;
    // From an empty hole without a clear pull: whoever draws there wants bolts in it.
    if (this.sense === null && this.#empty) this.sense = 'do up';
    if (this.sense === null) return;
    const right = (this.sense === 'undo' ? along : -along) / far;
    // Beside the fan of a pull there is nothing to pull at. Within it a hand shoots past the mark when a
    // bolt gives, so it has to get to another one out there.
    this.going = right < LINE.fan || (far > LINE.reach[this.sense] && over !== null && over !== this.#first);
  }

  /** The first clear pull counts. A line that starts back over the bolt isn't a change of mind, staying there is. */
  #mean(t: number, sense: Sense): void {
    this.sense ??= sense;
    if (sense === this.sense) this.#turnedAt = null;
    else if (t - (this.#turnedAt ??= t) > LINE.minds) this.sense = sense;
  }
}

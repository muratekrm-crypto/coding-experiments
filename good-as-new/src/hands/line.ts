/**
 * A pull that goes on. Whoever pulls one bolt and draws on over its neighbours without letting go
 * has them do what the first one did. The first pull has a direction, so nobody has to guess
 * whether "out" or "in" is meant, however tight or tired a bolt is.
 */
import type { Vector3 } from 'three';
import type { Bolt } from './bolts.ts';
import { LINE, TURN } from './feel.ts';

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
  /** When it began to be pulled the other way. */
  #turnedAt: number | null = null;
  /** Passed while the cursor could still have been pulling. They count once it turns out it wasn't. */
  readonly #passed: Bolt[] = [];

  constructor(first: Bolt, way: Vector3) {
    this.#first = first;
    this.#turn = first.thread.turn;
    this.#way = way;
    this.#seen = new Set([first]);
    // One that is out can only go in.
    this.sense = first.in ? null : 'do up';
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
    else if (this.#turn > 0 && Math.abs(along) > LINE.means) this.#mean(t, along > 0 ? 'undo' : 'do up');
    if (this.sense === null || far < LINE.aside) return;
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

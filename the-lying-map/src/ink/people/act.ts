// Joins movements, so that whoever tells the story only says what comes next.
import { clamp, ease } from '../curve.ts';
import type { Move } from './move.ts';
import type { Person, Posing } from './person.ts';
import { mixed, type Pose } from './pose.ts';

interface Part {
  name: string;
  move: Move;
  /** when it began, in the caller's seconds; a movement joined in its middle began earlier */
  from: number;
  /** for a movement that is held: when it is to end */
  end: number;
  /** when it took over, and what it took over from */
  since: number;
  before?: Part;
}

const BLEND = 0.16;

/**
 * Somebody with a list of things to do. `play` says what comes next; what is under way is brought to its end first: a
 * walk stops on the right foot, an umbrella is folded, a look up comes down again.
 *
 * All times are seconds of one clock of the caller's.
 */
export class Acting {
  readonly person: Person;
  #now: Part;
  #next: { name: string; at: number }[] = [];

  constructor(person: Person, t = 0, name = person.look.angler ? 'fish' : 'stand') {
    this.person = person;
    this.#now = { name, move: person.move(name), from: t, end: Infinity, since: t };
  }

  /** what they are at */
  get doing(): string {
    return this.#now.name;
  }

  /** Nothing waits to be done, and nothing that ends by itself is under way. */
  get free(): boolean {
    return this.#next.length === 0 && this.#now.move.kind !== 'once';
  }

  /** Do this as soon as it goes. `then`: after all that was asked before, instead of in its place. */
  play(name: string, t: number, { then = false }: { then?: boolean } = {}): this {
    this.person.move(name);
    if (!then) this.#next.length = 0;
    this.#next.push({ name, at: t });
    return this;
  }

  /** How fast they go at t, cells a second. */
  speed(t: number): number {
    this.#catchUp(t);
    const { move, from } = this.#now;
    const size = this.person.look.size / 100;
    if (move.travel) return ((move.travel(t - from + 0.01) - move.travel(t - from - 0.01)) / 0.02) * size;
    return (move.speed ?? 0) * size;
  }

  /** Puts the person into what they do at t. */
  pose(t: number, heading: number, o: Posing = {}): Person {
    this.#catchUp(t);
    const now = this.#now;
    return this.person.take((at) => this.#at(now, at, heading), t, heading, o);
  }

  #at(part: Part, t: number, heading: number): Pose {
    const who = { seed: this.person.seed, heading };
    const own = part.move.pose(part.move.kind === 'loop' ? t - part.from : Math.max(0, t - part.from), part.end - part.from, who);
    if (!part.before || t >= part.since + BLEND) return own;
    return mixed(this.#at({ ...part.before, before: undefined }, t, heading), own, ease(0, 1, clamp((t - part.since) / BLEND)));
  }

  #take(name: string, t: number, within = 0): void {
    const before = this.#now;
    this.#now = { name, move: this.person.move(name), from: t - within, end: Infinity, since: t, before };
  }

  #catchUp(t: number): void {
    // Several short things may have come and gone since the last picture.
    for (let guard = 0; guard < 32; guard++) {
      const now = this.#now;
      const { move, from, name } = now;
      const wanted = this.#next[0];
      if (move.kind === 'once') {
        const over = from + move.seconds;
        if (t < over) return;
        const [after, at] = move.next ?? [move.home, 0];
        // A start leads into the walk, whatever is waiting, but the walk may be left at once.
        this.#take(after, over, at);
        continue;
      }
      if (move.kind === 'hold') {
        if (!wanted) return;
        if (now.end === Infinity) now.end = Math.max(from + move.seconds, wanted.at);
        const over = now.end + (move.leave ?? move.seconds);
        if (t < over) return;
        this.#take(move.home, over);
        continue;
      }
      if (!wanted) return;
      if (wanted.name === name) {
        this.#next.shift();
        continue;
      }
      const moves = this.person.moves;
      const goes = (n: string) => (moves[n].speed ?? 0) > 0;
      if (goes(name) && goes(wanted.name)) {
        // Another way of walking takes over with the same foot, but not before the first step has become a walk.
        const at = Math.max(wanted.at, now.since + (now.before?.move.travel ? move.seconds : 0));
        if (t < at) return;
        this.#take(wanted.name, at, ((at - from) / move.seconds) * moves[wanted.name].seconds);
        this.#next.shift();
        continue;
      }
      if (goes(name)) {
        const stop = Object.keys(moves).find((n) => moves[n].joins?.[0] === name);
        if (stop) {
          // It joins where the left foot has just come down.
          const round = move.seconds;
          const at = Math.max(wanted.at, now.since);
          const phase = (((at - from - moves[stop].joins![1]) % round) + round) % round;
          const when = at + (phase < 1e-6 ? 0 : round - phase);
          if (t < when) return;
          this.#take(stop, when);
          this.#now.since = -Infinity;
          continue;
        }
        // Nobody stops out of a run: they walk first.
        if (t < wanted.at) return;
        const at = Math.max(wanted.at, now.since);
        this.#take('walk', at, ((at - from) / move.seconds) * moves.walk.seconds);
        continue;
      }
      if (t < wanted.at) return;
      const at = Math.max(wanted.at, now.since);
      if (goes(wanted.name)) {
        // The first step, if there is one from here. It may lead into another walk than the one that is wanted: slowly at first.
        const first = Object.keys(moves).filter((n) => moves[n].travel && moves[n].next && moves[n].home === move.home);
        const start = first.find((n) => moves[n].next![0] === wanted.name) ?? first[0];
        if (start) {
          this.#take(start, at);
          if (moves[start].next![0] === wanted.name) this.#next.shift();
          continue;
        }
      }
      this.#take(wanted.name, at);
      this.#next.shift();
    }
  }
}

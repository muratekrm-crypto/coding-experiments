/**
 * Hands that know nothing about cars. They do what they are told through the same commands as
 * everybody, and when something is in the way they go by what `act.blocked` says about it. That this
 * is enough to take any part off and put it back is one of the things the tests check.
 */
import { observe } from '../../src/sim/index.ts';
import type { Act, Fluid, Game, GameEvent, Grade, SlotId } from '../../src/sim/index.ts';
import { machine } from './lab.ts';

type Blocked = Extract<GameEvent, { type: 'act.blocked' }>;

const CAR = { car: 'car', by: 'me' };

/** Tries something. Returns what is in the way, or null once it is done. */
function attempt(game: Game, act: Act): Blocked | null {
  game.drain();
  game.dispatch({ ...act, ...CAR });
  return game.drain().find((event) => event.type === 'act.blocked') ?? null;
}

/** Does one thing after the other. Nothing may be in the way. */
export function work(game: Game, ...acts: readonly Act[]): void {
  for (const act of acts) {
    const blocked = attempt(game, act);
    if (blocked !== null) throw new Error(`${act.type} ${blocked.on}: ${blocked.why} ${blocked.stops.join(', ')}`);
  }
}

/**
 * Does something, and first whatever has to be done before. Returns how to undo all that came before
 * it, in the right order.
 */
export function manage(game: Game, act: Act): Act[] {
  const undo: Act[] = [];
  for (let tries = 0; tries < 60; tries++) {
    const blocked = attempt(game, act);
    if (blocked === null) return undo;
    const { why, stops, on } = blocked;
    if (why === 'on') undo.unshift({ type: 'part.on', slot: on }, ...takeOff(game, on));
    else if (why === 'turning') undo.unshift(...manage(game, { type: 'car.controls', set: { key: 'off' } }));
    else if (why === 'covered' || why === 'behind') {
      for (const slot of stops) {
        if (!machine(game).car.parts[slot]!.fitted) continue;
        undo.unshift({ type: 'part.on', slot }, ...takeOff(game, slot));
      }
    } else if (why === 'bolted') {
      for (const bolt of stops) undo.unshift({ type: 'bolt.turn', bolt, to: 1 }, ...manage(game, { type: 'bolt.turn', bolt, to: 0 }));
    } else throw new Error(`${act.type} ${on}: ${why} ${stops.join(', ')}`);
  }
  throw new Error(`${act.type}: there is always something in the way`);
}

/** Takes a part off. Returns how to undo what had to be done before that. */
export const takeOff = (game: Game, slot: SlotId): Act[] => manage(game, { type: 'part.off', slot });

/** An exchange, the way it should be done: everything back, everything tight. */
export function renew(game: Game, slot: SlotId, grade: Grade = 'original'): void {
  const back = takeOff(game, slot);
  work(game, { type: 'part.fit', slot, grade }, ...back);
}

/** Fills something up, and puts the lid back on. */
export function fill(game: Game, fluid: Fluid): void {
  work(game, ...manage(game, { type: 'fluid.pour', fluid, amount: 1 }));
}

/** Levers the alternator out until the thumb can push the belt in by just so many millimetres. */
export function tighten(game: Game, mm: number): void {
  const { arm } = machine(game).spec.belt;
  let [slack, tight] = [0, 2.6];
  for (let tries = 0; tries < 9; tries++) {
    const to = (slack + tight) / 2;
    work(game, ...manage(game, { type: 'part.adjust', slot: arm, to }));
    const seen = observe(machine(game), { kind: 'press' });
    if (seen.test === 'press' && seen.mm > mm) slack = to;
    else tight = to;
  }
}

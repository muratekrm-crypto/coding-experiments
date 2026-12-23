import { EXHALE } from './breath.ts';
import type { Command } from './commands.ts';
import type { Content } from './content.ts';
import type { GameEvent } from './events.ts';
import { BOOK, Game } from './game.ts';
import { makeParty, refill } from './queue.ts';
import { makeRulebook, type Rulebook } from './rulebook.ts';
import { restock } from './shop.ts';
import type { Bus, Party, Shove } from './state.ts';
import { stop } from './acts/stop.ts';

// Helpers for the tests of the core. Nothing in the game uses them.

export const DT = 1 / 120;
export const GOOD = EXHALE + 0.15;
export const BEAT = EXHALE + 0.01;
export const FULL = EXHALE - 0.1;

/** Act I with some of its data replaced. With other people the stops are plain: some moods need theirs. */
export const bookWith = (content: Partial<Content>): Rulebook =>
  makeRulebook([{ ...stop, content: { ...stop.content, ...(content.kinds && { moods: [] }), ...content } }]);

/** A game at the open door, with nobody but these aboard and nobody but these in line. */
export function scene({ aboard = {}, line = [], parts = {}, met, book = BOOK }: {
  aboard?: Record<string, number>; line?: string[]; parts?: Record<string, number>; met?: string[]; book?: Rulebook;
} = {}): Game {
  const game = Game.start(1, book);
  game.tamper((s, w) => {
    const make = (kind: string): Party => makeParty(w, book.kinds.get(kind)!);
    s.parts = parts;
    if (met) s.met = met;
    s.bus.riders = Object.entries(aboard).flatMap(([kind, n]) => Array.from({ length: n }, () => make(kind)));
    s.best = Math.max(s.best, s.bus.riders.length);
    s.bus.queue = line.map(make);
    w.touch();
    refill(w, s.bus);
    restock(w);
  });
  return game;
}

export function stepUntil(game: Game, met: () => boolean, most = 60, dt = DT): void {
  for (let t = 0; !met(); t += dt) {
    if (t > most) throw new Error(`Still not there after ${most} s, in phase '${game.bus.phase}'`);
    game.step(dt);
  }
}

/** Holds the first in line and lets go at this place in the bar. */
export function shove(game: Game, at = GOOD, { hold = 0.3, opening, person }: { hold?: number; opening?: string; person?: number } = {}): Shove {
  let done: Shove | undefined;
  const off = game.events.on('shoved', (e) => void (e.shove.by === 'you' && (done = e.shove)));
  const left = (): number => ((((at - game.breath.phase) % 1) + 1) % 1) * game.breath.period;
  stepUntil(game, () => game.bus.next === 0 && Math.abs(left() - hold - (opening ? 0.16 : 0)) < DT);
  const c: Command = { type: 'beginShove', ...(opening && { opening }), ...(person !== undefined && { person }) };
  const no = game.do(c);
  if (no) throw new Error(`Cannot shove: ${no}`);
  stepUntil(game, () => left() < DT || left() > game.breath.period - 2 * DT);
  game.do({ type: 'endShove' });
  off();
  if (!done) throw new Error('The shove did not go in');
  return done;
}

/** Everything that is told from now on. */
export function record(game: Game): GameEvent[] {
  const list: GameEvent[] = [];
  game.watch((e) => list.push(e));
  return list;
}

export const only = <T extends GameEvent['type']>(list: readonly GameEvent[], type: T): Extract<GameEvent, { type: T }>[] =>
  list.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

export const streetBus = (game: Game): Bus => game.state.bus as Bus;

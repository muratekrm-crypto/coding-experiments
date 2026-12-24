import { Game } from '../core/index.ts';
import type { BusBefore } from '../ui/menu/index.ts';
import { KEYS, type Store } from './store.ts';

/** Another bus that is still in the drawer. `game` is null for a wreck. */
export interface Before extends BusBefore {
  game: Game | null;
}

const seen = (kind: Before['kind'], game: Game): Before => ({ kind, game, trips: game.state.stats.trips, seconds: game.state.time, best: game.state.best });
const read = (text: string | null, kind: 'whole' | 'copy'): Before | null => {
  if (!text) return null;
  const got = Game.load(text);
  if (got.ok) return seen(kind, got.game);
  const mended = Game.mend(text);
  return mended.ok ? seen('mended', mended.game) : null;
};

/**
 * What can be brought back instead of the game that is on now: the one that was there before it, mended if need be; or, if that one cannot be
 * read or if a much bigger one was lost, the last one that is known to have started. null = nothing.
 */
export function busBefore(store: Store, now: Game): Before | null {
  const text = store.get(KEYS.spare);
  const other = ({ game }: Before): boolean => game!.state.time !== now.state.time || game!.state.best !== now.state.best;
  const spare = read(text, 'whole');
  const copy = read(store.get(KEYS.good), 'copy');
  if (copy && copy.best > Math.max(now.state.best, spare?.best ?? 0) && other(copy)) return copy;
  if (spare) return other(spare) ? spare : null;
  return text ? { kind: 'wreck', game: null, trips: 0, seconds: 0, best: 0, text } : null;
}

/** This save has started. It is kept beside the others until a longer game has: a new bus does not push out an old one. */
export function hasStarted(store: Store, game: Game, text: string): void {
  const last = read(store.get(KEYS.good), 'copy');
  if (!last || game.state.time >= last.seconds) store.set(KEYS.good, text);
}

import { Rng } from '../engine/rng.ts';
import { emptyAlbum } from './album.ts';
import { emptyBus, makeReady, walkOn } from './boarding.ts';
import { REGULAR } from './content.ts';
import { FEEL } from './data/feel.ts';
import type { Rulebook } from './rulebook.ts';
import { HOOKS, restock } from './shop.ts';
import type { GameState } from './state.ts';
import { World } from './world.ts';

/** The first minute: the door is open, a few people sit inside, and a queue is waiting. `won`: stamps from an earlier game, which nobody has to win twice. */
export function newState(seed: number, book: Rulebook, won: Readonly<Record<string, number>> = {}): GameState {
  const first = book.acts[0]!;
  const state: GameState = {
    seed, rng: new Rng(seed).state, time: 0, nextId: 1, act: first.id, layers: {},
    breath: { bar: 0, phase: 0, rate: 1 / FEEL.breath.bar, sigh: 1 },
    bus: { ...emptyBus(0), phase: 'board' },
    money: 0, parts: {}, hooks: Array.from({ length: HOOKS }, () => null), waited: 0, met: [REGULAR], moods: { seen: {}, last: null, wait: 3 }, best: 0, news: [],
    stats: {
      trips: 0, bursts: 0, unlucky: 0, saves: 0, perfect: 0, good: 0, dull: 0, longestStreak: 0, strokes: 0, pffts: 0, bestPfft: 0, dives: 0, folds: 0, giants: 0, carried: 0, earned: 0, bestCram: 0, bestTrip: 0, shoved: {}, incomes: [],
    },
    options: { window: 1 },
    album: emptyAlbum(won),
  };
  const w = new World(book, state);
  state.layers[first.id] = first.begin(w);
  w.touch();
  makeReady(w, state.bus, null);
  walkOn(w, state.bus, 1);
  restock(w);
  return state;
}

import { hash } from '../engine/rng.ts';
import { ACTS } from './acts/index.ts';
import { dusk, night, type NightResult } from './acts/night.ts';
import { VISITORS } from './data/night.ts';
import { Game, type Loaded } from './game.ts';
import { newState } from './newgame.ts';
import { makeRulebook, type Rulebook } from './rulebook.ts';
import { decode, encode } from './save/base64.ts';
import { pack } from './save/save.ts';
import { flag, int, list, num, object, table, type Shape } from './save/shape.ts';
import { World } from './world.ts';

/*
 * Night Shift, from outside. A night is a `Game` of its own, with a save of its own: the finished story is not touched, and cannot be. Its rulebook has the
 * night in the place of the city; the two refuse each other's saves. What stays of a night goes into the book of nights, a small text of its own.
 *
 *   if (nightOpen(story.state)) {
 *     const game = startNight(nightSeed(book.nights + 1), story.state.album.won);
 *     game.events.on('nightOver', ({ result }) => save(packNights(enterNight(book, result))));
 *   }
 */

export const NIGHT_BOOK: Rulebook = makeRulebook([...ACTS.slice(0, 3), night as never]);

/** Only for whoever has been to the end. */
export const nightOpen = (state: { readonly layers: Readonly<Record<string, unknown>> }): boolean => {
  const city = state.layers['city'] as { stage?: string; night?: unknown } | undefined;
  return city?.stage === 'over' && city.night === undefined;
};

/** Night 1, Night 2 …: the same for everybody who plays it. Or from a word, such as a date that somebody else has read off a clock. */
export const nightSeed = (name: number | string): number => hash(`Night ${name}`) >>> 0;

/** `won`: the stamps of the story, so that nobody wins them again. Those of the city that are still missing can be won here: they are in `state.album.won` afterwards. */
export function startNight(seed: number, won: Readonly<Record<string, number>> = {}): Game {
  const state = newState(seed >>> 0, NIGHT_BOOK, won);
  dusk(new World(NIGHT_BOOK, state));
  const read = Game.load(pack(state), NIGHT_BOOK);
  if (!read.ok) throw new Error(`Night ${seed}: ${read.why}, ${read.detail}`);
  return read.game;
}
/** From `game.save()` of a night. */
export const loadNight = (save: string): Loaded => Game.load(save, NIGHT_BOOK);

/** The stamps that a night has won belong to the album of the story. True if there was a new one: only then has its save changed. */
export function bringStamps(story: Game, won: Readonly<Record<string, number>>): boolean {
  const fresh = Object.keys(won).filter((id) => !(id in story.state.album.won));
  if (fresh.length > 0) story.tamper((s) => fresh.forEach((id) => (s.album.won[id] = s.time)));
  return fresh.length > 0;
}

// The book of nights

export interface NightBook {
  nights: number;
  /** The best of them: coins, and which one it was. */
  best: number;
  bestSeed: number;
  /** All people who were brought home, all wishes, and nights in which all three came true. */
  home: number;
  wishes: number;
  full: number;
  /** The strange ones, and how often each was taken along. */
  met: Record<string, number>;
  /** The latest scores, the last one at the end. */
  last: number[];
  /** The last night that was entered was the best so far. */
  record: boolean;
}
export const NO_NIGHTS: Readonly<NightBook> = { nights: 0, best: 0, bestSeed: 0, home: 0, wishes: 0, full: 0, met: {}, last: [], record: false };
/** So many strange ones there are to be met in all. */
export const VISITORS_OF = VISITORS.length;

/** The book with one more night in it. The old one stays as it is. */
export function enterNight(book: Readonly<NightBook>, r: NightResult): NightBook {
  const granted = r.wishes.filter(Boolean).length;
  const record = r.score > book.best;
  const met = { ...book.met };
  for (const id of r.met) met[id] = (met[id] ?? 0) + 1;
  return {
    nights: book.nights + 1, best: Math.max(book.best, r.score), bestSeed: record ? r.seed : book.bestSeed, home: book.home + r.home, wishes: book.wishes + granted, full: book.full + (granted === r.wishes.length ? 1 : 0),
    met, last: [...book.last, r.score].slice(-7), record,
  };
}

const count = int(0, Number.MAX_SAFE_INTEGER);
const bookShape: Shape<NightBook> = object<NightBook>({
  nights: count, best: count, bestSeed: int(0, 0xffffffff), home: count, wishes: count, full: count, met: table(count, (id) => VISITORS.some((v) => v.id === id)), last: list(num(0, 1e15), 7), record: flag,
});
export const packNights = (book: Readonly<NightBook>): string => `OMN.1.${encode(JSON.stringify(book))}`;
/** Whatever cannot be read is an empty book: a record is no reason to keep anybody from playing. */
export function unpackNights(text: string | null | undefined): NightBook {
  try {
    const [name, version, body] = (text ?? '').trim().split('.');
    if (name === 'OMN' && version === '1' && body) return bookShape(JSON.parse(decode(body)), 'nights');
  } catch {
    // Then it is empty.
  }
  return structuredClone(NO_NIGHTS) as NightBook;
}

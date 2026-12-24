import { hash } from '../../engine/rng.ts';
import type { Rulebook } from '../rulebook.ts';
import type { GameState } from '../state.ts';
import { World } from '../world.ts';
import { decode, encode } from './base64.ts';
import { faults } from './faults.ts';
import { stateShape } from './state-shape.ts';

/** Raise it when the state changes in a way that old saves do not fit, and say below how to read them. */
export const VERSION = 9;

type Old = Record<string, unknown>;
/** Entry n turns the state of version n into that of n + 1. Once released, an entry never changes. */
export type Migrations = Readonly<Record<number, (old: Old) => Old>>;
const MIGRATIONS: Migrations = {
  // Stops with a mood, and the ride that can be hurried.
  1: (old) => {
    const bus = old['bus'] as Old;
    return { ...old, moods: { seen: {}, last: null, wait: 2 }, bus: { ...bus, rush: false, trip: { ...(bus['trip'] as Old), mood: null } } };
  },
  // Act II: the hand goes into the dough, too. What the act keeps for itself begins with the act, so nobody lacks it.
  2: (old) => {
    const bus = old['bus'] as Old;
    return { ...old, stats: { ...(old['stats'] as Old), strokes: 0, pffts: 0 }, bus: { ...bus, trip: { ...(bus['trip'] as Old), strokes: 0 } } };
  },
  // Act III: one can go inside, and loads are folded there.
  3: (old) => ({ ...old, stats: { ...(old['stats'] as Old), dives: 0, folds: 0 } }),
  // Act IV: nobody has shoved a ferry yet.
  4: (old) => ({ ...old, stats: { ...(old['stats'] as Old), giants: 0 } }),
  // A swipe sends air flying, and the conductors know how long nobody has touched anything. Nobody holds the button while a game is read: the hand is out of the dough.
  5: (old) => {
    const layers = old['layers'] as Record<string, Old>;
    const s = layers['dough'];
    if (!s) return old;
    const pockets = (s['pockets'] as Old[]).map((p) => ({ ...p, fly: 0 }));
    return { ...old, layers: { ...layers, dough: { ...s, pockets, palm: null, idle: 0 } } };
  },
  // The stamp album. What the old numbers prove is in it already, and nobody makes a fuss about it.
  6: (old) => ({ ...old, album: { won: proven(old), memo: {} } }),
  // The longest pffft. Nobody has held a watch to the old ones.
  7: (old) => ({ ...old, stats: { ...(old['stats'] as Old), bestPfft: 0 } }),
  // The tricks of Act III: nothing is on the roof yet, nothing ticks, and nobody has tied two buses together.
  8: (old) => {
    const layers = old['layers'] as Record<string, Old>;
    const s = layers['inside'];
    if (!s) return old;
    const decks = (s['decks'] as Old[]).map((d) => ({ ...d, twice: false }));
    return { ...old, layers: { ...layers, inside: { ...s, decks, roof: [], clock: null, tricks: {} } } };
  },
};

/** Belongs to the entry above, and changes as little as that. Whatever is missing here can still be won: most of it within a stop or two. */
function proven(old: Old): Record<string, number> {
  const stats = old['stats'] as { bursts: number; longestStreak: number; dives: number; shoved: Record<string, number> };
  const best = old['best'] as number;
  const sure: Record<string, boolean> = {
    hello: Object.values(stats.shoved).some((n) => n > 0), bang: stats.bursts > 0, streak: stats.longestStreak >= 21, dive: stats.dives > 0,
    hundred: best >= 100, 'two-thousand': best >= 2000, fifty: best >= 50_000, 'all-but-one': best >= 999_999, million: best >= 1_000_000,
  };
  return Object.fromEntries(Object.keys(sure).filter((id) => sure[id]).map((id) => [id, old['time'] as number]));
}

/** newer: from a later version of the game. damaged: something is missing or was changed. invalid: whole, but it makes no sense. */
export type SaveError = 'empty' | 'not-a-save' | 'damaged' | 'newer' | 'invalid';
export type Unpacked = { ok: true; state: GameState } | { ok: false; why: SaveError; detail: string };

/** One line of plain letters, for the browser's storage and for copying: name, checksum, and the state as JSON in base64. */
export function pack(state: GameState, version = VERSION): string {
  const body = encode(JSON.stringify({ v: version, state }));
  return `OMP.${sum(body)}.${body}`;
}

const sum = (body: string): string => hash(body).toString(36).padStart(7, '0');
const MOST = 4e6;

/** `mend`: never mind the checksum. Whatever is in there still has to be complete and possible: a dent may cost a coin or two, but nothing else. */
export function unpack(save: string, book: Rulebook, version = VERSION, migrations = MIGRATIONS, mend = false): Unpacked {
  const no = (why: SaveError, detail = ''): Unpacked => ({ ok: false, why, detail });
  // Mail and chat programs break long lines and add quotes.
  const text = save.slice(0, MOST).replace(/[\s"'`<>]/g, '');
  if (text === '') return no('empty');
  const [name, check, body] = text.split('.');
  if (name !== 'OMP' || !check) return no('not-a-save');
  if (!body || (!mend && sum(body) !== check)) return no('damaged');
  try {
    let { v, state } = JSON.parse(decode(body)) as { v: number; state: Old };
    if (!Number.isInteger(v) || v < 1) return no('invalid', 'version');
    if (v > version) return no('newer', `version ${v}`);
    for (; v < version; v++) state = migrations[v]!(state);
    const clean = stateShape(book)(state, 'state');
    const wrong = faults(new World(book, clean));
    return wrong.length > 0 ? no('invalid', wrong.join('; ')) : { ok: true, state: clean };
  } catch (e) {
    return no('invalid', e instanceof Error ? e.message : '');
  }
}

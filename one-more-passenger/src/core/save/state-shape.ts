import { isStamp, type Album } from '../album.ts';
import { REGULAR } from '../content.ts';
import { MOST_PARTIES } from '../crowd.ts';
import { FEEL } from '../data/feel.ts';
import { MOST_MONEY } from '../fares.ts';
import type { Rulebook } from '../rulebook.ts';
import { HOOKS } from '../shop.ts';
import type { Breath, Bus, Cause, GameState, Grade, Hand, Moods, News, Options, Party, Phase, Shove, Stats, StrainParts, Trip } from '../state.ts';
import { REASONS } from '../state.ts';
import { int, list, maybe, num, object, oneOf, table, text, flag, type Shape } from './shape.ts';

const PHASES: readonly Phase[] = ['board', 'pull', 'ride', 'arrive', 'burst', 'recover', 'change'];
const GRADES: readonly Grade[] = ['perfect', 'good', 'dull'];
const count = int(0, Number.MAX_SAFE_INTEGER);
const heads = int(0, 1e9);
const load = num(0, 1e9);
const share = num(0, 1);
const time = num(0, 1e9);
/** What follows from the numbers above, however wild they are. */
const strain = num(0, 1e30);
const swing = num(-1e30, 1e30);
const any = (): boolean => true;

// Whoever is of a kind that no longer exists becomes a regular.
const kindShape = (book: Rulebook): Shape<string> => (x, at) => (book.kinds.has(text()(x, at)) ? (x as string) : REGULAR);
export const partyShape = (book: Rulebook): Shape<Party> => object<Party>({ id: int(1, Number.MAX_SAFE_INTEGER), kind: kindShape(book), people: heads, load, fare: load, season: flag });

/** A bus, for the street and for acts that bring more of them. */
export function busShape(book: Rulebook): Shape<Bus> {
  const kind = kindShape(book);
  // What is no longer in the game is not going on.
  const mood: Shape<string | null> = (x, at) => (x !== null && book.moods.has(text()(x, at)) ? (x as string) : null);
  const party = partyShape(book);
  const parties = list(party, MOST_PARTIES);
  const strains = object<StrainParts>({ crowd: strain, breath: swing, lean: strain, shock: table(strain, any), acts: table(swing, any) });
  const shove = object<Shove>({
    by: text(), parties, opening: text(), grade: oneOf(GRADES), quality: share, phase: share, charge: share, shock: strain, before: strain, streak: count,
    applause: count,
  });
  const cause = object<Cause>({ reason: oneOf(REASONS), tip: text(), people: heads, fill: strain, strain: strains, shove: maybe(shove) });
  const trip = object<Trip>({
    walkOns: heads, walked: heads, comfort: strain, shoves: count, strokes: count, streak: count, longest: count, perfect: count, applause: count, debut: maybe(kind), mood, last: maybe(shove), cause: maybe(cause),
    used: table(num(0, Number.MAX_SAFE_INTEGER), any),
  });
  return object<Bus>({
    level: int(0, 9), phase: oneOf(PHASES), since: time, place: count, patches: int(0, FEEL.patch.most), riders: parties, queue: list(party, 40),
    hand: maybe(object<Hand>({ party, opening: maybe(text()), reach: num(0, 60), held: time, down: flag })),
    next: num(0, 60), shock: table(strain, any), hit: maybe(object<{ source: string; at: number }>({ source: text(), at: time })), scream: maybe(num(0, 60)), rush: flag,
    sore: table(strain, any), trip,
  });
}

export function stateShape(book: Rulebook): Shape<GameState> {
  const acts = book.acts.map((a) => a.id);
  const kind = (id: string): boolean => book.kinds.has(id);
  const part = (id: string): boolean => book.parts.has(id);
  const bits = int(0, 0xffffffff);
  const rng: Shape<GameState['rng']> = (x, at) => {
    const [a, b, c, d] = list(bits, 4)(x, at);
    return [bits(a, at), bits(b, at), bits(c, at), bits(d, at)];
  };
  const read = object<GameState>({
    seed: num(-Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER), rng, time, nextId: int(1, Number.MAX_SAFE_INTEGER), act: oneOf(acts),
    layers: (x, at) => table<object>((y) => y as object, (id) => acts.includes(id))(x, at),
    breath: object<Breath>({ bar: count, phase: num(0, 1 - Number.EPSILON / 2), rate: num(1e-4, 100), sigh: num(1, 20) }),
    bus: busShape(book), money: int(0, MOST_MONEY), parts: table(int(1, 1e6), part), hooks: list(maybe(text()), HOOKS), waited: count, met: list(text(), 500),
    moods: object<Moods>({ seen: table(count, (id) => book.moods.has(id)), last: maybe(text()), wait: int(0, 99) }), best: heads,
    news: list(object<News>({ at: time, what: text(), id: text() }), 2000),
    stats: object<Stats>({
      trips: count, bursts: count, unlucky: count, saves: count, perfect: count, good: count, dull: count, longestStreak: count, strokes: count, pffts: count, bestPfft: num(0, 60), dives: count, folds: count, giants: count, carried: count, earned: int(0, MOST_MONEY),
      bestCram: num(0, 1e3), bestTrip: int(0, MOST_MONEY), shoved: table(count, kind), incomes: list(int(0, MOST_MONEY), 3),
    }),
    options: object<Options>({ window: num(1, 2) }),
    album: object<Album>({ won: table(time, isStamp), memo: table(num(0, Number.MAX_SAFE_INTEGER), any) }),
  });
  return (x, at) => {
    const state = read(x, at);
    state.met = state.met.filter(kind);
    state.hooks = Array.from({ length: HOOKS }, (_, i) => (part(state.hooks[i] ?? '') ? state.hooks[i]! : null));
    for (const act of book.acts.slice(0, acts.indexOf(state.act) + 1)) state.layers[act.id] = act.shape(book)(state.layers[act.id], `${at}.layers.${act.id}`);
    return state;
  };
}

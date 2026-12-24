import { EXHALE } from './breath.ts';
import type { Command } from './commands.ts';
import type { Content } from './content.ts';
import type { GameEvent } from './events.ts';
import type { Dough } from './acts/air.ts';
import { BOOK, Game, WHOLE } from './game.ts';
import { makeParty, refill } from './queue.ts';
import { makeRulebook, type Rulebook } from './rulebook.ts';
import { restock } from './shop.ts';
import type { Bus, Party, Shove } from './state.ts';
import { stop } from './acts/stop.ts';
import { census, type City } from './acts/city.ts';
import { goesDone, peopleIn } from './acts/cityrules.ts';
import type { Inside } from './acts/inside.ts';
import { CITY, DISTRICTS } from './data/act4.ts';
import { faults } from './save/faults.ts';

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

// Act II

/** The same in Act II, with these pockets in the belly: place, and share of the room. */
export function doughScene({ pockets = [], ...rest }: { pockets?: { x: number; y: number; share: number }[] } & Parameters<typeof scene>[0] = {}): Game {
  const game = scene({ book: WHOLE, ...rest });
  game.tamper((s, w) => {
    s.act = 'dough';
    s.layers['dough'] = { pockets: [], leaving: [], palm: null, vents: [], idle: 0 };
    w.sync();
    restock(w);
    const { room } = w.live(s.bus).sheet;
    layerOf(game).pockets = pockets.map(({ x, y, share }) => ({ id: s.nextId++, x, y, vx: 0, vy: 0, size: share * room, mine: false, fly: 0 }));
    w.touch();
  });
  return game;
}
export const layerOf = (game: Game): Dough => (game.state as unknown as { layers: { dough: Dough } }).layers.dough;

/** One stroke through these places, each held for a moment; from this place in the bar on. */
export function stroke(game: Game, from: number, path: readonly { x: number; y: number }[], seconds = 0.5): void {
  stepUntil(game, () => game.breath.phase >= from && game.breath.phase < from + 0.05);
  for (const at of path) {
    const no = game.do({ type: 'knead', ...at });
    if (no) throw new Error(`Cannot knead: ${no}`);
    for (let t = 0; t < seconds / path.length; t += DT) game.step(DT);
  }
  game.do({ type: 'lift' });
}

// Act III

/** In the street of Act III, with so much of the room taken by people who stand about, and a small bus that waits in there. The newcomer's guide is over, unless one asks for it; the conductors wait, unless one wants them. */
export function insideScene({ fill = 0.7, best = 2600, parts = {}, guide = false, crew = false, seed = 1 }: { fill?: number; best?: number; parts?: Record<string, number>; guide?: boolean; crew?: boolean; seed?: number } = {}): Game {
  const game = Game.start(seed, WHOLE);
  game.tamper((s, w) => {
    s.act = 'dough';
    s.layers['dough'] = { pockets: [], leaving: [], palm: null, vents: [], idle: 0 };
    s.act = 'inside';
    w.sync();
    s.layers['inside'] = w.act.begin(w);
    s.best = best;
    Object.assign(s.parts, parts);
    s.moods.wait = 99;
    const layer = insideLayer(game);
    layer.turn.wait = 99;
    if (!guide) layer.guide = 5;
    if (!guide && !crew) layer.until = 1e9;
    w.touch();
    s.bus.queue = [];
    const people = Math.round(fill * w.live(s.bus).sheet.room);
    s.bus.riders = [{ id: s.nextId++, kind: 'regular', people, load: people, fare: people, season: false }];
    w.touch();
    refill(w, s.bus);
    restock(w);
  });
  shove(game);
  if (fill >= 0.5) stepUntil(game, () => game.inside!.deepest > 0);
  return game;
}
export const insideLayer = (game: Game): Inside => (game.state as unknown as { layers: { inside: Inside } }).layers.inside;
export const crowded = (game: Game): number => game.live(game.state.bus).people;

/** Everybody in the street bus, one by one: loose, in parcels, in the queue, the hand and the rows of each bus inside, and those who stay in the city. */
export function headcount(game: Game): number {
  const { bus, layers } = game.state as unknown as { bus: Bus; layers: { inside?: Inside; city?: City } };
  const heads = (list: readonly Party[]): number => list.reduce((n, p) => n + p.people, 0);
  return (layers.city ? layers.city.kept + layers.city.settled : 0) + heads(bus.riders) + (layers.inside?.decks ?? []).reduce((n, { bus: b }) => n + heads(b.riders) + heads(b.queue) + (b.hand ? b.hand.party.people : 0), 0);
}

// Act IV

/** At the open door in this district, with all those before it in the data empty and nobody of this trip aboard. `aboard`: so many of it are in from earlier trips. */
export function cityScene({ at = 'pier', aboard = 0, parts = {}, money = 0, seed = 1 }: { at?: string; aboard?: number; parts?: Record<string, number>; money?: number; seed?: number } = {}): Game {
  const game = Game.start(seed, WHOLE);
  const index = DISTRICTS.findIndex((d) => d.id === at);
  const before = DISTRICTS.slice(0, index);
  const all = peopleIn(DISTRICTS[index]!);
  game.tamper((s, w) => {
    s.layers['dough'] = { pockets: [], leaving: [], palm: null, vents: [], idle: 0 };
    s.act = 'inside';
    w.sync();
    s.layers['inside'] = w.act.begin(w);
    insideLayer(game).guide = 5;
    s.act = 'city';
    w.sync();
    s.layers['city'] = w.act.begin(w);
    const kept = CITY.start + before.reduce((n, d) => n + peopleIn(d), 0);
    const goes = goesDone(DISTRICTS[index]!, aboard);
    Object.assign(cityLayer(game), { goes, paid: goes, done: before.map((d) => d.id), at, kept, settled: aboard, rest: all - aboard } satisfies Partial<City>);
    [s.best, s.money, s.bus.queue, s.bus.riders] = [kept + aboard, money, [], []];
    Object.assign(s.parts, parts);
    s.moods.wait = 99;
    w.touch();
    refill(w, s.bus);
    restock(w);
  });
  return game;
}
export const cityLayer = (game: Game): City => (game.state as unknown as { layers: { city: City } }).layers.city;

/** Takes hold as soon as possible and lets go when the clock of bars (phase after the point) is there. null: nobody went in. */
export function letGoAt(game: Game, place: number): Shove | null {
  let done: Shove | null = null;
  const off = game.events.on('shoved', (e) => void (e.shove.by === 'you' && (done ??= e.shove)));
  const now = (): number => game.breath.bar + game.breath.phase;
  if (place <= now()) throw new Error(`It is ${now()} already`);
  stepUntil(game, () => game.bus.next === 0);
  const no = game.do({ type: 'beginShove' });
  if (no) throw new Error(`Cannot take hold: ${no}`);
  stepUntil(game, () => now() >= place && (game.bus.hand?.held ?? 1) > 0);
  game.do({ type: 'endShove' });
  off();
  return done;
}

/** Nothing is impossible, and there are a million of them. */
export function sound(game: Game): void {
  game.tamper((_s, w) => {
    const wrong = faults(w);
    if (wrong.length > 0) throw new Error(wrong.join());
    const city = w.state.layers['city'] as City | undefined;
    if (city && census(w, city) !== 1_000_000) throw new Error(`${census(w, city)} people`);
  });
}

import type { Dough } from './acts/air.ts';
import type { Command, Refusal } from './commands.ts';
import { ACT1 } from './data/act1.ts';
import { ACT2 } from './data/act2.ts';
import { PAGES, STAMPS, type PageId, type StampDef, type StampId } from './data/stamps.ts';
import type { GameEvent } from './events.ts';
import type { GameState } from './state.ts';

/*
 * The stamp album. It watches what is told and what is asked, and changes nothing but itself: with it or without it the game goes on
 * to the same digit. A stamp is won once. What it has to remember until then is in the state, so that a save in the middle of something loses nothing.
 */

export interface Album {
  /** Stamps that have been won, and after how many seconds of play. */
  won: Record<string, number>;
  /** What the detector counts. Keys that begin with a full stop begin anew with every stop in the street. */
  memo: Record<string, number>;
}

export const emptyAlbum = (won: Readonly<Record<string, number>> = {}): Album => ({ won: { ...won }, memo: {} });

/** What a stamp may look at. */
class Look {
  constructor(readonly state: GameState) {}
  /** Counts something, and says how often it has happened by now. */
  add(what: string, n = 1): number {
    const { memo } = this.state.album;
    return (memo[what] = (memo[what] ?? 0) + n);
  }
  get(what: string): number {
    return this.state.album.memo[what] ?? 0;
  }
  put(what: string, n: number): void {
    this.state.album.memo[what] = n;
  }
}
type Ev<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;
/** Each says whether this is the moment. They are asked only as long as the stamp is missing. */
interface Rule {
  on?: { readonly [T in GameEvent['type']]?: (e: Ev<T>, at: Look) => boolean };
  /** The player has asked for something, and this was the answer. */
  asked?: (c: Command, answer: Refusal | null, at: Look) => boolean;
  /** Time goes by. */
  waits?: (at: Look, dt: number) => boolean;
}

const street = (e: { level: number }): boolean => e.level === 0;
const by = (e: Ev<'shoved'>): boolean => e.level === 0 && e.shove.by === 'you';
const reached = (id: string): Rule => ({ on: { milestone: (e) => e.id === id } });
const gesture = (what: Ev<'gesture'>['what'], from: number, times = 1): Rule => ({ on: { gesture: (e, at) => e.what === what && e.n >= from && at.add(`.${what}`) >= times } });
/** Seconds that are left of the scream, at most, for a rescue by a hair. */
const HAIR = 0.15;
/** Everybody who can be shoved in Acts I and II, but for the guests of single stops. */
const EVERY_KIND = [...ACT1.kinds, ...ACT2.kinds].filter((k) => k.weight > 0).map((k) => k.id);

const RULES: { readonly [K in StampId]: Rule } = {
  hello: { on: { shoved: by } },
  bang: { on: { burst: street } },
  bless: { on: { burst: (e) => street(e) && e.cause.tip === 'hiccupper' } },
  hair: {
    on: {
      scream: (e, at) => (street(e) && at.put('.end', at.state.time + e.seconds), false),
      paid: (e, at) => street(e) && e.receipt.saved && Math.abs(at.get('.end') - at.state.time) <= HAIR,
    },
  },
  streak: { on: { shoved: (e) => by(e) && e.shove.streak >= 21 } },
  nobody: { asked: (c, answer, at) => c.type === 'pullAway' && answer === 'too-empty' && at.add('.nobody') >= 5 },
  cat: {
    on: {
      shoved: (e, at) => (by(e) && at.add(e.shove.parties.every((p) => p.kind === 'cat') ? '.cat' : '.other'), false),
      paid: (e, at) => street(e) && at.get('.cat') > 0 && at.get('.other') === 0,
    },
  },
  pigeons: { on: { antic: (e) => e.what === 'steal' && e.n <= 1e-6 } },
  'wrong-bus': { on: { antic: (e) => e.what === 'off' } },
  'not-you': { on: { putBack: (e, at) => street(e) && at.add('.back') >= 5 } },
  window: {
    on: {
      shoved: (e, at) => (by(e) && at.add(e.shove.opening === 'door' ? '.door' : '.window', e.shove.parties.length), false),
      paid: (e, at) => street(e) && at.get('.window') >= 8 && at.get('.door') === 0,
    },
  },
  hundred: reached('hundred'),

  pfft: { on: { pfft: (e) => e.mine } },
  // A quarter of the bus. The size in the event stops at a tenth: there it is as loud as can be.
  tuba: { on: { pfft: (e, at) => e.mine && shareOf(at.state, e.pocket) >= 0.22 } },
  pocket: { on: { flick: (e) => e.to !== null } },
  cork: { on: { pfft: (e) => e.cork } },
  sting: { on: { antic: (e, at) => e.what === 'stings' && at.add('.stings') >= 3 } },
  bridge: { on: { moodOver: (e) => e.id === 'bridge' && e.won > 0 } },
  relief: { on: { relief: () => true } },
  pin: { on: { rescued: (e) => e.part === 'safety-pin' } },
  set: { on: { paid: (e, at) => street(e) && EVERY_KIND.every((id) => at.state.bus.riders.some((p) => p.kind === id)) } },
  teams: { on: { paid: (e, at) => street(e) && at.state.bus.riders.filter((p) => p.kind === 'team').length >= 2 } },
  air: { on: { burst: (e) => street(e) && e.cause.reason === 'air' } },
  'two-thousand': reached('two-thousand'),

  dive: { on: { dived: (e) => e.to > e.from } },
  third: { on: { dived: (e) => e.to >= 2 } },
  domino: { on: { burst: (e) => street(e) && e.cause.tip === 'inside' } },
  popcorn: { on: { burst: (e, at) => !street(e) && at.add('.pops') >= 3 } },
  shelf: { on: { paid: (e, at) => street(e) && at.state.bus.riders.filter((p) => p.kind === 'parcel').length >= 10 } },
  tube: { on: { tube: () => true } },
  lost: { on: { antic: (e, at) => e.what === 'trips' && at.add('.trips') >= 3 } },
  wakes: { on: { antic: (e) => e.what === 'wakes' } },
  match: { on: { antic: (e, at) => e.what === 'light' && at.add('.light') >= 4 } },
  tight: { on: { folding: (e) => e.by === 'you' && e.receipt.cram >= 2.9 } },
  yoyo: { on: { dived: (e, at) => e.to > e.from && e.by === 'you' && at.add('.dives') >= 10 } },
  fifty: reached('fifty-thousand'),

  sway: gesture('sways', 1),
  rug: gesture('rug', 0),
  presto: gesture('faster', 1),
  quiet: {
    on: {
      gesture: (e, at) => (e.what === 'wakes' && at.state.layers['city'] !== undefined && at.put('woke', 1), false),
      district: (e, at) => (e.district === 'campus' && at.put('woke', 0), false),
      emptied: (e, at) => e.district === 'campus' && at.get('woke') === 0,
    },
  },
  soap: gesture('slipped', 0, 5),
  crest: gesture('crest', 4),
  shift: gesture('whistle', 1),
  approved: { on: { stamped: (e) => e.ready >= 9 } },
  lag: { on: { gesture: (e) => e.what === 'nearer' && e.n === 0 } },
  boing: gesture('springs', 0),
  oops: { on: { spatOut: (e) => e.people >= 20_000 } },
  pilot: {
    // Nobody says where to, and nobody presses on either.
    on: {
      emptied: (e, at) => (at.put('asked', e.left > 1 ? 0 : 1), false),
      planned: (_e, at) => (at.put('asked', 1), false),
      district: (_e, at) => at.get('asked') === 0 && at.add('districts') > 1,
    },
    asked: (c, answer, at) => (c.type === 'rush' && answer === null && at.put('asked', 1), false),
  },

  'all-but-one': reached('all-but-one'),
  cord: { asked: (c, answer, at) => c.type === 'pullAway' && answer !== null && ['empty', 'walk', 'queue'].includes(stageOf(at.state) ?? '') },
  'after-you': { waits: (at, dt) => stageOf(at.state) === 'queue' && at.add('queue', dt) >= 20 },
  'cold-feet': { on: { putBack: (e) => e.party.kind === 'driver' } },
  gently: { on: { shoved: (e) => by(e) && e.shove.grade === 'perfect' && e.shove.parties.some((p) => p.kind === 'driver') } },
  million: reached('million'),
};

/** How much of the room the air took that is just on its way out. */
function shareOf(state: GameState, pocket: number): number {
  const { leaving, pockets } = state.layers['dough'] as Dough;
  const size = leaving.find((l) => l.id === pocket)?.size ?? 0;
  const all = state.bus.riders.reduce((n, p) => n + p.load, 0) + [...pockets, ...leaving].reduce((n, p) => n + p.size, 0);
  return all > 0 ? size / all : 0;
}
const stageOf = (state: GameState): string | undefined => (state.layers['city'] as { stage?: string } | undefined)?.stage;

type Entry<F> = readonly [id: StampId, rule: F];
const ALL = Object.entries(RULES) as Entry<Rule>[];
const ON = new Map<string, Entry<(e: GameEvent, at: Look) => boolean>[]>();
for (const [id, { on }] of ALL) for (const [type, rule] of Object.entries(on ?? {})) ON.set(type, [...(ON.get(type) ?? []), [id, rule as (e: GameEvent, at: Look) => boolean]]);
const ASKED = ALL.flatMap(([id, { asked }]) => (asked ? [[id, asked] as const] : []));
const WAITS = ALL.flatMap(([id, { waits }]) => (waits ? [[id, waits] as const] : []));

function ask<F>(state: GameState, rules: readonly Entry<F>[] | undefined, holds: (rule: F, at: Look) => boolean): readonly StampId[] {
  if (!rules) return NONE;
  const { won } = state.album;
  const at = new Look(state);
  let fresh: StampId[] | null = null;
  for (const [id, rule] of rules) {
    if (id in won || !holds(rule, at)) continue;
    won[id] = state.time;
    (fresh ??= []).push(id);
  }
  return fresh ?? NONE;
}
const NONE: readonly StampId[] = [];

/** Something has happened. Returns the stamps that it has won. */
export function happened(state: GameState, e: GameEvent): readonly StampId[] {
  if (e.type === 'phase' && e.phase === 'board' && e.level === 0) for (const key in state.album.memo) if (key.startsWith('.')) delete state.album.memo[key];
  return ask(state, ON.get(e.type), (rule, at) => rule(e, at));
}
/** The player has asked for something and got this answer. */
export const answered = (state: GameState, c: Command, answer: Refusal | null): readonly StampId[] => (c.type === 'pullAway' || c.type === 'rush' ? ask(state, ASKED, (rule, at) => rule(c, answer, at)) : NONE);
/** Time has gone by. */
export const waited = (state: GameState, dt: number): readonly StampId[] => (stageOf(state) === 'queue' ? ask(state, WAITS, (rule, at) => rule(at, dt)) : NONE);

// What there is to see

export interface StampGlance extends StampDef {
  id: StampId;
  /** Seconds of play after which it was won. null = not yet. */
  won: number | null;
}
export interface PageGlance {
  id: PageId;
  title: string;
  about: string;
  /** Not before its act has begun: nobody should learn from the album what is still to come. One of its stamps, from an earlier game, opens it, too. */
  open: boolean;
  stamps: readonly StampGlance[];
}
export interface AlbumGlance {
  pages: readonly PageGlance[];
  found: number;
  of: number;
}

/** The whole book as it is now. */
export function glanceAtAlbum(state: { readonly layers: Readonly<Record<string, unknown>>; readonly album: { readonly won: Readonly<Record<string, number>> } }): AlbumGlance {
  const { won } = state.album;
  const over = (state.layers['city'] as { stage?: string } | undefined)?.stage;
  const pages = PAGES.map((p): PageGlance => {
    const stamps = STAMPS.filter((s) => s.page === p.id).map((s) => ({ ...s, won: won[s.id] ?? null }));
    const begun = p.id === 'last' ? over !== undefined && over !== 'work' : p.id in state.layers;
    return { ...p, open: begun || stamps.some((s) => s.won !== null), stamps };
  });
  return { pages, found: STAMPS.filter((s) => s.id in won).length, of: STAMPS.length };
}
export const isStamp = (id: string): id is StampId => STAMPS.some((s) => s.id === id);

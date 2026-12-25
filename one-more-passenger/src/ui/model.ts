import type { Game, Glance } from '../core/index.ts';

/** A part on a hook, as the wall shows it. */
export interface OfferView {
  id: string;
  name: string;
  /** One line: what it does. */
  about: string;
  /** 0..3: also the number key, less one. */
  hook: number;
  price: number;
  /** What it cost before haggling. Struck through if it is more than the price. */
  full: number;
  affordable: boolean;
  /** Trips until it can be bought: 0 = now, null = nobody knows yet. */
  trips: number | null;
  /** Levels bought so far. */
  owned: number;
}

export interface GoalView {
  id: string;
  /** So many people at once. */
  at: number;
  name: string;
  /** The most so far, and how far that is on the way from the last goal, 0..1. */
  best: number;
  share: number;
  /** Who and what waits there, by id. */
  kinds: readonly string[];
  parts: readonly string[];
  /** What they are called: the first of each. */
  who?: string;
  what?: string;
  /** There is no number to reach: the sign shows the open road. */
  open?: boolean;
}

/** A bus around the one that the player stands in. */
export interface AboveView {
  /** 0 = the one in the street. */
  level: number;
  name: string;
  count: number;
  fill: number;
  strain: number;
  scream: boolean;
  riding: boolean;
  /** Its driver can be called through a tube: how much that would help, 0..1. null = there is no tube. */
  tube: number | null;
}

/** All that the interface knows about the game, once a frame. Plain data; `modelOf` fills it from the getters. */
export interface HudModel {
  /** People aboard. */
  count: number;
  /** 0 = at ease, 1 = it screams. */
  strain: number;
  /** How much of the room is taken, 0..1 and a little more. */
  fill: number;
  scream: boolean;
  /** Air in the lungs of the crowd: -1 empty .. 1 full. */
  air: number;
  money: number;
  /** The door is open and people get in: the trip can still grow. Otherwise the dream and the cord rest. */
  boarding: boolean;
  /** What pulling away now would bring, and how many times the plain fare that is, 1..3. */
  worth: number;
  cram: number;
  /** How much of `cram` comes from perfect shoves in a row. */
  flair: number;
  mayPullAway: boolean;
  /** How much the cord invites, 0..1. */
  invite: number;
  goal: GoalView | null;
  offers: readonly OfferView[];
  /** What follows: only its outline is shown. `nextAt`: so many people at once make it come, null = something else does. */
  next: string | null;
  nextAt: number | null;
  /** Inside of another bus: those around, the outermost first; and how much they want the player back, 0..1. */
  above: readonly AboveView[];
  callsUp: number;
  /** The horn that can be blown now and has no cab to sit on: the part's id. Only in the city. */
  horn: string | null;
}

export function emptyModel(): HudModel {
  return { count: 0, strain: 0, fill: 0, scream: false, air: 0, money: 0, boarding: true, worth: 0, cram: 1, flair: 0, mayPullAway: false, invite: 0, goal: null, offers: [], next: null, nextAt: null, above: [], callsUp: 0, horn: null };
}

/** Where something is going on at the stop, there is a moment to go: the cord knows it. */
function calls(g: Glance | null): number {
  if (!g || g.pot <= 0) return 0;
  if (g.exactly !== undefined) return 1;
  if (g.above !== undefined) return (g.left ?? 0) < 2.5 ? 1 : 0.65;
  return g.melts && g.shoo === undefined ? 0.5 + 0.5 * (g.rest ?? 0) : 0;
}

/** ATTACH (T17): `hud.update(dt, modelOf(game))`, once a frame. It is about the bus of that view of the game, see `src/game/view.ts`. */
export function modelOf(game: Game): HudModel {
  const { bus, worth, goal, wall } = game;
  const boarding = bus.phase === 'board';
  return {
    count: game.live().people,
    strain: Math.min(1, game.strain()),
    fill: game.live().fill,
    scream: bus.scream !== null,
    air: game.breath.air,
    money: game.state.money,
    boarding,
    worth: worth.total,
    cram: worth.cram + worth.flair,
    flair: worth.flair,
    mayPullAway: game.mayPullAway,
    invite: game.mayPullAway ? Math.min(1, Math.max(calls(game.mood), (worth.cram - 1.15) / 1.1)) : 0,
    goal: goal && { id: goal.milestone.id, at: goal.milestone.at, name: goal.milestone.name, best: goal.best, share: goal.share, kinds: goal.kinds, parts: goal.parts, who: game.book.kinds.get(goal.kinds[0] ?? '')?.name, what: game.book.parts.get(goal.parts[0] ?? '')?.name },
    offers: wall.offers.map((o) => ({ id: o.part.id, name: o.part.name, about: o.part.about, hook: o.hook, price: o.price, full: o.full, affordable: o.affordable, trips: o.trips, owned: o.owned })),
    next: wall.next?.id ?? null,
    nextAt: (wall.next?.shown?.best ?? 0) > game.state.best ? wall.next!.shown!.best! : null,
    above: [],
    callsUp: 0,
    horn: null,
  };
}

/** 1234567 → '1,234,567'. */
export const commas = (n: number): string => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ',');

/** As long as it is short it is exact; from a million on three figures are enough: '1.23M'. */
export function short(n: number): string {
  if (n < 1e6) return commas(n);
  const i = Math.min(3, Math.floor(Math.log10(n) / 3) - 1);
  const x = n / Math.pow(10, (i + 1) * 3);
  const cut = (d: number): string => (Math.floor(x * 10 ** d) / 10 ** d).toFixed(d);
  return cut(x < 10 ? 2 : x < 100 ? 1 : 0) + 'KMBT'[i]!;
}

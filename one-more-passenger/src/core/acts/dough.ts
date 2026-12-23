import type { Refusal } from '../commands.ts';
import { room } from '../crowd.ts';
import { ACT2, AIR } from '../data/act2.ts';
import { pocketLeaves } from '../effects.ts';
import { haggle, levelsOf } from '../shop.ts';
import { flag, int, list, maybe, num, object } from '../save/shape.ts';
import type { Push } from '../shove.ts';
import type { Bus, Party, Shove } from '../state.ts';
import { bump } from '../strain.ts';
import type { World } from '../world.ts';
import type { Act } from './act.ts';
import { apart, exitAt, givesAt, keepIn, merge, radiusOf, stepPalm, stepPockets, swallow, type Dough, type Leak, type Palm, type Pocket } from './air.ts';
import {
  airOf, crewDue, crewRests, DOUGH_RULES, doughOf, drillOf, gripOf, laughFor, loudness, shareOf, stillIn, type DoughEffect,
} from './doughrules.ts';

/*
 * Act II, The Dough. Every shove drags air in with it. Air takes room that nobody pays for, and strains the bus, the more the bigger the
 * pocket. The other hand's work is to press it out: against the hand's push it goes through the dough, with weight and lag, to a vent or
 * to the door. That works while everybody breathes in, when one cannot shove anyway.
 */

/** Places in the belly are parts of it: x from 0 (cab) to 1 (door), y from 0 (floor) to 1 (roof). */
export type DoughCommand =
  /** The hand goes into the dough there, or, if it is in already, moves on. `force` 0..1. It cannot hold anybody at the door meanwhile. */
  | { type: 'knead'; x: number; y: number; force?: number }
  /** And out again. */
  | { type: 'lift' }
  /** Puts a vent (0 = the first one) to another place along the roof. At any time. */
  | { type: 'place'; vent: number; x: number };

/** Sizes are 0..1 for eye and ear, 1 = a tenth of the room or more. */
export type DoughEvent =
  /** The mechanic has bolted on whatever still hung on the old wall, and the hundredth passenger has become the first conductor. Told just before 'act'. */
  | { type: 'gifts'; parts: readonly string[] }
  /** A shove has dragged air in: a new pocket, or (`into`) more for one that is there. It is on its way in from this opening. */
  | { type: 'air'; level: number; pocket: number; into: boolean; opening: string; x: number; y: number; size: number }
  /** Two pockets have touched. The first is now as big as both. */
  | { type: 'merged'; level: number; pocket: number; gone: number; x: number; y: number; size: number }
  /** Pfffft: a pocket is getting out, for so many seconds; it is over with 'aired'. `vent` = null: through the door. `mine`: the hand has pressed it. `coins` = what they throw in for it. */
  | { type: 'pfft'; level: number; pocket: number; mine: boolean; vent: number | null; x: number; y: number; size: number; seconds: number; coins: number }
  | { type: 'aired'; level: number; pocket: number }
  /** A conductor has shoved somebody in; the shove itself has just been told as 'shoved'. `who`: 0 is the first. */
  | { type: 'crew'; level: number; who: number; together: boolean; shove: Shove }
  /** The piston knocks a pocket towards the place that is given. */
  | { type: 'piston'; level: number; pocket: number; x: number; y: number; toX: number; toY: number }
  /** The safety pin: this pocket has burst instead of the bus ('rescued' follows). */
  | { type: 'pinned'; level: number; pocket: number; x: number; y: number; size: number }
  /** Children have crawled into it: a part of it is gone. */
  | { type: 'plugged'; level: number; pocket: number; from: string; party?: Party }
  /** A team pushes from inside. */
  | { type: 'scrum'; level: number; from: string }
  | { type: 'placed'; vent: number; x: number };

const onStreet = (bus: Bus): boolean => bus.level === 0;
/** Seconds that a pocket takes to get out. */
export const flowOf = (share: number): number => AIR.flow[0] + (AIR.flow[1] - AIR.flow[0]) * loudness(share) ** 1.25;

function dragged(w: World, bus: Bus, parties: readonly Party[], quality: number): number {
  const { best, worst } = AIR.drag;
  const load = parties.reduce((n, p) => n + p.load * (w.book.kinds.get(p.kind)?.air ?? 1), 0);
  return load * (worst + (best - worst) * quality) * w.live(bus).sheet.draft;
}

/** Air comes in behind them, and what is near the opening is pushed further in. */
function dragIn(w: World, s: Dough, bus: Bus, shove: Shove): void {
  const all = w.live(bus).sheet.room;
  const [x, y] = AIR.entry[shove.opening] ?? AIR.entry['door']!;
  const strong = Math.min(1, 0.5 + (8 * room(shove.parties)) / all);
  for (const p of s.pockets) {
    const near = 1 - apart(p.x, p.y, x, y) / AIR.shoveFrom;
    if (near > 0) p.vx += (x > 0.5 ? -1 : 1) * AIR.carry * strong * near;
  }
  const size = dragged(w, bus, shove.parties, shove.quality);
  if (!(size > 0)) return;
  const id = w.state.nextId++;
  // Not all of them the same way: the number of the pocket decides, not dice.
  const aside = ((id * 0.618) % 1) - 0.5;
  const fresh: Pocket = { id, x, y: y + 0.24 * aside, vx: (x > 0.5 ? -1 : 1) * AIR.carry, vy: 0.5 * aside, size, mine: false };
  keepIn(fresh, radiusOf(size / all));
  let into: Pocket | null = null;
  if (s.pockets.length >= AIR.most) {
    into = s.pockets.reduce((a, b) => (apart(a.x, a.y, x, y) <= apart(b.x, b.y, x, y) ? a : b));
    swallow(into, fresh, all);
  } else s.pockets.push(fresh);
  const p = into ?? fresh;
  w.touch(bus);
  w.emit({ type: 'air', level: bus.level, pocket: p.id, into: into !== null, opening: shove.opening, x: p.x, y: p.y, size: loudness(p.size / all) });
}

function letOut(w: World, s: Dough, bus: Bus, p: Pocket, via: number): void {
  const { sheet } = w.live(bus);
  const share = p.size / sheet.room;
  const seconds = flowOf(share);
  s.pockets = s.pockets.filter((q) => q !== p);
  s.leaving.push({ id: p.id, x: p.x, y: p.y, size: p.size, left: p.size, seconds, via });
  const laugh = laughFor(w, bus, share, via, p.mine);
  const key = `${dough.id}.air`;
  bus.trip.used[key] = (bus.trip.used[key] ?? 0) + laugh;
  w.state.stats.pffts++;
  // Whoever kneads works, too, and the mechanic has a soft spot for bakers.
  if (p.mine) haggle(w, AIR.work);
  w.emit({ type: 'pfft', level: bus.level, pocket: p.id, mine: p.mine, vent: via < 0 ? null : via, x: p.x, y: p.y, size: loudness(share), seconds, coins: Math.round(laugh * sheet.fare) });
  pocketLeaves(w, bus);
}

function knead(w: World, s: Dough, c: { x: number; y: number; force?: number }): Refusal | null {
  const { bus } = w.state;
  const { x, y, force = 1 } = c;
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1 && force >= 0 && force <= 1)) return 'out-of-reach';
  if (w.focus !== bus || bus.phase !== 'board') return 'not-now';
  if (bus.hand) return 'hand-full';
  if (s.palm) {
    [s.palm.toX, s.palm.toY, s.palm.force] = [x, y, force];
    return null;
  }
  s.palm = { x, y, toX: x, toY: y, vx: 0, vy: 0, force, press: 0 };
  bus.trip.strokes++;
  w.state.stats.strokes++;
  return null;
}

function place(w: World, s: Dough, vent: number, x: number): Refusal | null {
  const at = [...gripOf(w, w.state.bus, s).vents];
  if (!Number.isInteger(vent) || vent < 0 || vent >= at.length) return 'nothing-to-use';
  if (!(x >= 0.04 && x <= 0.96)) return 'out-of-reach';
  if (at.some((other, i) => i !== vent && Math.abs(other - x) < AIR.ventGap)) return 'no-such-opening';
  at[vent] = x;
  s.vents = at;
  w.touch(w.state.bus);
  w.emit({ type: 'placed', vent, x });
  return null;
}

export const dough: Act<Dough> = {
  id: 'dough',
  content: ACT2,
  rules: DOUGH_RULES,

  begin(w) {
    // Nobody shops for shoehorns with a thousand people waiting: the mechanic clears the old wall, and bolts on what is left of it.
    const { state, book } = w;
    const parts: string[] = [];
    for (const part of book.parts.values()) {
      if (book.actOf.get(part.id) === dough.id || part.more || (state.parts[part.id] ?? 0) >= levelsOf(part)) continue;
      state.parts[part.id] = levelsOf(part);
      parts.push(part.id);
    }
    state.hooks.fill(null);
    state.parts['crew'] = 1;
    w.emit({ type: 'gifts', parts });
    return { pockets: [], leaving: [], palm: null, vents: [] };
  },

  shape() {
    const [at, speed, size, id] = [num(0, 1), num(-1e3, 1e3), num(0, 1e9), int(1, Number.MAX_SAFE_INTEGER)];
    return object<Dough>({
      pockets: list(object<Pocket>({ id, x: at, y: at, vx: speed, vy: speed, size, mine: flag }), AIR.most),
      leaving: list(object<Leak>({ id, x: at, y: at, size, left: size, seconds: num(0.01, 60), via: int(-1, AIR.vents.length - 1) }), 100),
      palm: maybe(object<Palm>({ x: at, y: at, toX: at, toY: at, vx: speed, vy: speed, force: at, press: at })),
      vents: list(at, AIR.vents.length),
    });
  },

  faults(w, s) {
    const found: string[] = [];
    const ids = [...s.pockets, ...s.leaving].map((p) => p.id);
    if (new Set(ids).size !== ids.length || ids.some((id) => id >= w.state.nextId)) found.push('the names of the pockets');
    if (s.leaving.some((l) => l.left > l.size)) found.push('air that leaves');
    if (s.palm && (w.state.bus.phase !== 'board' || w.state.bus.hand)) found.push('a hand in the dough');
    return found;
  },

  effects: (w, _s, bus) => (onStreet(bus) ? [w.book.tie(dough.id, { type: 'air' } satisfies DoughEffect)] : []),
  aboard: (_w, s, bus) => (onStreet(bus) ? { people: 0, load: 0, dead: airOf(s) } : null),
  drags: (w, _s, bus, push: Push) => (onStreet(bus) ? dragged(w, bus, push.parties, push.quality) : 0),

  strain(w, s, bus) {
    if (!onStreet(bus) || s.pockets.length === 0) return 0;
    const { room: all } = w.live(bus).sheet;
    const { phase } = w.state.breath;
    const full = 0.7 + 0.3 * givesAt(phase);
    return AIR.strain * full * s.pockets.reduce((n, p) => n + Math.min(AIR.strainTo, p.size / all) ** 2, 0);
  },

  command(w, s, c) {
    if (c.type === 'knead') return knead(w, s, c);
    if (c.type === 'place') return place(w, s, c.vent, c.x);
    if (c.type !== 'lift') return undefined;
    if (!s.palm) return 'hand-empty';
    s.palm = null;
    return null;
  },

  shoved: (w, s, bus, shove) => void (onStreet(bus) && dragIn(w, s, bus, shove)),

  step(w, s, dt) {
    const { bus } = w.state;
    // One hand: whoever takes somebody to the door has let go of the dough.
    if (s.palm && (bus.phase !== 'board' || bus.hand)) s.palm = null;
    if (s.palm) {
      stepPalm(s.palm, dt);
      const rough = 1 - (givesAt(w.state.breath.phase) - AIR.hand.onExhale) / (1 - AIR.hand.onExhale);
      if (rough > 0.02) bump(w, bus, 'knead', AIR.hand.shock * rough * s.palm.press * (0.3 + w.live(bus).fill) * dt);
    }
    if (s.pockets.length > 0) {
      const all = w.live(bus).sheet.room;
      const grip = gripOf(w, bus, s);
      stepPockets(w, s, all, grip, dt);
      for (const { into, gone } of merge(s, all)) {
        w.emit({ type: 'merged', level: 0, pocket: into.id, gone, x: into.x, y: into.y, size: loudness(into.size / all) });
      }
      if (bus.phase === 'board') for (const p of [...s.pockets]) {
        const via = exitAt(p, radiusOf(p.size / all), grip.vents);
        if (via !== null) letOut(w, s, bus, p, via);
      }
    }
    if (s.leaving.length === 0) return;
    for (const l of s.leaving) {
      const before = stillIn(l);
      l.left = Math.max(0, l.left - (l.size * dt) / l.seconds);
      if (stillIn(l) !== before) w.touch(bus);
      if (l.left === 0) w.emit({ type: 'aired', level: 0, pocket: l.id });
    }
    if (s.leaving.some((l) => l.left === 0)) s.leaving = s.leaving.filter((l) => l.left > 0);
  },

  gone(w, s, bus, _parties, why) {
    if (!onStreet(bus) || why === 'missed' || why === 'spilled') return;
    [s.pockets, s.leaving, s.palm] = [[], [], null];
    w.touch(bus);
  },
};

/** What the view shows and a player sees of the belly. Null before Act II. */
export interface Belly {
  /** Air among the people: round, `r` belly heights across the middle. `share` of the room of the bus. */
  pockets: { id: number; x: number; y: number; r: number; share: number; vx: number; vy: number }[];
  /** On their way out, shrinking. `done` 0..1; `vent` = null: through the door. */
  leaving: { id: number; x: number; y: number; r: number; done: number; vent: number | null }[];
  /** Where the vents are along the roof. */
  vents: number[];
  /** The hand in the dough, where it really is, and how hard it presses. */
  hand: { x: number; y: number; press: number } | null;
  /** How far the hand reaches, in belly heights. */
  reach: number;
  /** How willingly the dough gives now, 0..1: high while they breathe in. */
  gives: number;
  /** Share of the room that is air. */
  air: number;
  /** The conductors, and in how many bars each of them shoves again. null = has nothing to do. */
  crew: { who: number; inBars: number | null }[];
}

export function bellyOf(w: World): Belly | null {
  const s = doughOf(w);
  if (!s) return null;
  const { bus } = w.state;
  const { sheet, effects } = w.live(bus);
  const r = (size: number): number => radiusOf(size / sheet.room);
  const { bar, phase } = w.state.breath;
  const drill = drillOf(w, bus);
  const crew: Belly['crew'] = [];
  for (const x of effects) {
    if (x.effect.type !== 'crew') continue;
    const idle = bus.phase !== 'board' || crewRests(w, bus, x.effect, x.n);
    for (let who = 0; who < x.n; who++) {
      let inBars: number | null = null;
      for (let k = 0; k < 4 && inBars === null && !idle; k++) {
        const beat = crewDue(bar + k, who, drill);
        if (beat !== null && k + beat / 9 > phase) inBars = k + beat / 9 - phase;
      }
      crew.push({ who, inBars });
    }
  }
  return {
    pockets: s.pockets.map((p) => ({ id: p.id, x: p.x, y: p.y, r: r(p.size), share: p.size / sheet.room, vx: p.vx, vy: p.vy })),
    leaving: s.leaving.map((l) => ({ id: l.id, x: l.x, y: l.y, r: r(l.left), done: 1 - l.left / l.size, vent: l.via < 0 ? null : l.via })),
    vents: [...gripOf(w, bus, s).vents], hand: s.palm && { x: s.palm.x, y: s.palm.y, press: s.palm.press }, reach: AIR.hand.reach * gripOf(w, bus, s).wide,
    gives: givesAt(phase), air: shareOf(w, bus, s), crew,
  };
}

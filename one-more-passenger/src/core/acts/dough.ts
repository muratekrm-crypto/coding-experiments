import type { Refusal } from '../commands.ts';
import { room } from '../crowd.ts';
import { earn } from '../fares.ts';
import { ACT2, AIR, AWAY } from '../data/act2.ts';
import { pocketLeaves } from '../effects.ts';
import { clearWall, haggle } from '../shop.ts';
import { mayPullAway, pullAway } from '../trip.ts';
import { flag, int, list, maybe, num, object } from '../save/shape.ts';
import type { Push } from '../shove.ts';
import type { Bus, Party, Shove } from '../state.ts';
import { bump, strainOf } from '../strain.ts';
import type { World } from '../world.ts';
import type { Act } from './act.ts';
import { apart, exitAt, givesAt, keepIn, merge, radiusOf, stepPalm, stepPockets, swallow, swipe, wayOut, type Dough, type Leak, type Palm, type Pocket } from './air.ts';
import {
  airOf, corkFor, crewDone, crewDue, crewRests, DOUGH_RULES, doughOf, drillOf, gripOf, laughFor, loudness, oneOfThem, reliefOf, relieved, shareOf, stillIn, type DoughEffect,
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
  /** The player is there: has moved the mouse, or looks at the wall. Does nothing but that the conductors keep their hands off the cord. */
  | { type: 'here' }
  /** The game was closed, or out of sight, for so many seconds of the clock on the wall. The conductors have gone on without it. */
  | { type: 'away'; seconds: number }
  /** Puts a vent (0 = the first one) to another place along the roof. At any time. */
  | { type: 'place'; vent: number; x: number };

/** Sizes are 0..1 for eye and ear, 1 = a tenth of the room or more. */
export type DoughEvent =
  /** The mechanic has bolted on whatever still hung on the old wall; in Act II the hundredth passenger has also become the first conductor. Told just before 'act'. */
  | { type: 'gifts'; parts: readonly string[] }
  /** A shove has dragged air in: a new pocket, or (`into`) more for one that is there. It is on its way in from this opening. */
  | { type: 'air'; level: number; pocket: number; into: boolean; opening: string; x: number; y: number; size: number }
  /** Two pockets have touched. The first is now as big as both. `coins`: with the soda siphon it fizzes, and they throw something in. */
  | { type: 'merged'; level: number; pocket: number; gone: number; x: number; y: number; size: number; coins: number }
  /**
   * A swipe has sent a pocket flying. `dx`, `dy`: its direction in belly heights (length 1), `hard` 0..1, `well`: they were breathing in, and it goes far.
   * `to`: where it will get out if nothing stops it: the number of a vent, -1 = the door, null = nowhere yet.
   */
  | { type: 'flick'; level: number; pocket: number; x: number; y: number; dx: number; dy: number; hard: number; size: number; well: boolean; to: number | null }
  /** Pfffft: a pocket is getting out, for so many seconds; it is over with 'aired'. `vent` = null: through the door. `mine`: the hand has pressed it. `coins` = what they throw in for it. */
  | { type: 'pfft'; level: number; pocket: number; mine: boolean; vent: number | null; x: number; y: number; size: number; seconds: number; coins: number; /** The champagne cork has gone with it. */ cork: boolean }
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
  | { type: 'placed'; vent: number; x: number }
  /** The foghorn has sounded: so many conductors have shoved at once (0 = they had nothing left to do). Their 'crew' came just before. */
  | { type: 'mustered'; level: number; from: string; men: number }
  /** On the waxed floor everybody has turned round once. */
  | { type: 'waltz'; level: number; from: string }
  /** Nobody has touched anything for a while, and the conductors have pulled their own cord. `paid` and `phase` come just before. */
  | { type: 'relief'; level: number; from: string; people: number }
  /** The player is back, and this is what the conductors have put aside. It is in the purse already. `hours` that they were alone. */
  | { type: 'sack'; coins: number; hours: number };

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
  const fresh: Pocket = { id, x, y: y + 0.24 * aside, vx: (x > 0.5 ? -1 : 1) * AIR.carry, vy: 0.5 * aside, size, mine: false, fly: 0 };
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
  const cork = corkFor(w, bus, share, p.mine);
  const laugh = laughFor(w, bus, share, via, p.mine) * (cork?.effect.times ?? 1);
  if (cork) bus.trip.used[cork.key] = 1;
  const key = `${dough.id}.air`;
  bus.trip.used[key] = (bus.trip.used[key] ?? 0) + laugh;
  w.state.stats.pffts++;
  w.state.stats.bestPfft = Math.max(w.state.stats.bestPfft, seconds);
  // Whoever kneads works, too, and the mechanic has a soft spot for bakers.
  if (p.mine) haggle(w, AIR.work);
  w.emit({ type: 'pfft', level: bus.level, pocket: p.id, mine: p.mine, vent: via < 0 ? null : via, x: p.x, y: p.y, size: loudness(share), seconds, coins: Math.round(laugh * sheet.fare), cork: cork !== undefined });
  pocketLeaves(w, bus, p.mine);
}

/** The pocket that a hand lies on without moving, while they breathe in: a little of it gets out. */
function seeping(w: World, s: Dough, bus: Bus): Pocket | null {
  const h = s.palm;
  if (!h || h.press < 0.6 || Math.hypot(h.vx, h.vy) > AIR.hand.still || givesAt(w.state.breath.phase) < 0.6) return null;
  const { room: all } = w.live(bus).sheet;
  return s.pockets.find((p) => p.fly <= 0 && apart(p.x, p.y, h.x, h.y) < radiusOf(p.size / all)) ?? null;
}

function knead(w: World, s: Dough, c: { x: number; y: number; force?: number }): Refusal | null {
  const { bus } = w.state;
  const { x, y, force = 1 } = c;
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1 && force >= 0 && force <= 1)) return 'out-of-reach';
  if (w.focus !== bus || bus.phase !== 'board') return 'not-now';
  if (bus.hand) return 'hand-full';
  if (s.palm) {
    if (apart(s.palm.toX, s.palm.toY, x, y) > 0.004) s.idle = 0;
    s.palm.force = force;
    const grip = gripOf(w, bus, s);
    const { phase } = w.state.breath;
    const { room: all } = w.live(bus).sheet;
    for (const f of swipe(s, s.palm, x, y, all, grip, phase)) {
      const well = givesAt(phase, grip.warm) > 0.6;
      if (!well) bump(w, bus, 'knead', AIR.swipe.shock * grip.gentle * (0.3 + w.live(bus).fill));
      const { pocket: p, dx, dy, hard, to } = f;
      w.emit({ type: 'flick', level: bus.level, pocket: p.id, x: p.x, y: p.y, dx, dy, hard, size: loudness(p.size / all), well, to });
    }
    return null;
  }
  s.palm = { x, y, toX: x, toY: y, vx: 0, vy: 0, force, press: 0, wayX: 0, wayY: 0 };
  s.idle = 0;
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

/** Acts in which the conductors may take over the bus. In the third one they also do it for somebody who has fallen asleep inside. */
const TAKEN_OVER: readonly string[] = ['dough', 'inside'];

/** A newcomer has been asked for something and is on the way there, or still looking for it. */
const waited = (w: World, bus: Bus): boolean => w.acts.some((act) => act.waits?.(w, w.layer(act), bus));

/** The conductors pull away by themselves when nobody else does anything. They are careful, and leave early. */
function relieve(w: World, s: Dough, bus: Bus): void {
  const x = reliefOf(w, bus);
  if (!x || s.idle < x.effect.after || bus.phase !== 'board' || bus.hand || w.focus.hand || !TAKEN_OVER.includes(w.act.id) || waited(w, bus)) return;
  const late = bus.since > AWAY.patience;
  if (!mayPullAway(w, bus)) return void (late && oneOfThem(w, bus));
  const { people } = w.live(bus);
  if (bus.scream === null && !late && !crewDone(w, bus) && strainOf(w, bus) < AWAY.dread) return;
  relieved(bus, x);
  if (pullAway(w, bus) === null) w.emit({ type: 'relief', level: bus.level, from: x.from, people });
}

/** What they have put aside, in trips like the last ones: more for the first hour than for the eighth. */
function cameBack(w: World, bus: Bus, seconds: number): Refusal | null {
  if (!(seconds >= 0)) return 'not-now';
  if (!reliefOf(w, bus)) return 'nothing-to-use';
  const { incomes } = w.state.stats;
  if (seconds < AWAY.least || incomes.length === 0) return 'not-now';
  const hours = Math.min(AWAY.most, seconds) / 3600;
  const usual = incomes.reduce((a, b) => a + b, 0) / incomes.length;
  const coins = Math.round(usual * AWAY.trips * (1 - Math.exp(-hours / AWAY.slow)));
  earn(w, coins);
  w.emit({ type: 'sack', coins, hours });
  w.emit({ type: 'save', why: 'trip' });
  return null;
}

export const dough: Act<Dough> = {
  id: 'dough',
  content: ACT2,
  rules: DOUGH_RULES,

  begin(w) {
    clearWall(w);
    w.state.parts['crew'] = 1;
    return { pockets: [], leaving: [], palm: null, vents: [], idle: 0 };
  },

  shape() {
    const [at, speed, size, id] = [num(0, 1), num(-1e3, 1e3), num(0, 1e9), int(1, Number.MAX_SAFE_INTEGER)];
    return object<Dough>({
      pockets: list(object<Pocket>({ id, x: at, y: at, vx: speed, vy: speed, size, mine: flag, fly: num(0, 9) }), AIR.most),
      leaving: list(object<Leak>({ id, x: at, y: at, size, left: size, seconds: num(0.01, 60), via: int(-1, AIR.vents.length - 1) }), 100),
      palm: maybe(object<Palm>({ x: at, y: at, toX: at, toY: at, vx: speed, vy: speed, force: at, press: at, wayX: speed, wayY: speed })),
      vents: list(at, AIR.vents.length), idle: num(0, 1e9),
    });
  },

  faults(w, s) {
    const found: string[] = [];
    const ids = [...s.pockets, ...s.leaving].map((p) => p.id);
    if (new Set(ids).size !== ids.length || ids.some((id) => id >= w.state.nextId)) found.push('the names of the pockets');
    if (s.leaving.some((l) => l.left > l.size)) found.push('air that leaves');
    if (s.palm && (w.state.bus.phase !== 'board' || w.state.bus.hand || w.focus !== w.state.bus)) found.push('a hand in the dough');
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
    if (c.type === 'here') return null;
    if (c.type === 'away') return cameBack(w, w.state.bus, c.seconds);
    if (c.type !== 'lift') return undefined;
    if (!s.palm) return 'hand-empty';
    s.palm = null;
    return null;
  },

  // A hand that lies still in the dough is no hand: `knead` sees to that.
  touched: (_w, s, c) => void (c.type !== 'knead' && (s.idle = 0)),

  shoved: (w, s, bus, shove) => void (onStreet(bus) && dragIn(w, s, bus, shove)),

  step(w, s, dt) {
    const { bus } = w.state;
    s.idle = Math.min(1e9, s.idle + dt);
    relieve(w, s, bus);
    // One hand: whoever takes somebody to the door, or goes inside, has let go of the dough.
    if (s.palm && (bus.phase !== 'board' || bus.hand || w.focus !== bus)) s.palm = null;
    if (s.palm) {
      stepPalm(s.palm, dt);
      const rough = 1 - (givesAt(w.state.breath.phase) - AIR.hand.onExhale) / (1 - AIR.hand.onExhale);
      if (rough > 0.02) bump(w, bus, 'knead', AIR.hand.shock * gripOf(w, bus, s).gentle * rough * s.palm.press * (0.3 + w.live(bus).fill) * dt);
    }
    if (s.pockets.length > 0) {
      const all = w.live(bus).sheet.room;
      const grip = gripOf(w, bus, s);
      stepPockets(w, s, all, grip, dt);
      for (const { into, gone, small } of merge(s, all)) {
        // As much air as before, but added up in another order: the last digit has to be the one that a loaded game finds.
        w.touch(bus);
        const fizz = into.mine && bus.phase === 'board' ? w.live(bus).effects.find((x) => x.effect.type === 'fizz') : undefined;
        const coins = fizz ? (fizz.effect as Extract<DoughEffect, { type: 'fizz' }>).times * laughFor(w, bus, small / all, -1, true) : 0;
        if (coins > 0) bus.trip.used[`${dough.id}.air`] = (bus.trip.used[`${dough.id}.air`] ?? 0) + coins;
        w.emit({ type: 'merged', level: 0, pocket: into.id, gone, x: into.x, y: into.y, size: loudness(into.size / all), coins: Math.round(coins * w.live(bus).sheet.fare) });
      }
      const seeps = bus.phase === 'board' ? seeping(w, s, bus) : null;
      if (seeps) {
        const [part, least] = AIR.hand.seep;
        seeps.size = Math.max(0, seeps.size - Math.max(part * seeps.size, least * all) * dt);
        seeps.mine = true;
        w.touch(bus);
        if (seeps.size < AIR.hand.rest * all) letOut(w, s, bus, seeps, wayOut(seeps.x, seeps.y, grip.vents).via);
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
  /** The pocket that a still hand squeezes a little air out of just now, by id. */
  seeps: number | null;
  /** How far the hand reaches, in belly heights. */
  reach: number;
  /** How willingly the dough gives now, 0..1: high while they breathe in. */
  gives: number;
  /** Share of the room that is air. */
  air: number;
  /** The conductors, and in how many bars each of them shoves again. null = has nothing to do. */
  crew: { who: number; inBars: number | null }[];
  /** With a cord of their own: seconds until the conductors take over, 0 = the bus is theirs until the player does something. null = they have none, or wait for somebody who is asked in for the first time. */
  relief: number | null;
}

function reliefIn(w: World, bus: Bus, s: Dough): number | null {
  const x = TAKEN_OVER.includes(w.act.id) && !waited(w, bus) ? reliefOf(w, bus) : undefined;
  return x ? Math.max(0, x.effect.after - s.idle) : null;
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
    vents: [...gripOf(w, bus, s).vents], hand: s.palm && { x: s.palm.x, y: s.palm.y, press: s.palm.press }, seeps: bus.phase === 'board' ? (seeping(w, s, bus)?.id ?? null) : null, reach: AIR.hand.reach * gripOf(w, bus, s).wide,
    gives: givesAt(phase, gripOf(w, bus, s).warm), relief: reliefIn(w, bus, s), air: shareOf(w, bus, s), crew,
  };
}

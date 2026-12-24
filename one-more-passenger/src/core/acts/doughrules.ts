import { judge } from '../breath.ts';
import { REGULAR } from '../content.ts';
import { AIR, AWAY, CREW } from '../data/act2.ts';
import type { Effect, InForce, Own, Rules } from '../effects.ts';
import type { Antic } from '../events.ts';
import { fromActs, makeParty } from '../queue.ts';
import type { Live } from '../live.ts';
import { helpingHand } from '../shove.ts';
import type { Bus, Party } from '../state.ts';
import { lot, stake, wanted } from '../stops.ts';
import { bump, calm } from '../strain.ts';
import type { World } from '../world.ts';
import { apart, nudge, wayOut, type Dough, type Grip, type Leak, type Pocket } from './air.ts';

/** What the parts, the people and the stops of Act II do. `air` itself is always in force. */
export type DoughEffect =
  | { type: 'air' }
  /**
   * So many conductors as it has levels, until the bus is this full, and `more` for each of them. They bring ordinary people from further
   * back, this share of the room at a time. `rough`: their share of the usual shock. `trip`: shoves that each of them is good for in a trip.
   */
  | { type: 'crew'; upTo: number; more: number; armful: number; rough: number; trip: number }
  /** They shove all at once, on the long beat of every so many bars. */
  | { type: 'drill'; every: number; quality: number }
  /** One more way out along the roof for each level. */
  | { type: 'vent' }
  /** The hand in the dough reaches wider and presses harder. */
  | { type: 'palm'; wide: number; force: number }
  /** Everything slides further. */
  | { type: 'oil'; glide: number }
  /** Air drifts to the middle; to the vents, from near. */
  | { type: 'lace'; speed: number }
  | { type: 'suck'; speed: number }
  /** Pffffts through a vent bring so many times more. So do all of them with a band aboard. */
  | { type: 'organ'; times: number }
  | { type: 'tune'; times: number }
  /** Knocks the biggest pocket towards the nearest way out. */
  | { type: 'piston'; bars: number; beat: number; speed: number }
  /** Once a trip the biggest pocket bursts instead of the bus, if it takes at least this share of the room. */
  | { type: 'pin'; least: number }
  /** They crawl into the nearest pocket: this share of it is gone. */
  | { type: 'plug'; share: number }
  /** They push from inside: every pocket goes towards the nearest way out. */
  | { type: 'scrum'; speed: number }
  /** So many seconds after the player has last done anything the conductors pull the cord themselves, as soon as they have nothing left to do. On trips on which the player has had no hand at all they sell every ticket so many times. */
  | { type: 'relief'; after: number; sells: number }
  /** The first pocket of a trip that the hand presses out is worth so many times more, if it takes at least this share of the room. */
  | { type: 'cork'; times: number; least: number }
  /** Where two pockets meet and the hand has had one of them, they throw in this many times what the smaller one would bring at the door. */
  | { type: 'fizz'; times: number }
  /** The hand keeps this much of its strength while they breathe out, and makes only this share of the shock. */
  | { type: 'glove'; warm: number; shock: number }
  /** All conductors shove at once, now, and well. */
  | { type: 'muster'; quality: number; on: { streak: number } }
  /** Everybody turns round once: nobody stands behind any door, and the next one is there. */
  | { type: 'waltz'; on: 'press' }
  // Stops
  /** It settles on every bar somewhere else, and stings on this beat unless the hand has pressed near it. After so many chases it leaves. */
  | { type: 'wasp'; chases: number; beat: number; near: number; shock: number; share: number }
  /** To be won with next to no air aboard, and a full bus. The bridge presses all air down from the roof with this speed. */
  | { type: 'flat'; air: number; press: number; share: number }
  /** Your shove comes again a bar later, by itself, as good as it was, as long as the bus is not fuller than this. */
  | { type: 'echo'; share: number; most: number; rough: number; upTo: number };

export const doughOf = (w: World): Dough | undefined => w.state.layers['dough'] as Dough | undefined;
/** What still takes room of air that is on its way out: in so many steps, so that the numbers of the bus need not be worked out anew all the time. */
const STEPS = 10;
export const stillIn = (l: Leak): number => Math.ceil((l.left / l.size) * STEPS);
export const airOf = (s: Dough): number => s.pockets.reduce((n, p) => n + p.size, 0) + s.leaving.reduce((n, l) => n + (l.size * stillIn(l)) / STEPS, 0);
export const shareOf = (w: World, bus: Bus, s: Dough): number => airOf(s) / w.live(bus).sheet.room;

const effectsOf = <T extends Effect['type']>(w: World, bus: Bus, type: T): (InForce & { effect: Extract<Effect, { type: T }> })[] =>
  w.live(bus).effects.filter((x): x is InForce & { effect: Extract<Effect, { type: T }> } => x.effect.type === type);

/** Where the vents are: where the player wants them, or else where the welder has left them. */
function ventsOf(w: World, bus: Bus, s: Dough): number[] {
  const n = effectsOf(w, bus, 'vent').reduce((sum, x) => sum + x.n, 0);
  return Array.from({ length: Math.min(n, AIR.vents.length) }, (_, i) => s.vents[i] ?? AIR.vents[i]!);
}

const grips = new WeakMap<Live, Grip>();
/** Worked out once for each set of numbers. Whoever moves a vent has to touch the bus. */
export function gripOf(w: World, bus: Bus, s: Dough): Grip {
  const live = w.live(bus);
  let grip = grips.get(live);
  if (!grip) grips.set(live, (grip = newGrip(w, bus, s)));
  return grip;
}

function newGrip(w: World, bus: Bus, s: Dough): Grip {
  const g = { wide: 1, force: 1, glide: 1, lace: 0, suck: 0, roof: 0, warm: AIR.hand.onExhale as number, gentle: 1, vents: ventsOf(w, bus, s) };
  for (const { effect: e } of w.live(bus).effects) {
    if (e.type === 'palm') [g.wide, g.force] = [g.wide * e.wide, g.force * e.force];
    if (e.type === 'oil') g.glide *= e.glide;
    if (e.type === 'lace') g.lace += e.speed;
    if (e.type === 'suck') g.suck += e.speed;
    if (e.type === 'flat') g.roof += e.press;
    if (e.type === 'glove') [g.warm, g.gentle] = [Math.max(g.warm, e.warm), g.gentle * e.shock];
  }
  return g;
}

/** 0..1, for the length and the depth of the sound. */
export const loudness = (share: number): number => Math.min(1, Math.max(0, share / AIR.full)) ** 0.7;

/** The cork is still in: this pocket would be the one that it flies out with. */
export const corkFor = (w: World, bus: Bus, share: number, mine: boolean): (InForce & { effect: Extract<DoughEffect, { type: 'cork' }> }) | undefined =>
  mine ? effectsOf(w, bus, 'cork').find((x) => get(bus, x) === 0 && share >= x.effect.least) : undefined;

/** Where a pocket gets out: what they throw in for it, in regular fares. */
export function laughFor(w: World, bus: Bus, share: number, via: number, mine: boolean): number {
  let times = mine ? 1 : AIR.alone;
  for (const { effect: e } of w.live(bus).effects) if (e.type === 'tune' || (e.type === 'organ' && via >= 0)) times *= e.times;
  return AIR.laugh * w.live(bus).sheet.room * Math.min(2, share / AIR.full) ** AIR.laughPower * times;
}

const biggest = (s: Dough): Pocket | undefined => s.pockets.reduce<Pocket | undefined>((a, b) => (a && a.size >= b.size ? a : b), undefined);
const pushOut = (p: Pocket, vents: readonly number[], speed: number): { x: number; y: number } => {
  const to = wayOut(p.x, p.y, vents);
  nudge(p, to.x - p.x, to.y - p.y, speed);
  return to;
};

const get = (bus: Bus, own: Own, what = ''): number => bus.trip.used[own.key + what] ?? 0;
const set = (bus: Bus, own: Own, what: string, n: number): number => (bus.trip.used[own.key + what] = n);
const antic = (w: World, bus: Bus, own: Own, what: Antic, n = 0, party?: Party): void =>
  w.emit({ type: 'antic', level: bus.level, mood: own.from, what, n, ...(party && { party }) });

/** Is it this conductor's turn in this bar? */
export function crewDue(bar: number, who: number, drill: Extract<DoughEffect, { type: 'drill' }> | undefined): number | null {
  if (drill) return bar % drill.every === 0 ? 6 : null;
  const r = CREW[who % CREW.length]!;
  return bar % r.every === r.bar ? r.beat : null;
}
export const drillOf = (w: World, bus: Bus): Extract<DoughEffect, { type: 'drill' }> | undefined => effectsOf(w, bus, 'drill')[0]?.effect;
/** From Act III on they do not know when to stop, but they take their time. */
const overtime = (w: World, bus: Bus) => effectsOf(w, bus, 'overtime')[0]?.effect;
/**
 * The end is not theirs: neither of the room, nor when somebody counts heads. But if the only one who can count has gone inside and stays there,
 * they go on after a while, or the bus would stand here all night and the street in it would run dry.
 */
export function crewRests(w: World, bus: Bus, e: Extract<DoughEffect, { type: 'crew' }>, n: number): boolean {
  const { fill, people, unit } = w.live(bus);
  const heads = w.focus === bus || bus.since < 2 * AWAY.patience ? wanted(w, bus) : null;
  const over = overtime(w, bus);
  return (over ? over.rest || bus.scream !== null : fill >= e.upTo + e.more * n) || (heads !== null && people > heads - 3 * unit);
}

/** Somebody from further back. Where every head counts it is one of those who are there. */
function crewParty(w: World, bus: Bus, armful: number): Party | null {
  const { room, bundle } = w.live(bus).sheet;
  const heads = Math.max(bundle, Math.round(room * armful * (overtime(w, bus)?.share ?? 1)));
  const theirs = fromActs(w, bus, heads, false);
  return theirs === undefined ? { ...makeParty(w, w.book.kinds.get(REGULAR)!), people: heads, load: heads, fare: heads } : theirs;
}

export const DOUGH_RULES: Rules<DoughEffect> = {
  air: {
    ready(_e, _own, w) {
      const s = doughOf(w)!;
      [s.pockets, s.leaving, s.palm] = [[], [], null];
    },
    pay: (_e, own, _w, bus, bill) => void (bill.tips += get(bus, own)),
  },

  crew: {
    helps(e, own, w, bus) {
      const over = overtime(w, bus);
      return own.n * (over?.trip ?? e.trip) * w.live(bus).sheet.room * e.armful * (over?.share ?? 1);
    },
    beat(e, own, w, bus, beat) {
      const { bar, phase } = w.state.breath;
      const drill = drillOf(w, bus);
      for (let who = 0; who < own.n; who++) {
        if (crewDue(bar, who, drill) !== beat || crewRests(w, bus, e, own.n)) continue;
        const quality = drill ? drill.quality : 0.1 + 0.5 * judge(phase).quality;
        const shove = helpingHand(w, bus, own.from, quality, { rough: e.rough * (overtime(w, bus)?.rough ?? 1), own: crewParty(w, bus, e.armful) });
        if (shove) w.emit({ type: 'crew', level: bus.level, who, together: drill !== undefined, shove });
      }
    },
  },

  // Read where they matter: `gripOf`, `laughFor`, `crewDue`.
  drill: {},
  vent: {},
  palm: {},
  oil: {},
  lace: {},
  suck: {},
  glove: {},
  fizz: {},
  organ: {},
  tune: {},

  piston: {
    beat(e, _own, w, bus, beat) {
      const s = doughOf(w);
      if (!s || bus.level > 0 || beat !== e.beat || w.state.breath.bar % e.bars !== 0) return;
      const p = biggest(s);
      if (!p) return;
      const to = pushOut(p, gripOf(w, bus, s).vents, e.speed);
      w.emit({ type: 'piston', level: bus.level, pocket: p.id, x: p.x, y: p.y, toX: to.x, toY: to.y });
    },
  },

  pin: {
    rescue(e, own, w, bus) {
      const s = doughOf(w);
      const p = s && bus.level === 0 ? biggest(s) : undefined;
      if (!s || !p || get(bus, own) >= own.n || p.size / w.live(bus).sheet.room < e.least) return false;
      set(bus, own, '', get(bus, own) + 1);
      s.pockets = s.pockets.filter((q) => q !== p);
      calm(bus, 1);
      w.touch(bus);
      w.emit({ type: 'pinned', level: bus.level, pocket: p.id, x: p.x, y: p.y, size: loudness(p.size / w.live(bus).sheet.room) });
      return true;
    },
  },

  plug: {
    happen(e, own, w, bus, party) {
      const s = doughOf(w);
      if (!s || bus.level > 0 || s.pockets.length === 0) return;
      const [x, y] = AIR.entry[bus.trip.last?.opening ?? 'door'] ?? AIR.entry['door']!;
      const p = s.pockets.reduce((a, b) => (apart(a.x, a.y, x, y) <= apart(b.x, b.y, x, y) ? a : b));
      p.size *= 1 - e.share;
      w.touch(bus);
      w.emit({ type: 'plugged', level: bus.level, pocket: p.id, from: own.from, ...(party && { party }) });
    },
  },

  scrum: {
    happen(e, own, w, bus) {
      const s = doughOf(w);
      if (!s || bus.level > 0) return;
      const { vents } = gripOf(w, bus, s);
      for (const p of s.pockets) pushOut(p, vents, e.speed);
      w.emit({ type: 'scrum', level: bus.level, from: own.from });
    },
  },

  cork: {},

  relief: {
    // Every ticket twice: that is only worth while in their own act. Later they are glad when everybody gets home.
    pay: (e, own, w, bus, bill) => void (w.act.id === 'dough' && get(bus, own) > 0 && bus.trip.shoves + bus.trip.strokes === 0 && (bill.share *= e.sells)),
  },

  muster: {
    happen(e, own, w, bus) {
      const crew = effectsOf(w, bus, 'crew')[0];
      if (!crew || bus.level > 0) return;
      let n = 0;
      for (let who = 0; who < crew.n && !crewRests(w, bus, crew.effect, crew.n); who++) {
        const shove = helpingHand(w, bus, crew.from, e.quality, { rough: crew.effect.rough * (overtime(w, bus)?.rough ?? 1), own: crewParty(w, bus, crew.effect.armful) });
        if (!shove) break;
        n++;
        w.emit({ type: 'crew', level: bus.level, who, together: true, shove });
      }
      w.emit({ type: 'mustered', level: bus.level, from: own.from, men: n });
    },
  },

  waltz: {
    happen(_e, own, w, bus) {
      if (bus.phase !== 'board') return;
      bus.sore = {};
      bus.next = 0;
      w.emit({ type: 'waltz', level: bus.level, from: own.from });
    },
  },

  wasp: {
    ready: (_e, own, w, bus) => land(w, bus, own),
    beat(e, own, w, bus, beat) {
      if (get(bus, own) >= e.chases) return;
      if (beat === 0) {
        land(w, bus, own);
        antic(w, bus, own, 'flies', get(bus, own) / e.chases);
      }
      if (beat !== e.beat || get(bus, own, '.calm')) return;
      bump(w, bus, own.from, e.shock * (0.4 + w.live(bus).fill));
      antic(w, bus, own, 'stings', get(bus, own) / e.chases);
    },
    step(e, own, w, bus) {
      const h = doughOf(w)?.palm;
      if (!h || h.press < 0.3 || get(bus, own, '.calm') || get(bus, own) >= e.chases) return;
      if (apart(h.x, h.y, get(bus, own, '.x'), get(bus, own, '.y')) > e.near) return;
      set(bus, own, '.calm', 1);
      const n = set(bus, own, '', get(bus, own) + 1);
      antic(w, bus, own, n >= e.chases ? 'out' : 'shooed', n / e.chases);
    },
    pay: (e, own, w, bus, bill) => void (bill.tips += (e.share * stake(w, bus) * get(bus, own)) / e.chases),
    tell(e, own, w, bus) {
      const [n, x, y] = [get(bus, own), get(bus, own, '.x'), get(bus, own, '.y')];
      if (n >= e.chases) return { rest: 1 };
      return { rest: n / e.chases, prize: e.share * stake(w, bus), at: { x, y }, ...(!get(bus, own, '.calm') && { press: { x, y } }) };
    },
  },

  flat: {
    pay: (e, _own, w, bus, bill) => void (bill.tips += e.share * stake(w, bus) * flatness(e, w, bus) * Math.min(1, w.live(bus).packed) ** 2),
    tell: (e, _own, w, bus) => ({ prize: e.share * stake(w, bus), rest: flatness(e, w, bus), flat: true }),
  },

  echo: {
    shoved(_e, own, w, bus, shove) {
      if (shove.by !== 'you') return;
      const { bar, phase } = w.state.breath;
      const i = [0, 1, 2, 3].find((k) => !get(bus, own, `.at${k}`));
      if (i === undefined) return;
      set(bus, own, `.at${i}`, bar + phase + 1);
      set(bus, own, `.good${i}`, shove.quality);
    },
    step(e, own, w, bus) {
      const now = w.state.breath.bar + w.state.breath.phase;
      for (let k = 0; k < 4; k++) {
        const at = get(bus, own, `.at${k}`);
        if (!at || now < at) continue;
        set(bus, own, `.at${k}`, 0);
        const good = get(bus, own, `.good${k}`);
        const shove = w.live(bus).fill < e.upTo ? helpingHand(w, bus, own.from, good, { rough: e.rough }) : null;
        if (!shove) continue;
        set(bus, own, '', Math.min(e.most, get(bus, own) + e.share * good));
        antic(w, bus, own, 'echo', good, shove.parties[0]);
      }
    },
    pay: (_e, own, w, bus, bill) => void (bill.tips += get(bus, own) * stake(w, bus)),
    tell: (_e, own, _w, bus) => ({ echoes: [0, 1, 2, 3].map((k) => get(bus, own, `.at${k}`)).filter((at) => at > 0).sort((a, b) => a - b) }),
  },
};

/** Whether the conductors have a cord of their own, and how long they wait before they use it. */
export const reliefOf = (w: World, bus: Bus): (InForce & { effect: Extract<DoughEffect, { type: 'relief' }> }) | undefined => effectsOf(w, bus, 'relief')[0];
/** They have pulled it: from now on this trip is theirs. */
export const relieved = (bus: Bus, own: Own): void => void set(bus, own, '', 1);

/** All that they can do is done. */
export function crewDone(w: World, bus: Bus): boolean {
  const crew = effectsOf(w, bus, 'crew')[0];
  return !crew || crewRests(w, bus, crew.effect, crew.n);
}
/** Nobody has shoved anybody in, and nobody is going to. Then one of them does, or the bus would stand here all night. */
export function oneOfThem(w: World, bus: Bus): void {
  const crew = effectsOf(w, bus, 'crew')[0];
  if (!crew) return;
  const shove = helpingHand(w, bus, crew.from, 0.5, { rough: crew.effect.rough, own: crewParty(w, bus, crew.effect.armful) });
  if (shove) w.emit({ type: 'crew', level: bus.level, who: 0, together: false, shove });
}

function flatness(e: Extract<DoughEffect, { type: 'flat' }>, w: World, bus: Bus): number {
  const s = doughOf(w);
  return s ? Math.max(0, 1 - shareOf(w, bus, s) / e.air) : 1;
}

/** The wasp has found a new place. The same bar of the same stop is always the same. */
function land(w: World, bus: Bus, own: Own): void {
  const { bar } = w.state.breath;
  set(bus, own, '.x', 0.15 + 0.7 * lot(w, bus, `wasp ${bar}`));
  set(bus, own, '.y', 0.25 + 0.5 * lot(w, bus, `wasp y ${bar}`));
  set(bus, own, '.calm', 0);
}

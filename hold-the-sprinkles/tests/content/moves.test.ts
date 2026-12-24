// Every upgrade moves what the rules do (docs/SPEC.md, "Known failures", "An upgrade that changes a number nothing
// reads"; VER-057, job M7-13). tests/content/flags.test.ts looks for the name of each stat in the code; here each one
// is put to work: for every stat a catalog row, a perk or a find sets there is a figure below, taken by playing the
// rules for a moment (sprinkles taken in ten seconds, metres walked, how far away an inlet still takes a pour), and
//  - every level of every catalog row moves its figure, the way the stat is meant to go;
//  - every perk moves the figure of what it sets;
//  - every find moves the figure of its bonus for a player who owns what a player owns by the time its zone is
//    worked: a bonus on something that player has outgrown would be a number nothing reads any more. (Two were: the
//    pour's speed, on finds of zones 3 and 6, long after Instant Deposit empties the pouch at once. D39.)
// A new stat with no figure fails here, and so does a level too small for the rules to notice.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex, levelCount, priceMc } from '../../src/content/catalog.ts';
import { FINDS, HAIR_INDEX } from '../../src/content/finds.ts';
import { PERKS } from '../../src/content/perks.ts';
import { STAT_DEFAULTS, STAT_LOWER_BETTER, type StatKey } from '../../src/content/stats.ts';
import { TOOL_BRUSH, TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_VAC } from '../../src/content/tools.ts';
import { WORLD_GEN, ZONES } from '../../src/content/zones.ts';
import { glowShareOf, tileGlows } from '../../src/render/worldtex.ts';
import { crewWork } from '../../src/sim/crew.ts';
import { TAU, wrapTau } from '../../src/sim/dmath.ts';
import { findU, findV } from '../../src/sim/finds.ts';
import { GU_MASK, GU_SHIFT, R_TUBE, ROW_V, TILES, TU, V_MAX, aimAngles, cellAt, ringAt, slotHash, slotU, slotV, surfDist, tileAt, tileOfCell } from '../../src/sim/geom.ts';
import {
  BTN_FORK,
  BTN_GUST,
  BTN_POUR,
  BTN_SPRINT,
  BTN_USE,
  FIND_OUT,
  FIND_TAKEN,
  MARK_NONE,
  MARK_PINNED,
  MOMENT_MUG,
  SRC_ANTS,
  SRC_BOTS,
  SRC_BRUSH,
  SRC_FAN,
  SRC_FLIES,
  SRC_FLIES_PARKED,
  SRC_POSTS,
  SRC_RIDE,
  SRC_SCRAPER,
  SRC_TWEEZERS,
  SRC_VAC,
  applyCommand,
  blockOfTile,
  blockWorkable,
  candySlot,
  isCandyCell,
  neutralInput,
  refreshDerived,
  removeBits,
  spotRefusal,
  step,
  sweepTile,
  tilesInRange,
  type PlaceKind,
  type Sim,
} from '../../src/sim/index.ts';
import { tileOriginCell } from '../../src/sim/removal.ts';
import { DT } from '../../src/sim/state.ts';
import { printFromDeck } from '../../src/sim/tickets.ts';
import { zipAnchor } from '../../src/sim/travel.ts';
import { aimAtNearest, goodSpot, newSim, own } from '../rules/helpers.ts';

/** What the player owns: catalog levels, perks held, finds picked up. */
interface Gear {
  levels: Record<string, number>;
  perk?: string;
  find?: number;
}

/** A shift with that gear, every zone certified, the player at work 30 metres along the ring from the chute. */
function shift(g: Gear, metres = 30): Sim {
  const sim = newSim();
  own(sim, g.levels);
  for (let z = 1; z <= ZONES.length; z++) sim.s.zoneCert[z] = 1;
  if (g.perk !== undefined) sim.s.perks[PERKS.findIndex((p) => p.id === g.perk)] = 1;
  if (g.find !== undefined) sim.s.finds[g.find] = FIND_TAKEN;
  refreshDerived(sim);
  const chute = sim.s.inlets[0];
  stand(sim, chute.u + metres / ringAt(chute.v), chute.v);
  sim.s.p.yaw = sim.s.p.aimYaw = 0;
  sim.ev.length = 0;
  return sim;
}

function stand(sim: Sim, u: number, v: number): void {
  const p = sim.s.p;
  p.u = wrapTau(u);
  p.v = v;
  p.ve = p.vs = 0;
}

/** Play `secs` seconds with these buttons held, walking forward or not, looking a few steps ahead. */
function hold(sim: Sim, secs: number, buttons = 0, mf = 0, pitch = -0.5): void {
  const f = { ...neutralInput(0), mf, yaw: 0, aimYaw: 0, aimPitch: pitch, buttons };
  for (let i = 0; i < secs * 60; i++) step(sim, f);
}

/** The tool in hand (nothing changes when it is not owned). */
function take(sim: Sim, tool: number): Sim {
  applyCommand(sim, { t: 'tool', tool });
  sim.s.p.cd = 0;
  return sim;
}

/** Sprinkles source `src` took while the button was held for `secs`, walking forward. */
function taken(sim: Sim, tool: number, src: number, secs: number, mf = 1): number {
  take(sim, tool);
  // the brush takes what lies just ahead of the feet; the others look a few steps on
  hold(sim, secs, BTN_USE, mf, tool === TOOL_BRUSH ? -1 : -0.5);
  return sim.s.removedBy[src];
}

/** The largest x of lo, lo + step, ... up to hi for which `ok` holds, looking from the far end (lo - step when it never does). */
function furthest(lo: number, hi: number, step1: number, ok: (x: number) => boolean): number {
  for (let k = Math.round((hi - lo) / step1); k >= 0; k--) if (ok(lo + k * step1)) return lo + k * step1;
  return lo - step1;
}

/** Everything of `kind` the rules will let the player put down, up to `most`. */
function placeAll(sim: Sim, kind: PlaceKind, most = 20): number {
  let n = 0;
  for (; n < most; n++) {
    if (kind !== 'flag' && spotRefusal(sim, kind, Math.PI, 0) === 'noPermit') return n;
    let at;
    try {
      at = goodSpot(sim, kind, 6 + 4 * n);
    } catch {
      return n;
    }
    if (!applyCommand(sim, { t: 'place', kind, ...at })) return n;
  }
  return n;
}

/** Sprinkles source `src` takes in `secs` of the crew's work. */
function crew(sim: Sim, src: number, secs: number): number {
  const n = sim.s.removedBy[src];
  for (let t = 0; t < secs * 2; t++) crewWork(sim, 0.5, true);
  return sim.s.removedBy[src] - n;
}

/**
 * How far a thing standing at (u, v) works: metres cleared round it, a step at a time, before it finds nothing.
 * (The tiles a range takes in are those whose middles it reaches.)
 */
function crewReach(sim: Sim, src: number, u: number, v: number): number {
  for (let r = 0.25; r < 60; r += 0.25) {
    if (crew(sim, src, 0.5) === 0) return r;
    for (const t of tilesInRange(u, v, r)) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_FAN);
  }
  throw new Error('no end to its reach');
}

/** Bare all of the glaze within `r` metres of the player but what `keep` says. */
function bareTiles(sim: Sim, r: number): void {
  for (const t of tilesInRange(sim.s.p.u, sim.s.p.v, r)) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_FAN);
}

/** Take a tile's sprinkles, cell by cell from its first, until `left` or fewer remain. */
function thin(sim: Sim, t: number, left: number): void {
  const c0 = tileOriginCell(t);
  for (let k = 0; k < 64 && sim.s.tileRem[t] > left && sim.s.tileDone[t] === 0; k++) removeBits(sim, c0 + ((k >> 3) << GU_SHIFT) + (k & 7), 0xffff, SRC_FAN);
}

/** The first piece of popping candy of zone 3 lit by the tweezers: the sim it burns out in. */
function lightCandy(sim: Sim, k = 10): Sim {
  const cell = candyOf(sim, 3)[k];
  removeBits(sim, cell, 1 << candySlot(sim.world, cell), SRC_TWEEZERS);
  for (let i = 0; i < 1800 && sim.s.chains.length > 0; i++) step(sim, neutralInput(0));
  return sim;
}

/** Zone z's popping candy, tile by tile from the Pass. */
function candyOf(sim: Sim, z: number): number[] {
  const w = sim.world;
  const out: number[] = [];
  for (let k = 0; k < w.zoneTileCount[z]; k++) {
    const c0 = tileOriginCell(w.tilesByZone[w.zoneTileOffset[z] + k]);
    for (let q = 0; q < 64; q++) if (isCandyCell(w, c0 + ((q >> 3) << GU_SHIFT) + (q & 7))) out.push(c0 + ((q >> 3) << GU_SHIFT) + (q & 7));
  }
  return out;
}

/** Find `k` laid bare by `src`, and the player `d` metres from it, holding the fork or not, for a tick. */
function nearFind(sim: Sim, k: number, d: number, buttons = 0): void {
  stand(sim, findU(sim, k) + d / ringAt(findV(sim, k)), findV(sim, k));
  step(sim, { ...neutralInput(0), buttons });
}
function layBare(sim: Sim, k: number, src: number): void {
  const cell = sim.world.finds[k].cell;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) removeBits(sim, (((cell >>> GU_SHIFT) + dj) << GU_SHIFT) | (((cell & GU_MASK) + di) & GU_MASK), 0xffff, src);
}

/** Sprinkles in the pouch, worth 1,000 mc each, the player `d` metres from the chute with the pour button down for `secs`; what went down. */
function poured(g: Gear, d: number, secs: number, n = 60_000, buttons: number = BTN_POUR): number {
  const sim = shift(g);
  const chute = sim.s.inlets[0];
  stand(sim, chute.u, chute.v + d / R_TUBE);
  sim.s.pouchN = n;
  sim.s.pouchMc = n * 1000;
  hold(sim, secs, buttons);
  return sim.s.poured;
}

/** Money paid for a tile finished by the player, and for a whole zone. */
function paidFor(g: Gear, whole: boolean): number {
  const sim = shift(g);
  const w = sim.world;
  const m0 = sim.s.earned;
  const tiles = Array.from({ length: w.zoneTileCount[1] }, (_, k) => w.tilesByZone[w.zoneTileOffset[1] + k]).filter((t) => w.tileStart[t] > 0);
  for (const t of whole ? tiles : tiles.slice(0, 1)) sweepTile(sim, t, SRC_BRUSH);
  return sim.s.earned - m0;
}

/**
 * For each stat: a figure of what the rules do that it moves, for a player with this gear; the catalog rows that
 * must be owned for it to be there at all; and why, where the figure is not the rules' own (presentation).
 */
interface Figure {
  with?: Record<string, number>;
  of: (g: Gear) => number;
}
/** A pouch that holds whatever a figure takes. */
const POUCH = { 'carry.hopper': 5 };
const VAC = { 'vac.unlock': 1 };
const RIDE = { 'vac.unlock': 1, 'ride.unlock': 1 };
const FORK = { 'fork.unlock': 1 };
const HOOK = { 'carry.instant': 1, 'carry.hookup': 1 };
const SWARM = { 'scraper.unlock': 1, 'crew.flies': 1 };
const CREW = { 'crew.ants': 1 };

/** Plucks in that many seconds (or all the sprinkles they took), the reticle on a sprinkle whenever the tweezers are ready. */
const plucks = (secs: number, all = false) => (g: Gear): number => {
  const sim = shift(g);
  for (let i = 0; i < secs * 60; i++) step(sim, (sim.s.p.cd <= DT && aimAtNearest(sim, i * 0.013, 0.6 + ((i % 7) * 0.2))) || neutralInput(0));
  return all ? sim.s.removedBy[SRC_TWEEZERS] : sim.s.plucked;
};
const sweep = (tool: number, src: number, secs: number, mf = 1) => (g: Gear): number => taken(shift(g), tool, src, secs, mf);
const walk = (buttons: number, bare = false) => (g: Gear): number => {
  const sim = shift(g);
  if (bare) bareTiles(sim, 14);
  const { u, v } = sim.s.p;
  hold(sim, 2, buttons, 1);
  return surfDist(u, v, sim.s.p.u, sim.s.p.v);
};
const accepted = (go: (sim: Sim) => boolean) => (g: Gear): number => Number(go(shift(g)));

/** Metres round the ring at which the hookup still banks what the vac takes, to the decimetre. */
const hookupMetres = (g: Gear): number => furthest(5, 90, 0.1, (d) => poured(g, d, 0.05, 500, BTN_POUR) > 0);

const FIGURES: Partial<Record<StatKey, Figure>> = {
  // hands
  pluckRate: { with: POUCH, of: plucks(20) },
  multiPluck: { with: POUCH, of: plucks(6) },
  handPremium: {
    with: POUCH,
    of: (g) => {
      const sim = shift(g);
      for (let i = 0; i < 300; i++) step(sim, aimAtNearest(sim, i * 0.013) ?? neutralInput(0));
      return sim.s.valueBy[SRC_TWEEZERS] / sim.s.plucked;
    },
  },
  // metres off a lone sprinkle at which a press still takes it, to the millimetre
  snapRadius: {
    of: (g) => {
      const sim = shift(g);
      const p = sim.s.p;
      const cell = cellAt(p.u + 1.6 / ringAt(p.v), p.v);
      const slot = 31 - Math.clz32(sim.s.rem[cell]);
      const h = slotHash(cell, slot);
      const [u, v] = [slotU(cell, slot, h), slotV(cell, slot, h)];
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) removeBits(sim, cell + (dj << GU_SHIFT) + di, di === 0 && dj === 0 ? ~(1 << slot) & 0xffff : 0xffff, SRC_FAN);
      expect(sim.s.rem[cell]).toBe(1 << slot);
      const aim = [0, 0];
      return furthest(0, 0.3, 0.001, (d) => {
        aimAngles(p.u, p.v, 1.7, u, v + d / R_TUBE, aim);
        p.cd = 0;
        step(sim, { ...neutralInput(0), aimYaw: aim[0], aimPitch: aim[1], buttons: BTN_USE });
        return sim.s.rem[cell] === 0;
      });
    },
  },
  brushUnlocked: { of: sweep(TOOL_BRUSH, SRC_BRUSH, 3) },
  brushRadius: { with: { 'brush.unlock': 1, ...POUCH }, of: sweep(TOOL_BRUSH, SRC_BRUSH, 10) },
  brushRate: { with: { 'brush.unlock': 1, ...POUCH }, of: sweep(TOOL_BRUSH, SRC_BRUSH, 20) },
  scraperUnlocked: { of: sweep(TOOL_SCRAPER, SRC_SCRAPER, 3) },
  bladeWidth: { with: { 'scraper.unlock': 1, ...POUCH }, of: sweep(TOOL_SCRAPER, SRC_SCRAPER, 8) },
  pushSpeed: { with: { 'scraper.unlock': 1, ...POUCH }, of: sweep(TOOL_SCRAPER, SRC_SCRAPER, 8) },
  vacUnlocked: { of: sweep(TOOL_VAC, SRC_VAC, 3) },
  vacSuction: { with: { ...VAC, ...POUCH }, of: sweep(TOOL_VAC, SRC_VAC, 4) },
  // held on one spot until the cone is empty: what it reaches
  vacRange: { with: { ...VAC, 'vac.suction': 6, ...POUCH }, of: sweep(TOOL_VAC, SRC_VAC, 25, 0) },
  vacCone: { with: { ...VAC, 'vac.suction': 6, ...POUCH }, of: sweep(TOOL_VAC, SRC_VAC, 25, 0) },
  rideUnlocked: { of: sweep(TOOL_RIDE, SRC_RIDE, 3) },
  deckWidth: { with: RIDE, of: sweep(TOOL_RIDE, SRC_RIDE, 4) },
  rideSpeed: { with: RIDE, of: sweep(TOOL_RIDE, SRC_RIDE, 4) },
  fanUnlocked: { of: gust(1) },
  gustLength: { with: { 'fan.unlock': 1 }, of: gust(3) },
  gustWidth: { with: { 'fan.unlock': 1 }, of: gust(3) },
  fanCooldown: { with: { 'fan.unlock': 1 }, of: (g) => (gust(120)(g), gusts) },
  // the dowsing fork: how far away it feels a find (the only one it could); the needle and the readout make it whole, and only the whole fork feels the Hair
  forkUnlocked: { of: feels(FINDS.findIndex((f) => f.id === 'raisin')) },
  forkRange: { with: FORK, of: feels(FINDS.findIndex((f) => f.id === 'raisin')) },
  forkNeedle: { with: { ...FORK, 'fork.range': 3, 'fork.readout': 1 }, of: feels(HAIR_INDEX) },
  forkReadout: { with: { ...FORK, 'fork.range': 3, 'fork.needle': 1 }, of: feels(HAIR_INDEX) },
  forkCandy: {
    with: FORK,
    of: (g) => {
      const sim = shift(g);
      const cell = candyOf(sim, 3)[0];
      stand(sim, ((cell & GU_MASK) * TAU) / (GU_MASK + 1), ROW_V[cell >>> GU_SHIFT]);
      step(sim, { ...neutralInput(0), buttons: BTN_FORK });
      return Number(sim.fork.candy >= 0);
    },
  },
  // carry: what the pouch and the Glazier's hopper hold when nothing more goes in
  pouchCap: {
    with: { ...VAC, 'vac.suction': 6 },
    of: (g) => {
      const sim = take(shift(g), TOOL_VAC);
      for (let i = 0; i < 40 && sim.s.pouchN < sim.d.pouchCap; i++) hold(sim, 1, BTN_USE, 1);
      return sim.s.pouchN;
    },
  },
  hopperCap: {
    with: { ...RIDE, 'ride.deck': 3, 'ride.speed': 3 },
    of: (g) => {
      const sim = take(shift(g), TOOL_RIDE);
      let last = -1;
      for (let i = 0; i < 60 && sim.s.hopperN !== last; i++) {
        last = sim.s.hopperN;
        hold(sim, 1, BTN_USE, 1);
      }
      return sim.s.hopperN;
    },
  },
  pourRate: { of: (g) => poured(g, 0.5, 5) },
  inletIntake: { of: (g) => poured(g, 0.5, 5) },
  instantDeposit: { with: { 'carry.funnel': 5 }, of: (g) => poured(g, 0.5, 1) },
  // metres from the chute at which a pour still goes down it
  inletReach: { of: (g) => furthest(0, 6, 0.05, (d) => poured(g, d, 0.5) > 0) },
  hookupUnlocked: { with: { 'carry.instant': 1 }, of: (g) => poured(g, 8, 0.1) },
  hookupRange: { with: HOOK, of: hookupMetres },
  rideOnPour: {
    with: RIDE,
    of: (g) => {
      const sim = take(shift(g, 6), TOOL_RIDE);
      sim.s.hopperN = 19_000;
      sim.s.hopperMc = 19_000_000;
      hold(sim, 0.5);
      return sim.s.poured;
    },
  },
  // legs
  walkSpeed: { of: walk(0) },
  sprintMult: { of: walk(BTN_SPRINT) },
  glazeSkate: { of: walk(0, true) },
  inletPermits: { of: (g) => placeAll(shift(g), 'inlet') },
  tubePass: {
    with: { 'legs.permits': 1 },
    of: accepted((sim) => {
      applyCommand(sim, { t: 'place', kind: 'inlet', ...goodSpot(sim, 'inlet', 40) });
      stand(sim, sim.s.inlets[0].u, sim.s.inlets[0].v);
      return applyCommand(sim, { t: 'tube', to: 1 });
    }),
  },
  zipline: {
    of: accepted((sim) => {
      const a = zipAnchor(0);
      stand(sim, a.u, a.v);
      return applyCommand(sim, { t: 'zip' });
    }),
  },
  pager: {
    of: accepted((sim) => {
      sim.s.money = 1e9;
      return applyCommand(sim, { t: 'buy', item: 'tweezers.snap' });
    }),
  },
  // crew
  antsUnlocked: { of: (g) => working(g, 'colony', SRC_ANTS) },
  antColonies: { with: CREW, of: (g) => working(g, 'colony', SRC_ANTS) },
  antRate: { with: CREW, of: (g) => working(g, 'colony', SRC_ANTS) },
  antRange: { with: { ...CREW, 'crew.antRate': 6 }, of: (g) => reach(g, 'colony', SRC_ANTS) },
  colonyMove: {
    with: CREW,
    of: (g) => {
      const sim = shift(g);
      const at = goodSpot(sim, 'colony', 12);
      applyCommand(sim, { t: 'place', kind: 'colony', ...at });
      for (const t of tilesInRange(at.u, at.v, sim.d.antRange + 1)) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_FAN);
      return crew(sim, SRC_ANTS, 60);
    },
  },
  botsUnlocked: { of: bots },
  botFleet: { with: { 'crew.bots': 1 }, of: bots },
  botWidth: { with: { 'crew.bots': 1 }, of: bots },
  botSpeed: { with: { 'crew.bots': 1 }, of: bots },
  // the block it was given is done: with the planner it goes on to the next one itself
  botPlanner: {
    with: { 'crew.bots': 1 },
    of: (g) => {
      const sim = shift(g);
      crew(sim, SRC_BOTS, 0.5);
      const b = blockOfTile(tileAt(sim.s.p.u, sim.s.p.v));
      applyCommand(sim, { t: 'assign', bot: 0, block: b });
      for (const t of tilesInRange(sim.s.p.u, sim.s.p.v, 60)) if (blockOfTile(t) === b && sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_FAN);
      return crew(sim, SRC_BOTS, 30);
    },
  },
  // nobody gives it a block: with the perk it comes to the player's
  botFollow: { with: { 'crew.bots': 1 }, of: (g) => crew(shift(g), SRC_BOTS, 30) },
  postsUnlocked: { of: (g) => working(g, 'post', SRC_POSTS) },
  postCount: { with: { 'crew.posts': 1 }, of: (g) => working(g, 'post', SRC_POSTS) },
  postPull: { with: { 'crew.posts': 1 }, of: (g) => working(g, 'post', SRC_POSTS) },
  postRadius: { with: { 'crew.posts': 1, 'crew.postPull': 4 }, of: (g) => reach(g, 'post', SRC_POSTS) },
  postCandy: {
    with: { 'crew.posts': 1 },
    of: (g) => {
      const sim = shift(g);
      const cell = candyOf(sim, 3).find((c) => spotRefusal(sim, 'post', ((c & GU_MASK) * TAU) / (GU_MASK + 1), ROW_V[c >>> GU_SHIFT]) === null)!;
      applyCommand(sim, { t: 'place', kind: 'post', u: ((cell & GU_MASK) * TAU) / (GU_MASK + 1), v: ROW_V[cell >>> GU_SHIFT] });
      let popped = 0;
      for (let i = 0; i < 3600; i++) {
        sim.ev.length = 0;
        step(sim, neutralInput(0));
        popped += sim.ev.filter((e) => e.t === 'pop').length;
      }
      return popped;
    },
  },
  fliesUnlocked: { with: { 'scraper.unlock': 1 }, of: (g) => (taken(shift(g), TOOL_SCRAPER, SRC_SCRAPER, 4), flies(g)) },
  flySwarm: { with: { ...SWARM, ...POUCH }, of: flies },
  flyFlag: { with: SWARM, of: (g) => flagged(g, SRC_FLIES_PARKED) },
  swarmSplit: { with: { ...SWARM, 'crew.flag': 1 }, of: (g) => flagged(g, SRC_FLIES) },
  awayMinutes: {
    with: CREW,
    of: (g) => {
      const sim = shift(g);
      applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 12) });
      applyCommand(sim, { t: 'away', ticks: 3 * 3600 * 60 });
      return sim.s.removedBy[SRC_ANTS];
    },
  },
  // pay
  raiseMult: { of: (g) => paidFor(g, false) },
  seniorityMult: { of: (g) => paidFor(g, false) },
  tileBonus: { of: (g) => paidFor(g, false) },
  zoneBonus: { of: (g) => paidFor(g, true) },
  tipMult: {
    of: (g) => {
      const sim = shift({ ...g, levels: { 'scraper.unlock': 1, ...g.levels } });
      taken(sim, TOOL_SCRAPER, SRC_SCRAPER, 10);
      // the first ticket of the deck that pays one, printed on the ten seconds' work
      for (const k of sim.s.deck.slice()) if (printFromDeck(sim, k, 0) && sim.s.rail[0].tip > 0) return sim.s.rail[0].tip;
      return 0;
    },
  },
  // Clean Sweep: how many of a tile's sprinkles still lie there when it goes
  sweepShare: {
    of: (g) => {
      const sim = shift(g);
      const t = tileAt(sim.s.p.u, sim.s.p.v);
      const c0 = tileOriginCell(t);
      let left = sim.s.tileRem[t];
      for (let k = 0; k < 64; k++) {
        const cell = c0 + ((k >> 3) << GU_SHIFT) + (k & 7);
        for (let m = sim.s.rem[cell]; m !== 0; m &= m - 1) {
          left = sim.s.tileRem[t];
          removeBits(sim, cell, m & -m, SRC_BRUSH);
          if (sim.s.tileDone[t] !== 0) return left - 1;
        }
      }
      return left;
    },
  },
  sweepSpread: {
    of: (g) => {
      const sim = shift(g);
      const t = tileAt(sim.s.p.u, sim.s.p.v);
      const beside = (t & ~(TU - 1)) | ((t + 1) & (TU - 1));
      thin(sim, beside, Math.floor(0.1 * sim.world.tileStart[beside]));
      sweepTile(sim, t, SRC_BRUSH);
      return sim.s.tileDone[beside];
    },
  },
  colourChain: { with: POUCH, of: plucks(20, true) },
  // popping candy
  candyGap: { with: { 'paper.cert': 9 }, of: (g) => lightCandy(broken(shift(g))).s.bigChain },
  chainSweep: {
    with: { 'paper.cert': 9 },
    of: (g) => {
      const sim = shift(g);
      const b = WORLD_GEN.candyBlastCells;
      const w = sim.world;
      const start = candyOf(sim, 3)[10];
      // every tile round the vein down to a little under a tenth, taken quietly
      const near = new Set<number>();
      for (let dj = -8 * b; dj <= 8 * b; dj++) for (let di = -8 * b; di <= 8 * b; di++) near.add(tileOfCell(((((start >>> GU_SHIFT) + dj) << GU_SHIFT) | (((start & GU_MASK) + di) & GU_MASK))));
      for (const t of near) {
        const c0 = tileOriginCell(t);
        for (let k = 0; k < 64 && sim.s.tileRem[t] > 0.09 * w.tileStart[t]; k++) {
          const c = c0 + ((k >> 3) << GU_SHIFT) + (k & 7);
          if (!isCandyCell(w, c)) removeBits(sim, c, 0xffff, SRC_ANTS);
        }
      }
      const done = sim.s.tilesDone;
      lightCandy(sim);
      return sim.s.tilesDone - done;
    },
  },
  handChains: { with: { 'paper.cert': 9 }, of: (g) => lightCandy(shift(g)).s.valueBy[SRC_TWEEZERS] },
  // finds: metres at which an uncovered one is seen; whether the crew's are reported
  glintRange: {
    of: (g) => {
      const sim = shift(g);
      const k = 0;
      layBare(sim, k, SRC_ANTS);
      return furthest(1, 60, 1, (d) => {
        nearFind(sim, k, d);
        return sim.s.findMark[k] !== MARK_NONE;
      });
    },
  },
  crewReports: {
    with: CREW,
    of: (g) => {
      const sim = shift(g);
      layBare(sim, 0, SRC_ANTS);
      expect(sim.s.finds[0]).toBe(FIND_OUT);
      return Number(sim.s.findMark[0] !== MARK_NONE);
    },
  },
  // tickets
  ticketSlots: {
    of: (g) => {
      const sim = shift(g);
      // the tutorial's four out of the way, the rail fills as far as its slots go
      sim.s.deck = sim.s.deck.filter((k) => k > 3);
      crewClear(sim, 0.02);
      hold(sim, 2);
      return sim.s.rail.length;
    },
  },
  ticketSwapFree: {
    of: (g) => {
      const sim = shift(g);
      sim.s.deck = sim.s.deck.filter((k) => k > 3);
      crewClear(sim, 0.02);
      hold(sim, 2);
      let n = 0;
      for (let i = 0; i < 3; i++) n += Number(applyCommand(sim, { t: 'swapTicket', slot: 0 }));
      return n;
    },
  },
  // small moments: how far the mug's clock runs down in a minute
  dripRate: {
    of: (g) => {
      const sim = shift(g);
      crewClear(sim, 0.02);
      hold(sim, 1);
      const left = sim.s.momentLeft[MOMENT_MUG];
      hold(sim, 60);
      return left - sim.s.momentLeft[MOMENT_MUG];
    },
  },
  // a gust called at the edge of the frosting
  fanBounce: {
    with: { 'fan.unlock': 1 },
    of: (g) => {
      const sim = shift(g);
      stand(sim, sim.s.p.u, V_MAX - 14 / R_TUBE);
      const aim = [0, 0];
      aimAngles(sim.s.p.u, sim.s.p.v, 1.7, sim.s.p.u, sim.s.p.v + 6 / R_TUBE, aim);
      const f = { ...neutralInput(aim[0]), aimYaw: aim[0], aimPitch: aim[1] };
      step(sim, { ...f, buttons: BTN_GUST });
      for (let i = 0; i < 300; i++) step(sim, f);
      return sim.s.removedBy[SRC_FAN];
    },
  },
  // Last Call: how many sprinkles are left when it begins
  lastCallShare: {
    with: { 'paper.cert': 9 },
    of: (g) => {
      const sim = shift(g);
      for (let t = 0; t < TILES && sim.s.lastCall < 0; t++) {
        if (sim.s.tileRem[t] === 0) continue;
        sweepTile(sim, t, SRC_FAN);
        if (sim.s.remaining < 1_000_000) step(sim, neutralInput(0));
        sim.ev.length = 0;
      }
      expect(sim.s.lastCall).toBeGreaterThanOrEqual(0);
      return sim.s.remaining;
    },
  },
  // the picture reads this one: how many of the tiles round the player glow, each thinned to a twentieth
  stragglerGlow: {
    of: (g) => {
      const sim = shift(g);
      const tiles = [...tilesInRange(sim.s.p.u, sim.s.p.v, 6)];
      for (const t of tiles) thin(sim, t, Math.floor(0.05 * sim.world.tileStart[t]));
      return tiles.filter((t) => tileGlows(sim, t, glowShareOf(sim))).length;
    },
  },
};

/** Stats only the interface reads, with the browser test that shows what they do. */
const SHOWN_BY: Partial<Record<StatKey, { spec: string; title: string }>> = {
  ticketRadar: { spec: 'tests/e2e/perkview.spec.ts', title: 'ticket radar' },
};

/** Swarm at work beside the scraper; and with the swarm on its flag. */
function flies(g: Gear): number {
  const sim = shift(g);
  taken(sim, TOOL_SCRAPER, SRC_SCRAPER, 6);
  return sim.s.removedBy[SRC_FLIES];
}
function flagged(g: Gear, src: number): number {
  const sim = shift(g);
  applyCommand(sim, { t: 'place', kind: 'flag', ...goodSpot(sim, 'flag', 45, ['noPermit']) });
  taken(sim, TOOL_SCRAPER, SRC_SCRAPER, 6);
  return sim.s.removedBy[src];
}

/** Every one of `kind` that may be placed is placed: what they take in twenty seconds. */
function working(g: Gear, kind: PlaceKind, src: number): number {
  const sim = shift(g);
  placeAll(sim, kind);
  return crew(sim, src, 20);
}
function reach(g: Gear, kind: PlaceKind, src: number): number {
  const sim = shift(g);
  const at = goodSpot(sim, kind, 45);
  applyCommand(sim, { t: 'place', kind, ...at });
  return crewReach(sim, src, at.u, at.v);
}

/** Every busbot given a block of its own near the player: what they sweep in twenty seconds. */
function bots(g: Gear): number {
  const sim = shift(g);
  crew(sim, SRC_BOTS, 0.5);
  const near = [...new Set([...tilesInRange(sim.s.p.u, sim.s.p.v, 60)].map(blockOfTile))].filter((b) => blockWorkable(sim, b));
  for (let i = 0; i < sim.s.bots.length; i++) applyCommand(sim, { t: 'assign', bot: i, block: near[i * 3] });
  return crew(sim, SRC_BOTS, 20);
}

/** The gust key pressed for `secs`, aimed at the frosting a few metres ahead: what the fan took; and how many gusts it blew. */
let gusts = 0;
function gust(secs: number): (g: Gear) => number {
  return (g) => {
    const sim = shift(g);
    take(sim, TOOL_FAN);
    // pressed ten times a second: a gust goes with a press, once the fan has cooled down
    for (let i = 0; i < secs * 10; i++) {
      hold(sim, 0.05, BTN_GUST, 0, -0.3);
      hold(sim, 0.05, 0, 0, -0.3);
    }
    gusts = sim.s.gusts;
    return sim.s.removedBy[SRC_FAN];
  };
}

/** Metres at which the fork, held, feels find `k` when it is the only one it could (none marked, the rest pinned). */
function feels(k: number): (g: Gear) => number {
  return (g) => {
    const sim = shift(g);
    for (let j = 0; j < FINDS.length; j++) sim.s.findMark[j] = j === k ? MARK_NONE : MARK_PINNED;
    return furthest(6, 70, 0.5, (d) => {
      sim.s.forkDry = 0;
      nearFind(sim, k, d, BTN_FORK);
      return sim.fork.target === k;
    });
  };
}

/** A vein with the pieces of one ring taken quietly out of it, a few cells from where it is lit. */
function broken(sim: Sim): Sim {
  const probe = shift({ levels: { 'paper.cert': 9 } });
  const start = candyOf(probe, 3)[10];
  removeBits(probe, start, 1 << candySlot(probe.world, start), SRC_TWEEZERS);
  const ats = [...new Set(probe.s.pops.map((p) => p.at))].sort((a, b) => a - b);
  for (const p of probe.s.pops) if (p.at === ats[3]) removeBits(sim, p.cell, 1 << candySlot(sim.world, p.cell), SRC_ANTS);
  return sim;
}

/** The crew's work so far, as far tiles finished, until `share` of the donut is gone (the far end of the ring from the Pass). */
function crewClear(sim: Sim, share: number): void {
  const goal = (1 - share) * 31_415_926;
  for (let i = 0; i < TILES && sim.s.remaining > goal; i++) {
    const t = (i & ~(TU - 1)) | ((i + TU / 2) & (TU - 1));
    if (sim.s.tileDone[t] === 0 && sim.s.tileRem[t] > 0 && t !== tileOfCell(sim.world.lastCell)) sweepTile(sim, t, SRC_ANTS);
  }
  sim.ev.length = 0;
}

const built = CATALOG.filter((item) => !item.planned && item.stat !== undefined);

/** What must be owned for a row's level: its own `requires` and `needsFrom`, all the way down. */
function needed(id: string, level: number, out: Record<string, number> = {}): Record<string, number> {
  out[id] = Math.max(out[id] ?? 0, level);
  const item = CATALOG[catalogIndex(id)];
  for (const [r, l] of item.requires ?? []) if ((out[r] ?? 0) < l) needed(r, l, out);
  for (const [from, [r, l]] of item.needsFrom ?? []) if (level >= from && (out[r] ?? 0) < l) needed(r, l, out);
  return out;
}
const merge = (...all: Record<string, number>[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const m of all) for (const [id, l] of Object.entries(m)) out[id] = Math.max(out[id] ?? 0, l);
  return out;
};
const withNeeds = (rows: Record<string, number> = {}): Record<string, number> => merge(...Object.entries(rows).map(([id, l]) => needed(id, l)));

/** Which way a stat's figure goes when it is upgraded. */
const way = (stat: StatKey, a: number, b: number): number => (STAT_LOWER_BETTER[stat] && stat !== 'fanCooldown' ? a - b : b - a);

describe('every upgrade moves what the rules do (VER-057)', () => {
  it('has a figure, or a browser test that shows it, for every stat a row, a perk or a find sets', () => {
    const set = new Set<StatKey>([...built.map((i) => i.stat!), ...PERKS.flatMap((p) => Object.keys(p.sets ?? {}) as StatKey[]), ...FINDS.map((f) => f.bonus.stat)]);
    expect([...set].filter((k) => !FIGURES[k] && !SHOWN_BY[k])).toEqual([]);
    // and none for a stat nothing sets: every number of the equipment is set by something
    expect((Object.keys(STAT_DEFAULTS) as StatKey[]).filter((k) => !set.has(k))).toEqual([]);
    expect([...Object.keys(FIGURES), ...Object.keys(SHOWN_BY)].filter((k) => !set.has(k as StatKey))).toEqual([]);
    // the browser tests named are there
    for (const { spec, title } of Object.values(SHOWN_BY)) expect(readFileSync(new URL(`../../${spec}`, import.meta.url), 'utf8'), spec).toContain(`test('${title}`);
  });

  for (const item of built) {
    it(`${item.id}: every level`, () => {
      const f = FIGURES[item.stat!]!;
      const base = merge(withNeeds(f.with), needed(item.id, 1));
      const at = Array.from({ length: levelCount(item) + 1 }, (_, l) => f.of({ levels: { ...base, [item.id]: l } }));
      for (let l = 1; l < at.length; l++) expect(way(item.stat!, at[l - 1], at[l]), `${item.id} ${l}: ${at.join(' ')}`).toBeGreaterThan(0);
    });
  }

  it('no level is still on sale once another purchase has made it useless: whoever owns Instant Deposit owns every faster pour', () => {
    const owned = needed('carry.instant', 1);
    const rows = built.filter((i) => i.stat === 'pourRate' || i.stat === 'inletIntake');
    expect(rows.map((i) => i.id).sort()).toEqual(['carry.funnel', 'carry.intake']);
    for (const item of rows) expect(owned[item.id], item.id).toBe(levelCount(item));
  });

  for (const perk of PERKS) {
    if (perk.planned) continue;
    it(`the perk ${perk.id}`, () => {
      const stats = Object.keys(perk.sets ?? {}) as StatKey[];
      expect(stats.length).toBeGreaterThan(0);
      for (const k of stats) {
        const f = FIGURES[k];
        if (!f) {
          expect(SHOWN_BY[k], k).toBeDefined();
          continue;
        }
        const levels = merge(withNeeds(f.with), perk.needs ? needed(...perk.needs) : {});
        const [without, held] = [f.of({ levels }), f.of({ levels, perk: perk.id })];
        expect(held, `${perk.id}: ${k} ${without} without, ${held} held`).toBeGreaterThan(without);
      }
    });
  }

  for (const [k, find] of FINDS.entries()) {
    it(`the find ${find.id}, for a player who has got as far as its zone`, () => {
      const stat = find.bonus.stat;
      const f = FIGURES[stat]!;
      // what costs no more than the certificate of its zone has been bought by then (the Hair: the first zone it may lie in)
      const cert = catalogIndex(CERT_ITEM);
      const zone = find.hair ? 6 : find.zone;
      const paid = zone < 2 ? 0 : priceMc(CATALOG[cert], CATALOG[cert].zones!.indexOf(zone) + 1);
      const had: Record<string, number> = {};
      for (const item of CATALOG) {
        if (item.id === CERT_ITEM) continue;
        for (let l = 1; l <= levelCount(item); l++) if (priceMc(item, l) <= paid) had[item.id] = l;
      }
      const levels = merge(withNeeds(f.with), had);
      const [without, held] = [f.of({ levels }), f.of({ levels, find: k })];
      expect(held, `${find.id}: ${stat} ${without} without, ${held} with it`).toBeGreaterThan(without);
    });
  }
});

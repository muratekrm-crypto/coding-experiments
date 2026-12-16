// Achievements, the Staff Party Fund and the Second Helping (M5): every plaque
// is a condition on the state, earned once, at the first tick or command that
// finds it true; the fund opens when the catalog is bought out and puts up a
// decoration each time the spare wages pass a total; a Second Helping starts a
// new donut with the perks and achievements kept. All of it saves and loads.

import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, type AchievementWhen } from '../../src/content/achievements.ts';
import { CATALOG, CERT_ITEM, catalogIndex, levelCount } from '../../src/content/catalog.ts';
import { HAIR_INDEX } from '../../src/content/finds.ts';
import { PARTY, partyMc, partyUp } from '../../src/content/party.ts';
import { STAR_KEPT } from '../../src/content/perks.ts';
import { passProp } from '../../src/content/pass.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { EYE_HEIGHT, GU_SHIFT, R_MAJOR, R_TUBE, TILES, TOTAL_SPRINKLES, aimAngles, ringAt, slotHash, slotU, slotV } from '../../src/sim/geom.ts';
import {
  ACH_KEPT,
  BTN_USE,
  FIND_BURIED,
  FIND_TAKEN,
  MODE_FIRST,
  MODE_NO_CREW,
  MODE_SECONDS,
  MOMENT_FLY,
  REGIONS,
  SRC_ANTS,
  SRC_TWEEZERS,
  SaveError,
  TICKET_DONE,
  achievementMet,
  achievementOpen,
  applyCommand,
  attachSim,
  boughtOut,
  buyRefusal,
  candySlot,
  checkAchievements,
  encodeRegion,
  hashState,
  isCandyCell,
  itemState,
  makeHeader,
  neutralInput,
  refreshDerived,
  removeBits,
  restoreState,
  rowOffered,
  secondHelping,
  starsFree,
  step,
  sweepTile,
  unreadable,
  type InputFrame,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { pay, tileOriginCell } from '../../src/sim/removal.ts';
import { aimAtNearest, before7, before8, eventsOf, newSim, own, perkPrice, run, worldFor } from './helpers.ts';

/** A donut other than the house one, for Second Helpings. */
const OTHER_SEED = 0x5eed_0002;

const ach = (id: string): number => {
  const i = ACHIEVEMENTS.findIndex((a) => a.id === id);
  expect(i, id).toBeGreaterThanOrEqual(0);
  return i;
};

/** The achievements earned so far, by id. */
const earned = (sim: Sim): string[] => ACHIEVEMENTS.filter((_, i) => sim.s.ach[i] !== 0).map((a) => a.id);

/** The achievement events in the events so far, by id. */
const plaqueEvents = (sim: Sim): string[] => eventsOf(sim, 'achievement').map((e) => ACHIEVEMENTS[e.index].id);

/** Every catalog row this shift offers at its last level, with the certificates that implies. */
function buyOut(sim: Sim): void {
  const levels: Record<string, number> = {};
  for (const c of CATALOG) if (rowOffered(sim.s.mode, c)) levels[c.id] = levelCount(c);
  own(sim, levels);
}

/**
 * Make an achievement's condition true on the state, as directly as it can be
 * said, with `less` one short of it where the condition counts something.
 */
function meet(sim: Sim, w: AchievementWhen, less = false): void {
  const s = sim.s;
  const short = less ? 1 : 0;
  switch (w.kind) {
    case 'pluck':
      s.plucked = 1;
      break;
    case 'pour':
      s.poured = 1;
      break;
    case 'buy':
      s.bought = 1;
      break;
    case 'tile':
      s.tilesDone = 1;
      break;
    case 'inlet':
      s.inlets.push({ u: 1, v: 0, kind: 1, acc: 0 });
      break;
    case 'chain':
      s.bigChain = 3;
      break;
    case 'perk':
      s.perksTaken = 1;
      break;
    case 'refund':
      s.perksBack = 1;
      break;
    case 'shoo':
      s.momentN[MOMENT_FLY] = 1;
      break;
    case 'lastCall':
      s.lastCall = s.tick;
      break;
    case 'catalogOut':
      buyOut(sim);
      break;
    case 'party':
      s.party = 1;
      break;
    case 'bell':
      s.endTick = s.tick;
      break;
    case 'hair':
      s.finds[HAIR_INDEX] = FIND_TAKEN;
      break;
    case 'item':
      s.levels[catalogIndex(w.item)] = 1;
      break;
    case 'zones':
      for (let z = 1; z <= w.n - short; z++) s.zoneRem[z] = 0;
      break;
    case 'finds': {
      let n = 0;
      for (let k = 0; k < s.finds.length && n < w.n - short; k++) {
        if (k === HAIR_INDEX) continue;
        s.finds[k] = FIND_TAKEN;
        n++;
      }
      break;
    }
    case 'tickets':
      for (let k = 0; k < w.n - short; k++) s.ticketState[k] = TICKET_DONE;
      break;
    case 'bigChain':
      s.bigChain = w.n - short;
      break;
    case 'share':
      s.remaining = TOTAL_SPRINKLES - Math.ceil(w.n * TOTAL_SPRINKLES) + short;
      break;
    case 'secondHelping':
      s.mode = MODE_SECONDS;
      s.endTick = s.tick;
      break;
    case 'noCrew':
      s.mode = MODE_NO_CREW;
      s.endTick = s.tick;
      break;
  }
}

const COUNTED = new Set(['zones', 'finds', 'tickets', 'bigChain', 'share']);

// --- a finished shift, as the endgame tests build one ---

/** Every zone certified (every certificate owned), and whatever else is asked. */
function certified(seed = HOUSE_SEED, mode = MODE_FIRST, extra: Record<string, number> = {}): Sim {
  const sim = newSim(seed, mode);
  own(sim, { [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].zones!.length, ...extra });
  return sim;
}

function idle(sim: Sim): InputFrame {
  return { ...neutralInput(sim.s.p.yaw), aimYaw: sim.s.p.aimYaw, aimPitch: sim.s.p.aimPitch };
}

function tick(sim: Sim, n = 1): void {
  for (let i = 0; i < n; i++) step(sim, idle(sim));
}

/** A metre short of the protected sprinkle, aiming the tweezers at it. */
function aimAtLast(sim: Sim): InputFrame {
  const w = sim.world;
  const h = slotHash(w.lastCell, w.lastSlot);
  const l = { u: slotU(w.lastCell, w.lastSlot, h), v: slotV(w.lastCell, w.lastSlot, h) };
  const p = sim.s.p;
  p.u = l.u - 1 / ringAt(l.v);
  p.v = l.v;
  const out = [0, 0];
  aimAngles(p.u, p.v, EYE_HEIGHT, l.u, l.v, out);
  return { mf: 0, ms: 0, yaw: p.yaw, aimYaw: out[0], aimPitch: out[1], buttons: BTN_USE };
}

/** Sweep everything but the protected sprinkle, pluck it, walk back to the bell and ring it. */
function finish(sim: Sim): void {
  for (let t = 0; t < TILES && sim.s.remaining > 1; t++) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_ANTS);
  expect(sim.s.remaining).toBe(1);
  tick(sim);
  for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
  expect(sim.s.remaining).toBe(0);
  const b = passProp('bell');
  sim.s.p.u = b.x / R_MAJOR;
  sim.s.p.v = b.y / R_TUBE;
  expect(applyCommand(sim, { t: 'bell' })).toBe(true);
  expect(sim.s.endTick).toBeGreaterThanOrEqual(0);
}

/** Pluck for real, aiming at the nearest sprinkle, until `n` have been plucked. */
function pluckSome(sim: Sim, n: number): void {
  for (let i = 0; i < 60 * 60 && sim.s.plucked < n; i++) step(sim, aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw));
  expect(sim.s.plucked).toBeGreaterThanOrEqual(n);
}

// --- saves ---

interface Snap {
  json: string;
  regions: Uint8Array[];
  tileDone: Uint8Array;
}

function snap(sim: Sim): Snap {
  const regions: Uint8Array[] = [];
  for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(sim.world, sim.s, r));
  return { json: JSON.stringify(makeHeader(sim.s)), regions, tileDone: sim.s.tileDone.slice() };
}

function load(sim: Sim, x: Snap, patch: Record<string, unknown> = {}): Sim {
  const w = sim.world;
  const back = attachSim(w, restoreState(w, { ...(JSON.parse(x.json) as SaveHeader), ...patch } as SaveHeader, x.regions, x.tileDone));
  refreshDerived(back);
  return back;
}

function refused(fn: () => unknown, reason = 'field'): void {
  let err: unknown = null;
  try {
    fn();
  } catch (e) {
    err = e;
  }
  expect(err, reason).toBeInstanceOf(SaveError);
  expect((err as SaveError).reason).toBe(reason);
}

describe('achievements', () => {
  it('earns nothing on a new shift that nobody has touched', () => {
    const sim = newSim();
    tick(sim, 5);
    expect(earned(sim)).toEqual([]);
    expect(plaqueEvents(sim)).toEqual([]);
  });

  it('earns each one the moment its condition comes true, once, with its event; a count one short earns nothing', () => {
    for (let i = 0; i < ACHIEVEMENTS.length; i++) {
      const a = ACHIEVEMENTS[i];
      if (COUNTED.has(a.when.kind)) {
        const short = newSim();
        meet(short, a.when, true);
        checkAchievements(short);
        expect(short.s.ach[i], `${a.id} one short`).toBe(0);
      }
      const sim = newSim();
      meet(sim, a.when);
      checkAchievements(sim);
      expect(sim.s.ach[i], a.id).toBe(sim.s.tick + 1);
      expect(plaqueEvents(sim), a.id).toContain(a.id);
      expect(new Set(plaqueEvents(sim)).size, a.id).toBe(plaqueEvents(sim).length);
      // and never twice
      sim.ev.length = 0;
      checkAchievements(sim);
      tick(sim, 2);
      expect(plaqueEvents(sim), a.id).not.toContain(a.id);
      expect(sim.s.ach[i], a.id).toBeGreaterThan(0);
    }
  });

  it('keeps the Second Helping badges for Second Helpings: the bell of a first shift earns neither', () => {
    const first = newSim();
    first.s.endTick = first.s.tick;
    checkAchievements(first);
    expect(earned(first)).toEqual(['bell']);
    const seconds = newSim(HOUSE_SEED, MODE_SECONDS);
    seconds.s.endTick = seconds.s.tick;
    checkAchievements(seconds);
    expect(earned(seconds)).toEqual(['bell', 'secondHelping']);
    const noCrew = newSim(HOUSE_SEED, MODE_NO_CREW);
    noCrew.s.endTick = noCrew.s.tick;
    checkAchievements(noCrew);
    expect(earned(noCrew)).toEqual(['bell', 'secondHelping', 'noCrew']);
    for (const a of ACHIEVEMENTS) expect(a.badge === true, a.id).toBe(a.when.kind === 'secondHelping' || a.when.kind === 'noCrew');
  });

  it('does not earn again what a Second Helping kept, and says nothing about it', () => {
    const sim = newSim();
    sim.s.ach[ach('firstPluck')] = ACH_KEPT;
    sim.s.plucked = 5;
    checkAchievements(sim);
    expect(sim.s.ach[ach('firstPluck')]).toBe(ACH_KEPT);
    expect(plaqueEvents(sim)).toEqual([]);
  });

  it('earns them in play: the first pluck on its tick, a perk taken and one put back by command', () => {
    const sim = newSim();
    let pluckTick = -1;
    for (let i = 0; i < 600 && pluckTick < 0; i++) {
      sim.ev.length = 0;
      step(sim, aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw));
      if (sim.s.plucked > 0) pluckTick = sim.s.tick;
    }
    expect(pluckTick, 'the first pluck').toBeGreaterThan(0);
    expect(plaqueEvents(sim)).toContain('firstPluck');
    expect(sim.s.ach[ach('firstPluck')]).toBe(pluckTick);
    // a perk taken at the Pass, then put back: each its own plaque, right after the perk's own event
    sim.s.starsBy[0] = perkPrice('wideChute');
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'perk', id: 'wideChute', on: true })).toBe(true);
    expect(sim.ev.map((e) => e.t)).toEqual(['perk', 'achievement']);
    expect(plaqueEvents(sim)).toEqual(['firstPerk']);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'perk', id: 'wideChute', on: false })).toBe(true);
    expect(plaqueEvents(sim)).toEqual(['refund']);
    expect([sim.s.perksTaken, sim.s.perksBack]).toEqual([1, 1]);
    // a refused command earns nothing
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'perk', id: 'wideChute', on: false })).toBe(false);
    expect(plaqueEvents(sim)).toEqual([]);
  });

  it('counts a popping-candy chain once it has burnt out, and keeps the largest', () => {
    const sim = newSim();
    own(sim, { [CERT_ITEM]: 9 });
    const w = sim.world;
    const cells: number[] = [];
    for (let k = 0; k < w.zoneTileCount[3] && cells.length === 0; k++) {
      const c0 = tileOriginCell(w.tilesByZone[w.zoneTileOffset[3] + k]);
      for (let q = 0; q < 64; q++) {
        const cell = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
        if (isCandyCell(w, cell)) cells.push(cell);
      }
    }
    expect(cells.length).toBeGreaterThan(0);
    expect(removeBits(sim, cells[0], 1 << candySlot(w, cells[0]), SRC_TWEEZERS)).toBe(1);
    expect(sim.s.chains.length).toBe(1);
    expect(sim.s.bigChain).toBe(0);
    let pieces = 0;
    for (let i = 0; i < 60 * 60 && sim.s.chains.length > 0; i++) {
      sim.ev.length = 0;
      run(sim, 1);
      for (const e of eventsOf(sim, 'chain')) pieces = e.pieces;
    }
    expect(pieces).toBeGreaterThan(0);
    expect(sim.s.bigChain).toBe(pieces);
    expect(earned(sim)).toContain('firstChain');
    // a smaller one later does not lower it
    sim.s.bigChain = pieces + 100;
    tick(sim);
    expect(sim.s.bigChain).toBe(pieces + 100);
  });

  it('tells whether a plaque for a catalog row can be had on this shift: not the crew under No Crew', () => {
    const first = newSim();
    const noCrew = newSim(HOUSE_SEED, MODE_NO_CREW);
    for (let i = 0; i < ACHIEVEMENTS.length; i++) {
      const w = ACHIEVEMENTS[i].when;
      const crew = w.kind === 'item' && CATALOG[catalogIndex(w.item)].branch === 'crew';
      expect(achievementOpen(first.s, i), ACHIEVEMENTS[i].id).toBe(true);
      expect(achievementOpen(noCrew.s, i), ACHIEVEMENTS[i].id).toBe(!crew);
    }
  });
});

describe('the Staff Party Fund', () => {
  it('opens when the catalog is bought out, once, and not before, however much is in hand', () => {
    const sim = newSim();
    const hand = partyMc(PARTY.length - 1) * 2;
    sim.s.money = hand;
    tick(sim, 3);
    expect([sim.s.fundAt, sim.s.fund, sim.s.party, sim.s.money]).toEqual([-1, 0, 0, hand]);
    expect(eventsOf(sim, 'fundOpen')).toEqual([]);
    buyOut(sim);
    expect(boughtOut(sim.s)).toBe(true);
    sim.ev.length = 0;
    tick(sim);
    expect(sim.s.fundAt).toBe(sim.s.tick - 1);
    expect(eventsOf(sim, 'fundOpen')).toHaveLength(1);
    // the money in hand at the buy-out goes into the fund, and puts up every decoration it reaches
    expect([sim.s.money, sim.s.fund, sim.s.party]).toEqual([0, hand, PARTY.length]);
    sim.ev.length = 0;
    tick(sim, 5);
    expect(eventsOf(sim, 'fundOpen')).toEqual([]);
  });

  it('takes every payment from then on, puts up each decoration as its total passes the threshold, in order', () => {
    const sim = newSim();
    buyOut(sim);
    tick(sim);
    expect([sim.s.money, sim.s.fund, sim.s.party]).toEqual([0, 0, 0]);
    const earned0 = sim.s.earned;
    pay(sim, partyMc(2));
    expect([sim.s.money, sim.s.fund, sim.s.earned]).toEqual([0, partyMc(2), earned0 + partyMc(2)]);
    tick(sim);
    expect(sim.s.party).toBe(3);
    expect(eventsOf(sim, 'party').map((e) => e.index)).toEqual([0, 1, 2]);
    expect(earned(sim)).toContain('staffParty');
    sim.ev.length = 0;
    pay(sim, partyMc(3) - partyMc(2) - 1);
    tick(sim, 3);
    expect(eventsOf(sim, 'party')).toEqual([]);
    pay(sim, 1);
    tick(sim);
    expect(eventsOf(sim, 'party').map((e) => e.index)).toEqual([3]);
    expect(sim.s.fund).toBe(partyMc(3));
    pay(sim, partyMc(PARTY.length - 1) * 10);
    tick(sim);
    expect(sim.s.party).toBe(PARTY.length);
    expect(partyUp(sim.s.fund)).toBe(PARTY.length);
    sim.ev.length = 0;
    pay(sim, partyMc(PARTY.length - 1));
    tick(sim, 3);
    expect(eventsOf(sim, 'party')).toEqual([]);
    expect(sim.s.money).toBe(0);
  });

  it('takes only what the player would have kept while a certificate issued on credit is still owed', () => {
    const sim = newSim();
    buyOut(sim);
    // the last certificate taken back, every certified zone finished and too little in hand to pay for it
    const cert = catalogIndex(CERT_ITEM);
    const zones = CATALOG[cert].zones!;
    sim.s.levels[cert]--;
    sim.s.zoneCert[zones[zones.length - 1]] = 0;
    refreshDerived(sim);
    expect(boughtOut(sim.s)).toBe(false);
    for (let z = 1; z < zones[zones.length - 1]; z++) sim.s.zoneRem[z] = 0;
    sim.s.money = 12_345;
    sim.ev.length = 0;
    tick(sim);
    // management issues it on credit, which buys the catalog out: the money in hand goes into the fund
    const owed = CATALOG[cert].price[zones.length - 1] * 100_000;
    expect(eventsOf(sim, 'cert')).toEqual([{ t: 'cert', zone: zones[zones.length - 1], credit: true, mc: owed }]);
    expect(eventsOf(sim, 'fundOpen')).toHaveLength(1);
    expect([sim.s.debt, sim.s.money, sim.s.fund]).toEqual([owed, 0, 12_345]);
    // half of each payment still goes to the debt; the fund takes the half the player would have kept
    pay(sim, 1_001);
    expect([sim.s.debt, sim.s.money, sim.s.fund]).toEqual([owed - 500, 0, 12_345 + 501]);
    pay(sim, owed * 4);
    expect([sim.s.debt, sim.s.money, sim.s.fund]).toEqual([0, 0, 12_345 + 501 + owed * 4 - (owed - 500)]);
  });

  it('opens on the last purchase itself, with the money left in hand and the plaque for buying the catalog out', () => {
    const sim = newSim();
    buyOut(sim);
    // take the last level of one row back, and buy it again
    const row = catalogIndex('carry.apron');
    sim.s.levels[row]--;
    refreshDerived(sim);
    expect(boughtOut(sim.s)).toBe(false);
    sim.s.money = CATALOG[row].price[levelCount(CATALOG[row]) - 1] * 100_000 + 4_321;
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'buy', item: 'carry.apron' })).toBe(true);
    expect([sim.s.money, sim.s.fund]).toEqual([0, 4_321]);
    expect(sim.ev.map((e) => e.t).filter((t) => t === 'buy' || t === 'fundOpen' || t === 'party')).toEqual(['buy', 'fundOpen']);
    expect(sim.s.fundAt).toBe(sim.s.tick);
    expect(plaqueEvents(sim)).toContain('catalogOut');
  });
});

describe('No Crew', () => {
  it('closes the crew rows: not offered, refused with a reason, and not needed to buy the catalog out', () => {
    const sim = newSim(HOUSE_SEED, MODE_NO_CREW);
    const crew = CATALOG.map((c, i) => ({ c, i })).filter(({ c }) => c.branch === 'crew' && !c.planned);
    expect(crew.length).toBeGreaterThan(0);
    sim.s.money = 10 ** 15;
    for (const { c, i } of crew) {
      expect(itemState(sim, i), c.id).toBe('closed');
      expect(buyRefusal(sim, i), c.id).toBe('noCrew');
    }
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'buy', item: crew[0].c.id })).toBe(false);
    expect(eventsOf(sim, 'refused')).toEqual([{ t: 'refused', why: 'noCrew' }]);
    buyOut(sim);
    for (const { i } of crew) expect(sim.s.levels[i]).toBe(0);
    expect(boughtOut(sim.s)).toBe(true);
    // on any other shift the crew rows are part of the catalog
    const seconds = newSim(HOUSE_SEED, MODE_SECONDS);
    expect(itemState(seconds, crew[0].i)).not.toBe('closed');
    const levels: Record<string, number> = {};
    for (const c of CATALOG) if (!c.planned && c.branch !== 'crew') levels[c.id] = levelCount(c);
    own(seconds, levels);
    expect(boughtOut(seconds.s)).toBe(false);
  });
});

describe('the Second Helping', () => {
  it('starts on a new donut with the catalog, money and finds reset, the perks kept with their stars, the achievements kept', () => {
    const prev = certified();
    prev.s.starsBy[0] = perkPrice('wideChute');
    expect(applyCommand(prev, { t: 'perk', id: 'wideChute', on: true })).toBe(true);
    finish(prev);
    expect(earned(prev)).toEqual(expect.arrayContaining(['firstPerk', 'bell']));
    const w = worldFor(OTHER_SEED);
    const s = secondHelping(prev.s, w, MODE_SECONDS);
    expect(s.seed).toBe(OTHER_SEED);
    expect(s.mode).toBe(MODE_SECONDS);
    expect([s.tick, s.money, s.endTick, s.fundAt, s.fund, s.party, s.remaining]).toEqual([0, 0, -1, -1, 0, 0, TOTAL_SPRINKLES]);
    expect(s.levels.every((x) => x === 0)).toBe(true);
    expect(Array.from(s.finds).every((f) => f === FIND_BURIED)).toBe(true);
    expect(Array.from(s.perks)).toEqual(Array.from(prev.s.perks));
    expect(s.starsBy[STAR_KEPT]).toBe(perkPrice('wideChute'));
    expect(starsFree(s)).toBe(0);
    for (let i = 0; i < ACHIEVEMENTS.length; i++) expect(s.ach[i], ACHIEVEMENTS[i].id).toBe(prev.s.ach[i] !== 0 ? ACH_KEPT : 0);
    // the kept perk works from the first tick, and can be put back for its stars
    const sim = attachSim(w, s);
    refreshDerived(sim);
    expect(sim.d.inletReach).toBe(2);
    tick(sim);
    expect(plaqueEvents(sim)).toEqual([]);
    expect(applyCommand(sim, { t: 'perk', id: 'wideChute', on: false })).toBe(true);
    expect(starsFree(sim.s)).toBe(perkPrice('wideChute'));
    expect(plaqueEvents(sim)).toEqual(['refund']);
  });

  it('follows only a finished shift, and only as a Second Helping', () => {
    const going = newSim();
    expect(() => secondHelping(going.s, worldFor(OTHER_SEED), MODE_SECONDS)).toThrow();
    going.s.endTick = 0;
    expect(() => secondHelping(going.s, worldFor(OTHER_SEED), MODE_FIRST)).toThrow();
    expect(() => secondHelping(going.s, worldFor(OTHER_SEED), MODE_NO_CREW)).not.toThrow();
  });

  it('earns its badge at its own bell; with No Crew, both badges', () => {
    for (const mode of [MODE_SECONDS, MODE_NO_CREW]) {
      const prev = certified();
      finish(prev);
      const sim = attachSim(worldFor(OTHER_SEED), secondHelping(prev.s, worldFor(OTHER_SEED), mode));
      own(sim, { [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].zones!.length });
      sim.ev.length = 0;
      finish(sim);
      const want = mode === MODE_NO_CREW ? ['secondHelping', 'noCrew'] : ['secondHelping'];
      expect(plaqueEvents(sim), String(mode)).toEqual(want);
    }
  });
});

describe('saves (schemas 7 and 8)', () => {
  it('round-trip the achievements, kept ones included, the largest chain, the perk counts and the fund', () => {
    const prev = certified();
    finish(prev);
    const sim = attachSim(worldFor(OTHER_SEED), secondHelping(prev.s, worldFor(OTHER_SEED), MODE_NO_CREW));
    refreshDerived(sim);
    pluckSome(sim, 3);
    buyOut(sim);
    sim.s.money = partyMc(1);
    const e0 = sim.s.earned;
    tick(sim, 2);
    // the money in hand, and what the two ticks paid (a pluck in hand may land on them)
    expect([sim.s.party, sim.s.money, sim.s.fund]).toEqual([2, 0, partyMc(1) + sim.s.earned - e0]);
    sim.s.perksTaken = 4;
    sim.s.perksBack = 2;
    const x = snap(sim);
    const back = load(sim, x);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(snap(back).json).toBe(x.json);
    expect(Array.from(back.s.ach).some((v) => v === ACH_KEPT)).toBe(true);
    // both play on alike, and the crew rows stay closed
    tick(sim, 60);
    tick(back, 60);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(itemState(back, catalogIndex('crew.ants'))).toBe('closed');
  });

  it('refuse achievements, counts and a fund that do not add up', () => {
    const sim = newSim();
    pluckSome(sim, 1);
    expect(earned(sim)).toContain('firstPluck');
    const x = snap(sim);
    const tickNow = sim.s.tick;
    expect(() => load(sim, x)).not.toThrow();
    refused(() => load(sim, x, { ach: { noSuchPlaque: 1 } }));
    refused(() => load(sim, x, { ach: { firstPluck: tickNow + 2 } }));
    refused(() => load(sim, x, { ach: { firstPluck: 0 } }));
    refused(() => load(sim, x, { ach: { firstPluck: 1.5 } }));
    refused(() => load(sim, x, { ach: [1] }));
    refused(() => load(sim, x, { bigChain: 4 }));
    refused(() => load(sim, x, { perksTaken: -1 }));
    refused(() => load(sim, x, { fundAt: 0 }));
    refused(() => load(sim, x, { fund: 1 }));
    refused(() => load(sim, x, { fund: -1 }));
    refused(() => load(sim, x, { party: 1 }));
    refused(() => load(sim, x, { mode: 3 }));
    // a bought-out catalog may have its fund open, holding all the spare money, with no decoration its total has not reached
    buyOut(sim);
    sim.s.money = partyMc(1) + 7;
    const e0 = sim.s.earned;
    tick(sim);
    expect([sim.s.money, sim.s.fund, sim.s.party]).toEqual([0, partyMc(1) + 7 + sim.s.earned - e0, 2]);
    const y = snap(sim);
    expect(() => load(sim, y)).not.toThrow();
    expect(() => load(sim, y, { party: 1 })).not.toThrow();
    refused(() => load(sim, y, { fundAt: sim.s.tick + 1 }));
    refused(() => load(sim, y, { money: 1 }));
    refused(() => load(sim, y, { fund: 1.5 }));
    refused(() => load(sim, y, { party: 3 }));
    refused(() => load(sim, y, { fund: partyMc(1) - 1 }));
    refused(() => load(sim, y, { party: PARTY.length + 1 }));
  });

  it('migrate a schema 7 save: an open fund takes the money in hand as its total; a closed one leaves it in hand', () => {
    // open: under schema 7 the fund was the money in hand, and the money box showed it as the fund
    const sim = newSim();
    pluckSome(sim, 1);
    buyOut(sim);
    sim.s.money = partyMc(2) + 99;
    const e0 = sim.s.earned;
    tick(sim);
    const total = partyMc(2) + 99 + sim.s.earned - e0;
    expect([sim.s.money, sim.s.fund, sim.s.party]).toEqual([0, total, 3]);
    const x = snap(sim);
    const old = JSON.parse(x.json) as Record<string, unknown>;
    old.schema = 7;
    before8(old);
    expect([old.money, 'fund' in old]).toEqual([total, false]);
    expect(unreadable(old)).toBeNull();
    const back = attachSim(sim.world, restoreState(sim.world, old as unknown as SaveHeader, x.regions, x.tileDone));
    refreshDerived(back);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    // it plays on alike, with nothing put up again
    sim.ev.length = 0;
    tick(sim, 30);
    tick(back, 30);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(eventsOf(back, 'party')).toEqual([]);
    expect(eventsOf(back, 'fundOpen')).toEqual([]);
    // closed: the money stays in hand, and the fund starts at nothing
    const going = newSim();
    pluckSome(going, 1);
    going.s.money = 5_000_000;
    const z = snap(going);
    const old2 = JSON.parse(z.json) as Record<string, unknown>;
    old2.schema = 7;
    before8(old2);
    const s2 = restoreState(going.world, old2 as unknown as SaveHeader, z.regions, z.tileDone);
    expect([s2.money, s2.fund, s2.fundAt, s2.party]).toEqual([5_000_000, 0, -1, 0]);
    expect(hashState(s2)).toBe(hashState(going.s));
  });

  it('migrate a schema 6 save: what it has earned, quietly; one piece for a chain gone off; the perks held as taken', () => {
    const sim = certified();
    pluckSome(sim, 2);
    // zone 1 finished by the ants: its tiles, its stars and the first rungs of the ladder, for a perk
    const w = sim.world;
    for (let k = w.zoneTileOffset[1]; k < w.zoneTileOffset[2]; k++) sweepTile(sim, w.tilesByZone[k], SRC_ANTS);
    tick(sim);
    expect(applyCommand(sim, { t: 'perk', id: 'wideChute', on: true })).toBe(true);
    // a chain has gone off and burnt out
    sim.s.chainSeq = 1;
    buyOut(sim);
    sim.s.money = partyMc(0);
    const x = snap(sim);
    const old = JSON.parse(x.json) as Record<string, unknown>;
    old.schema = 6;
    before7(old);
    const s = restoreState(sim.world, old as unknown as SaveHeader, x.regions, x.tileDone);
    expect([s.bigChain, s.perksTaken, s.perksBack, s.fundAt, s.party]).toEqual([1, 1, 0, -1, 0]);
    expect(s.starsBy[STAR_KEPT]).toBe(0);
    // every achievement it meets is earned, at the save's tick, and no other
    for (let i = 0; i < ACHIEVEMENTS.length; i++) {
      expect(s.ach[i], ACHIEVEMENTS[i].id).toBe(achievementMet(s, ACHIEVEMENTS[i].when, i) ? sim.s.tick + 1 : 0);
    }
    for (const id of ['firstPluck', 'firstTile', 'firstZone', 'firstPerk', 'firstChain', 'catalogOut', 'brush', 'flies']) expect(s.ach[ach(id)], id).toBeGreaterThan(0);
    // the next tick says nothing of what was earned before, opens the fund and puts up what it reaches
    const back = attachSim(sim.world, s);
    refreshDerived(back);
    const quiet = earned(back);
    tick(back);
    // (a pour under way at the save may finish on it, and earn its plaque then)
    expect(plaqueEvents(back)).toContain('staffParty');
    for (const id of plaqueEvents(back)) expect(quiet, id).not.toContain(id);
    expect(eventsOf(back, 'fundOpen')).toHaveLength(1);
    expect(eventsOf(back, 'party').map((e) => e.index)).toEqual([0]);
  });
});

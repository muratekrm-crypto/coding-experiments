// Saves: the mask goes out as 64 region blobs, everything else as a JSON
// header; loading recounts every derived number from the mask and refuses
// anything that would break the counter's invariants.

import { describe, expect, it } from 'vitest';
import { catalogIndex } from '../../src/content/catalog.ts';
import { ZONE_STARS, perkIndex } from '../../src/content/perks.ts';
import { TOOL_RIDE } from '../../src/content/tools.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import {
  REGIONS,
  REGION_BYTES,
  SAVE_FORMAT,
  SRC_ANTS,
  STATE_SCHEMA,
  SaveError,
  applyCommand,
  attachSim,
  clearDirty,
  encodeRegion,
  hashState,
  makeHeader,
  migrateHeader,
  neutralInput,
  newGameState,
  refreshDerived,
  restoreState,
  step,
  earnAchievements,
  sweepTile,
  unreadable,
  type GameState,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { SCHEMA7_FIELDS, SCHEMA8_FIELDS, SCHEMA9_FIELDS, aimAtNearest, assertConservation, assertHealthy, before7, newSim, own, worldFor } from './helpers.ts';

interface Snapshot {
  header: SaveHeader;
  json: string;
  regions: Uint8Array[];
  tileDone: Uint8Array;
}

function snapshot(sim: Sim): Snapshot {
  const regions: Uint8Array[] = [];
  for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(sim.world, sim.s, r));
  const json = JSON.stringify(makeHeader(sim.s));
  return { header: JSON.parse(json) as SaveHeader, json, regions, tileDone: sim.s.tileDone.slice() };
}

function load(snap: Snapshot): Sim {
  const sim = attachSim(worldFor(), restoreState(worldFor(), JSON.parse(snap.json) as SaveHeader, snap.regions, snap.tileDone));
  refreshDerived(sim);
  return sim;
}

/** A short session: pluck a pouchful, walk a little, keep plucking. */
function play(sim: Sim, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    const inp = aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw);
    if (i % 200 < 30) inp.mf = 1;
    step(sim, inp);
    sim.ev.length = 0;
  }
}

function expectRefused(fn: () => unknown, reason: string): void {
  let err: unknown = null;
  try {
    fn();
  } catch (e) {
    err = e;
  }
  expect(err, `expected the save to be refused for: ${reason}`).toBeInstanceOf(SaveError);
  expect((err as SaveError).reason).toBe(reason);
}

describe('saves', () => {
  it('round-trips a played state to the same hash, and save, load, save again gives identical bytes', () => {
    const sim = newSim();
    play(sim, 60 * 12);
    expect(TOTAL_SPRINKLES - sim.s.remaining).toBeGreaterThan(10);
    const a = snapshot(sim);
    expect(a.regions.every((r) => r.length === REGION_BYTES)).toBe(true);
    const loaded = load(a);
    expect(hashState(loaded.s)).toBe(hashState(sim.s));
    assertConservation(loaded);
    assertHealthy(loaded);
    const b = snapshot(loaded);
    expect(b.json).toBe(a.json);
    for (let r = 0; r < REGIONS; r++) expect(Buffer.from(b.regions[r]).equals(Buffer.from(a.regions[r])), `region ${r}`).toBe(true);
    expect(Buffer.from(b.tileDone).equals(Buffer.from(a.tileDone))).toBe(true);
    // and the loaded game carries on exactly like the original
    play(sim, 300);
    play(loaded, 300);
    expect(hashState(loaded.s)).toBe(hashState(sim.s));
  });

  it('refuses a save that would put a sprinkle back or break the counter', () => {
    const sim = newSim();
    play(sim, 60 * 6);
    const good = snapshot(sim);
    const w = worldFor();

    // a removed bit that was never there on the new donut
    {
      const regions = good.regions.map((r) => r.slice());
      let cell = 0;
      while (w.orig[cell] === 0xffff || w.orig[cell] === 0) cell++;
      const col = cell & 4095;
      const row = cell >>> 12;
      const r = (row >> 7) * 8 + (col >> 9);
      const k = ((row & 127) * 512 + (col & 511)) * 2;
      let missing = 0;
      for (let b = 0; b < 16; b++) if ((w.orig[cell] & (1 << b)) === 0) missing = 1 << b;
      const v = regions[r][k] | (regions[r][k + 1] << 8) | missing;
      regions[r][k] = v & 255;
      regions[r][k + 1] = v >> 8;
      expectRefused(() => restoreState(w, good.header, regions, good.tileDone), 'mask');
    }
    // a counter that disagrees with the mask (one sprinkle quietly added back)
    expectRefused(() => restoreState(w, { ...good.header, remaining: good.header.remaining + 1 }, good.regions, good.tileDone), 'counter');
    // removed + remaining must stay exactly the total
    const removedBy = good.header.removedBy.slice();
    removedBy[0] += 1;
    expectRefused(() => restoreState(w, { ...good.header, removedBy }, good.regions, good.tileDone), 'removed');
    // another donut, another format, a missing region, a truncated region
    expectRefused(() => restoreState(w, { ...good.header, seed: good.header.seed + 1 }, good.regions, good.tileDone), 'seed');
    expectRefused(() => restoreState(w, { ...good.header, format: 99 }, good.regions, good.tileDone), 'format');
    expectRefused(() => restoreState(w, good.header, good.regions.slice(1), good.tileDone), 'regions');
    expectRefused(() => restoreState(w, good.header, [good.regions[0].slice(0, 100), ...good.regions.slice(1)], good.tileDone), 'region size');
    // money cannot be negative, fractional or missing
    expectRefused(() => restoreState(w, { ...good.header, money: -1 }, good.regions, good.tileDone), 'field');
    expectRefused(() => restoreState(w, { ...good.header, money: 0.5 }, good.regions, good.tileDone), 'field');
    expectRefused(() => restoreState(w, { ...good.header, money: Number.NaN }, good.regions, good.tileDone), 'field');
    // the protected last sprinkle cannot be marked gone while others remain
    expectRefused(() => restoreState(w, { ...good.header, lastAlive: 0 }, good.regions, good.tileDone), 'last sprinkle');
    // and the untouched snapshot still loads
    expect(() => load(good)).not.toThrow();
  });
});

/** Twenty-six minutes of the reference player: levels, certificates, inlets, colonies and the Time Clock in use. */
function playedEconomy(): Sim {
  const sim = newSim();
  const bot = new Bot(sim, MODELS.steady, HOUSE_SEED);
  for (let i = 0; i < 26 * 3600; i++) {
    step(sim, bot.tick());
    bot.observe(sim.ev);
    sim.ev.length = 0;
    sim.fx.n = 0;
    clearDirty(sim);
  }
  return sim;
}

describe('saves, format 2 (the economy)', () => {
  const sim = playedEconomy();
  const good = snapshot(sim);
  const w = worldFor();

  it('round-trips levels, certificates, inlets, colonies, debt and the history ring', () => {
    expect(sim.s.colonies.length).toBeGreaterThan(0);
    expect(sim.s.inlets.length).toBeGreaterThan(1);
    expect(Object.keys(good.header.levels).length).toBeGreaterThan(10);
    expect(sim.s.zoneCert[2]).toBe(1);
    expect(sim.s.histN).toBeGreaterThan(60);
    const loaded = load(good);
    expect(hashState(loaded.s)).toBe(hashState(sim.s));
    expect(snapshot(loaded).json).toBe(good.json);
    expect(Array.from(loaded.s.levels)).toEqual(Array.from(sim.s.levels));
    expect(loaded.d).toEqual(sim.d);
    // the crew carry on exactly as before the save
    const twin = load(good);
    for (const x of [twin, loaded]) {
      for (let i = 0; i < 1200; i++) {
        step(x, neutralInput(x.s.p.yaw));
        x.ev.length = 0;
      }
    }
    expect(loaded.s.removedBy[SRC_ANTS]).toBeGreaterThan(sim.s.removedBy[SRC_ANTS]);
    expect(hashState(loaded.s)).toBe(hashState(twin.s));
    assertConservation(loaded);
    assertHealthy(loaded);
  });

  it('refuses levels, certificates, inlets and colonies that do not add up', () => {
    const h = good.header;
    const with_ = (patch: Partial<SaveHeader>): (() => unknown) => () => restoreState(w, { ...h, ...patch }, good.regions, good.tileDone);
    expectRefused(with_({ levels: { ...h.levels, 'no.such.item': 1 } }), 'levels');
    expectRefused(with_({ levels: { ...h.levels, 'carry.apron': 6 } }), 'levels');
    expectRefused(with_({ levels: { ...h.levels, 'carry.apron': 1.5 } }), 'field');
    expectRefused(with_({ levels: [] as unknown as Record<string, number> }), 'field');
    // a zone flag without its certificate, or a certificate without its zone
    const zoneCert = h.zoneCert.slice();
    zoneCert[3] = 1;
    expectRefused(with_({ zoneCert }), 'certificates');
    const levels = { ...h.levels };
    delete levels['paper.cert'];
    expectRefused(with_({ levels }), 'certificates');
    // more inlets or colonies than permits and colony levels allow
    const extraInlet = { u: 1, v: 0, kind: 1, acc: 0 };
    expectRefused(with_({ inlets: [...h.inlets, ...Array.from({ length: 9 }, () => extraInlet)] }), 'inlets');
    expectRefused(with_({ colonies: [...h.colonies, ...Array.from({ length: 9 }, () => ({ u: 1, v: 0, acc: 0 }))] }), 'colonies');
    expectRefused(with_({ inlets: [{ ...h.inlets[0], kind: 1 }, ...h.inlets.slice(1)] }), 'field');
    // the debt and the Time Clock are whole, non-negative numbers
    expectRefused(with_({ debt: -1 }), 'field');
    expectRefused(with_({ debt: 0.5 }), 'field');
    const hist = h.hist.slice();
    hist[5] = Number.NaN;
    expectRefused(with_({ hist }), 'field');
    expectRefused(with_({ act: h.act.slice(1) }), 'field');
    expect(() => load(good)).not.toThrow();
  });

  it('migrates a format 1 save (the toy) to an empty catalog, no crew and a fresh Time Clock', () => {
    const toy = newSim();
    play(toy, 60 * 8);
    const snap = snapshot(toy);
    // exactly the fields format 1 wrote (src/sim/serialize.ts at the M1 exit)
    const old = JSON.parse(snap.json) as Record<string, unknown>;
    old.format = 1;
    old.schema = 1;
    before7(old);
    for (const k of ['colonies', 'levels', 'debt', 'act', 'toolWork', 'hist', 'histN', ...SCHEMA3_FIELDS, ...SCHEMA4_FIELDS, ...SCHEMA6_FIELDS]) delete old[k];
    schema2Inlets(old);
    const p = old.p as Record<string, unknown>;
    for (const k of ['lastUse', 'load', 'stepE', 'stepS', ...SCHEMA3_PLAYER]) delete p[k];
    const { header, from } = migrateHeader(old);
    expect(from).toBe(1);
    expect(header.format).toBe(SAVE_FORMAT);
    const s = restoreState(w, old as unknown as SaveHeader, snap.regions, snap.tileDone);
    expect(s.remaining).toBe(toy.s.remaining);
    expect(s.money).toBe(toy.s.money);
    expect(Array.from(s.removedBy)).toEqual(Array.from(toy.s.removedBy));
    expect(s.colonies).toEqual([]);
    expect(s.levels.every((x) => x === 0)).toBe(true);
    expect(s.debt).toBe(0);
    expect(s.act.every((x) => x === 0)).toBe(true);
    // and the migrated game plays on and saves as format 2
    const sim2 = attachSim(w, s);
    refreshDerived(sim2);
    play(sim2, 600);
    assertConservation(sim2);
    assertHealthy(sim2);
    expect(snapshot(sim2).header.format).toBe(SAVE_FORMAT);
    // a format that never existed is refused
    expectRefused(() => migrateHeader({ ...old, format: 0 }), 'format');
    expectRefused(() => migrateHeader(null), 'header');
  });
});

/** What schema 3 (M3, logistics and crew) added to the header and to the player. */
const SCHEMA3_FIELDS = ['hopperN', 'hopperMc', 'unloadInlet', 'unloadAcc', 'unloadRunN', 'unloadRunMc', 'bots'];
/** What schema 4 (M4, Gold Stars and perks) added to the header. */
const SCHEMA4_FIELDS = [
  'starsBy',
  'milestone',
  'perks',
  'chains',
  'pops',
  'chainSeq',
  'finds',
  'findMark',
  'findAt',
  'forkDry',
  'tipsMc',
  'rail',
  'deck',
  'ticketState',
  'swapAt',
  'plucked',
  'poured',
  'bought',
  'tilesMine',
  'momentLeft',
  'momentN',
  'fly',
  'flyU',
  'flyV',
  'flyMc',
  'rush',
  'dripTiles',
  'dripLeft',
];
const SCHEMA3_PLAYER = ['rideYaw', 'rideV', 'travelT', 'travelU', 'travelV', 'travelKind'];
/** What schema 6 (M5, the receipt at the ending) added to the header. */
const SCHEMA6_FIELDS = ['prog', 'progEvery', 'endStats'];

/** Turn a schema 3 header's inlets back into what schema 2 wrote (an unused 'load' where 'acc' is now). */
function schema2Inlets(h: Record<string, unknown>): void {
  h.inlets = (h.inlets as Record<string, unknown>[]).map(({ acc: _acc, ...rest }) => ({ ...rest, load: 0 }));
}

describe('saves, schema 3 (logistics and crew)', () => {
  const w = worldFor();

  it('migrates a schema 2 save (the economy) to a parked Glazier with an empty hopper', () => {
    const sim = newSim();
    play(sim, 60 * 8);
    const snap = snapshot(sim);
    // exactly the fields schema 2 wrote (src/sim/serialize.ts at the M2 exit)
    const old = JSON.parse(snap.json) as Record<string, unknown>;
    expect(old.schema).toBe(STATE_SCHEMA);
    old.schema = 2;
    before7(old);
    for (const k of [...SCHEMA3_FIELDS, ...SCHEMA4_FIELDS, ...SCHEMA6_FIELDS]) delete old[k];
    schema2Inlets(old);
    const p = old.p as Record<string, unknown>;
    for (const k of SCHEMA3_PLAYER) delete p[k];
    expect(unreadable(old)).toBeNull();
    const s = restoreState(w, old as unknown as SaveHeader, snap.regions, snap.tileDone);
    expect(s.schema).toBe(STATE_SCHEMA);
    expect(s.hopperN).toBe(0);
    expect(s.hopperMc).toBe(0);
    expect(s.unloadInlet).toBe(-1);
    expect(s.p.rideYaw).toBe(sim.s.p.yaw);
    expect(s.p.rideV).toBe(0);
    expect(s.p.travelT).toBe(0);
    expect(s.bots).toEqual([]);
    expect(s.inlets.every((i) => i.acc === 0 && !('load' in i))).toBe(true);
    // everything else is exactly what was saved, and what schema 4 added starts as in a new game
    // (the tutorial's first ticket, already on the rail and done in those 8 seconds, is not)
    const back = attachSim(w, s);
    refreshDerived(back);
    const fresh = newGameState(w, sim.s.mode) as unknown as Record<string, unknown>;
    const want = { ...sim.s } as unknown as Record<string, unknown>;
    for (const k of [...SCHEMA4_FIELDS, ...SCHEMA6_FIELDS, ...SCHEMA7_FIELDS, ...SCHEMA8_FIELDS, ...SCHEMA9_FIELDS]) want[k] = fresh[k];
    // the achievements the migrated state already meets are earned as it loads, quietly
    want.ach = new Float64Array(fresh.ach as Float64Array);
    earnAchievements(want as unknown as GameState, null);
    expect(sim.s.rail.length + sim.s.plucked).toBeGreaterThan(0);
    expect(hashState(back.s)).toBe(hashState(want as unknown as GameState));
    // a schema from the future is not readable, and says so
    expect(unreadable({ ...old, schema: STATE_SCHEMA + 1 })).toBe(`schema ${STATE_SCHEMA + 1}`);
  });

  it("round-trips a loaded hopper, the Glazier's heading and an unload in progress", () => {
    const sim = newSim();
    sim.s.hopperN = 1234;
    sim.s.hopperMc = 987_654;
    sim.s.unloadInlet = 0;
    sim.s.unloadAcc = 0.25;
    sim.s.unloadRunN = 40;
    sim.s.unloadRunMc = 32_000;
    sim.s.p.rideYaw = 1.25;
    sim.s.p.rideV = 3.5;
    const back = load(snapshot(sim));
    expect(hashState(back.s)).toBe(hashState(sim.s));
    const h = snapshot(sim).header;
    const with_ = (patch: Partial<SaveHeader>): (() => unknown) => () => restoreState(w, { ...h, ...patch }, snapshot(sim).regions, sim.s.tileDone.slice());
    expectRefused(with_({ unloadInlet: 5 }), 'field');
    expectRefused(with_({ hopperN: -1 }), 'field');
    expectRefused(with_({ hopperN: 0, hopperMc: 5 }), 'field');
    expectRefused(with_({ p: { ...h.p, rideYaw: Number.NaN } }), 'field');
  });

  it('round-trips a Glazier parked facing any way to the same hash: a stopped machine moves at +0, not -0', () => {
    for (const yaw of [2.5, -2.5, -0.5, 0.5]) {
      const sim = newSim();
      own(sim, { 'vac.unlock': 1, 'ride.unlock': 1 });
      sim.s.p.yaw = yaw;
      expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
      for (let i = 0; i < 30; i++) step(sim, neutralInput(sim.s.p.yaw));
      expect(sim.s.p.rideV).toBe(0);
      // a save writes -0 as 0, so a -0 here would be a different state after loading
      expect(Object.is(sim.s.p.ve, 0) && Object.is(sim.s.p.vs, 0), `velocity at heading ${yaw}`).toBe(true);
      expect(hashState(load(snapshot(sim)).s)).toBe(hashState(sim.s));
    }
  });

  it('round-trips posts, busbots mid-lane and a tube ride in progress', () => {
    const sim = newSim();
    const set = (id: string, lv: number): void => {
      sim.s.levels[catalogIndex(id)] = lv;
    };
    set('crew.posts', 1);
    set('crew.postCount', 2);
    set('crew.bots', 1);
    set('crew.fleet', 1);
    set('legs.tubePass', 1);
    refreshDerived(sim);
    sim.s.inlets.push({ u: 0.5, v: 0.2, kind: 2, acc: 12.75 });
    sim.s.bots.push({ block: 17, k: 300, acc: 0.5, fill: 20, trip: 3.25, tripLen: 7.5 }, { block: -1, k: 0, acc: 0, fill: 4.5, trip: 0, tripLen: 0 });
    sim.s.p.travelT = 30;
    sim.s.p.travelU = 1.5;
    sim.s.p.travelV = -0.25;
    sim.s.p.travelKind = 1;
    const back = load(snapshot(sim));
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(back.s.bots).toEqual(sim.s.bots);
    expect(back.s.inlets[1]).toEqual({ u: 0.5, v: 0.2, kind: 2, acc: 12.75 });
    // what a damaged or edited save could claim, refused with a reason
    const h = snapshot(sim).header;
    const with_ = (patch: Partial<SaveHeader>): (() => unknown) => () => restoreState(w, { ...h, ...patch }, snapshot(sim).regions, sim.s.tileDone.slice());
    const post = { u: 1, v: 0, kind: 2, acc: 0 };
    // more posts than the two levels own (one with the unlock, three with the count)
    expectRefused(with_({ inlets: [...h.inlets, post, post, post, post] }), 'inlets');
    expectRefused(with_({ inlets: [...h.inlets, { ...post, kind: 3 }] }), 'field');
    expectRefused(with_({ inlets: [...h.inlets, { ...post, acc: -1 }] }), 'field');
    const bot = { block: 3, k: 0, acc: 0, fill: 0, trip: 0, tripLen: 0 };
    expectRefused(with_({ bots: [...h.bots, bot] }), 'bots');
    expectRefused(with_({ bots: [{ ...bot, block: 99_999 }] }), 'field');
    expectRefused(with_({ bots: [{ ...bot, k: 1.5 }] }), 'field');
    expectRefused(with_({ bots: [{ ...bot, acc: Number.NaN }] }), 'field');
    expectRefused(with_({ bots: [{ ...bot, acc: -2 }] }), 'field');
    // the hopper holds 20 s of sweeping; a trip is never longer than itself
    expectRefused(with_({ bots: [{ ...bot, fill: 21 }] }), 'field');
    expectRefused(with_({ bots: [{ ...bot, trip: 5, tripLen: 4 }] }), 'field');
    expectRefused(with_({ bots: [{ ...bot, trip: -1 }] }), 'field');
    expectRefused(with_({ bots: [{ block: 3, k: 0, acc: 0 } as typeof bot] }), 'field');
    expectRefused(with_({ p: { ...h.p, travelT: 100_000 } }), 'field');
    expectRefused(with_({ p: { ...h.p, travelKind: 2 } }), 'field');
  });
});

describe('saves, schema 4 (Gold Stars and perks)', () => {
  const w = worldFor();

  /** Zone 1 finished by the ants (its stars and the first rungs paid), and the wide chute held. */
  function starred(): Sim {
    const sim = newSim();
    for (let t = 0; t < sim.world.tileZone.length; t++) if (sim.world.tileZone[t] === 1 && sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_ANTS);
    step(sim, neutralInput(sim.s.p.yaw));
    expect(sim.s.milestone).toBeGreaterThanOrEqual(4);
    expect(sim.s.starsBy[1]).toBe(ZONE_STARS);
    expect(applyCommand(sim, { t: 'perk', id: 'wideChute', on: true })).toBe(true);
    sim.ev.length = 0;
    return sim;
  }

  it('round-trips the stars by source, the milestone cursor and the perks held', () => {
    const sim = starred();
    const back = load(snapshot(sim));
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(back.s.perks[perkIndex('wideChute')]).toBe(1);
    expect(back.d.inletReach).toBe(2);
    expect(snapshot(back).json).toBe(snapshot(sim).json);
    // and it plays on: no milestone is paid twice
    step(back, neutralInput(back.s.p.yaw));
    expect(back.ev.filter((e) => e.t === 'milestone')).toEqual([]);
  });

  it('migrates a schema 3 save: the zone stars counted from the mask, the milestones passed paid on the first tick, no perks', () => {
    const sim = starred();
    expect(applyCommand(sim, { t: 'perk', id: 'wideChute', on: false })).toBe(true);
    const snap = snapshot(sim);
    // exactly the fields schema 3 wrote (src/sim/serialize.ts at the M3 exit)
    const old = JSON.parse(snap.json) as Record<string, unknown>;
    old.schema = 3;
    before7(old);
    for (const k of [...SCHEMA4_FIELDS, ...SCHEMA6_FIELDS]) delete old[k];
    expect(unreadable(old)).toBeNull();
    const s = restoreState(w, old as unknown as SaveHeader, snap.regions, snap.tileDone);
    expect(s.schema).toBe(STATE_SCHEMA);
    expect(Array.from(s.starsBy)).toEqual([0, ZONE_STARS, 0, 0, 0]);
    expect(s.milestone).toBe(0);
    expect(s.perks.every((x) => x === 0)).toBe(true);
    const back = attachSim(w, s);
    refreshDerived(back);
    step(back, neutralInput(back.s.p.yaw));
    expect(back.ev.filter((e) => e.t === 'milestone').length).toBe(sim.s.milestone);
    expect(Array.from(back.s.starsBy)).toEqual(Array.from(sim.s.starsBy));
  });

  it('refuses stars and perks that do not add up', () => {
    const sim = starred();
    const snap = snapshot(sim);
    const h = snap.header;
    const with_ = (patch: Partial<SaveHeader>): (() => unknown) => () => restoreState(w, { ...h, ...patch }, snap.regions, snap.tileDone);
    // the cursor cannot run ahead of the counter, and its stars must match it
    expectRefused(with_({ milestone: h.milestone + 1 }), 'milestone');
    expectRefused(with_({ starsBy: [h.starsBy[0] + 1, h.starsBy[1], h.starsBy[2], h.starsBy[3], 0] }), 'stars');
    // the zone stars must match the zones finished
    expectRefused(with_({ starsBy: [h.starsBy[0], h.starsBy[1] + ZONE_STARS, h.starsBy[2], h.starsBy[3], 0] }), 'stars');
    // a first shift keeps no stars from an earlier one
    expectRefused(with_({ starsBy: [h.starsBy[0], h.starsBy[1], h.starsBy[2], h.starsBy[3], 3] }), 'stars');
    // perks: known, held once, and costing no more than was earned
    expectRefused(with_({ perks: ['wideChute', 'wideChute'] }), 'perks');
    expectRefused(with_({ perks: ['noSuchPerk'] }), 'perks');
    expectRefused(with_({ perks: ['wideChute', 'earlySweep', 'colourChain'] }), 'perks');
    // malformed fields
    expectRefused(with_({ starsBy: [1, 2] }), 'field');
    expectRefused(with_({ starsBy: [h.starsBy[0], h.starsBy[1], -1, 0, 0] }), 'field');
    expectRefused(with_({ milestone: 0.5 }), 'field');
    expectRefused(with_({ perks: 'wideChute' as unknown as string[] }), 'field');
    expect(() => load(snap)).not.toThrow();
  });
});

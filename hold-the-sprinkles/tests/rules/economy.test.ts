// The economy rules of M2: buying, certificates and credit, tiles and Clean
// Sweep, finished zones, ants and placement. Each test ends with the counter's
// invariants (conservation, nothing negative, nothing NaN).

import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex, levelCount, priceMc } from '../../src/content/catalog.ts';
import { PLACE_TUNING } from '../../src/content/place.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { GU_SHIFT, R_MAJOR, R_TUBE, TILES, TOTAL_SPRINKLES, V_MAX, ringAt, surfDist, tileCenterU, tileCenterV, tileOfCell } from '../../src/sim/geom.ts';
import { tileOriginCell } from '../../src/sim/removal.ts';
import {
  SRC_ANTS,
  SRC_BRUSH,
  SRC_SCRAPER,
  SRC_TWEEZERS,
  applyCommand,
  buy,
  buyRefusal,
  checkCredit,
  clearDirty,
  colonyIdle,
  freeToPlace,
  missingNeed,
  nextPrice,
  pay,
  removeBits,
  shareReached,
  spotRefusal,
  step,
  sweepTile,
  neutralInput,
  type Sim,
} from '../../src/sim/index.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { aroundPass, assertConservation, assertHealthy, eventsOf, goodSpot, newSim, own, run, withPlanned } from './helpers.ts';

const CERT = catalogIndex(CERT_ITEM);
const idx = (id: string): number => catalogIndex(id);
const dollars = (d: number): number => Math.round(d * 100_000);

function tilesOfZone(sim: Sim, z: number): number[] {
  const out: number[] = [];
  for (let t = 0; t < TILES; t++) if (sim.world.tileZone[t] === z && sim.world.tileStart[t] > 0) out.push(t);
  return out;
}

function cellsOfTile(t: number): number[] {
  const c0 = tileOriginCell(t);
  const out: number[] = [];
  for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) out.push(c0 + (r << GU_SHIFT) + q);
  return out;
}

describe('buying from the catalog', () => {
  it('takes exactly the price, raises the level and the stat, and says so', () => {
    const sim = newSim();
    const apron = idx('carry.apron');
    const cap0 = sim.d.pouchCap;
    sim.s.money = dollars(1);
    const price = nextPrice(sim, apron);
    expect(price).toBe(priceMc(CATALOG[apron], 1));
    expect(applyCommand(sim, { t: 'buy', item: 'carry.apron' })).toBe(true);
    expect(sim.s.money).toBe(dollars(1) - price);
    expect(sim.s.levels[apron]).toBe(1);
    expect(sim.d.pouchCap).toBeGreaterThan(cap0);
    expect(eventsOf(sim, 'buy')).toEqual([{ t: 'buy', item: 'carry.apron', level: 1, mc: price }]);
    assertHealthy(sim);
  });

  it('refuses, says why and changes nothing: short of money, locked, maxed, planned, away from the Pass', () => {
    const sim = newSim();
    sim.s.money = 0;
    const check = (id: string, why: string): void => {
      const before = sim.s.levels[idx(id)];
      const money = sim.s.money;
      expect(buyRefusal(sim, idx(id)), id).toBe(why);
      sim.ev.length = 0;
      expect(buy(sim, idx(id))).toBe(false);
      expect(sim.ev).toEqual([{ t: 'refused', why }]);
      expect(sim.s.levels[idx(id)]).toBe(before);
      expect(sim.s.money).toBe(money);
    };
    check('carry.apron', 'money');
    check('brush.radius', 'locked'); // needs the brush
    // every row is built now: one is marked planned for the check, as a row for a later system would be
    withPlanned('fan.unlock', () => check('fan.unlock', 'planned'));
    own(sim, { 'carry.apron': levelCount(CATALOG[idx('carry.apron')]) });
    sim.s.money = dollars(1_000_000);
    check('carry.apron', 'maxed');
    sim.s.p.v = 20 / R_TUBE; // twenty metres out on the frosting
    check('tweezers.speed', 'notAtPass');
    expect(applyCommand(sim, { t: 'buy', item: 'no.such.item' })).toBe(false);
  });

  it('with the pager, buys out on the frosting what it would buy at the Pass', () => {
    const sim = newSim();
    sim.s.money = dollars(1_000);
    sim.s.p.v = 20 / R_TUBE; // twenty metres out on the frosting
    expect(buyRefusal(sim, idx('tweezers.speed'))).toBe('notAtPass');
    own(sim, { 'legs.pager': 1 });
    expect(buyRefusal(sim, idx('tweezers.speed'))).toBe(null);
    expect(applyCommand(sim, { t: 'buy', item: 'tweezers.speed' })).toBe(true);
    expect(sim.s.levels[idx('tweezers.speed')]).toBe(1);
    assertHealthy(sim);
  });

  it('offers an item that arrives with the progress only once its share of the donut is clear (LG-7)', () => {
    const tied = CATALOG.filter((item) => item.opensAt !== undefined);
    expect(tied.length).toBeGreaterThan(0);
    for (const item of tied) {
      // counted in whole sprinkles: one short of the share is too early
      const need = Math.ceil(item.opensAt! * TOTAL_SPRINKLES);
      expect(shareReached({ remaining: TOTAL_SPRINKLES - need + 1 }, item), item.id).toBe(false);
      expect(shareReached({ remaining: TOTAL_SPRINKLES - need }, item), item.id).toBe(true);
      // in a shift, with every other requirement met and the price in hand: locked until then, bought after
      const sim = newSim();
      own(sim, Object.fromEntries(item.requires ?? []));
      sim.s.money = priceMc(item, 1);
      expect(buyRefusal(sim, idx(item.id)), item.id).toBe('locked');
      sim.s.remaining = TOTAL_SPRINKLES - need;
      expect(buyRefusal(sim, idx(item.id)), item.id).toBe(null);
      expect(buy(sim, idx(item.id)), item.id).toBe(true);
      expect(sim.s.levels[idx(item.id)]).toBe(1);
    }
    // an item without a share waits for nothing but its requirements
    expect(shareReached({ remaining: TOTAL_SPRINKLES }, CATALOG[idx('tweezers.speed')])).toBe(true);
  });

  it('never makes a later level cheaper than an earlier one, along every path', () => {
    for (const item of CATALOG) {
      for (let k = 1; k < item.price.length; k++) expect(item.price[k], `${item.id} level ${k + 1}`).toBeGreaterThanOrEqual(item.price[k - 1]);
      for (const [id, lv] of item.requires ?? []) {
        const req = CATALOG[idx(id)];
        expect(item.price[0], `${item.id} after ${id} ${lv}`).toBeGreaterThanOrEqual(req.price[lv - 1]);
      }
      for (const [from, [id, lv]] of item.needsFrom ?? []) {
        expect(item.price[from - 1], `${item.id} ${from} after ${id} ${lv}`).toBeGreaterThanOrEqual(CATALOG[idx(id)].price[lv - 1]);
      }
    }
  });

  it('offers a later level only once what it needs is owned (D538)', () => {
    const rows = CATALOG.filter((item) => item.needsFrom !== undefined);
    expect(rows.map((item) => item.id)).toEqual(['tweezers.speed', 'paper.premium']);
    for (const item of rows) {
      for (const [from, [id, lv]] of item.needsFrom!) {
        const sim = newSim();
        sim.s.remaining = 1_000_000; // whatever the share of the donut it waits for
        sim.s.money = 1e15;
        const all = Object.fromEntries(CATALOG.map((c) => [c.id, levelCount(c)]));
        // every other row owned, and the one it needs a level short
        own(sim, { ...all, [item.id]: from - 1, [id]: lv - 1 });
        expect(missingNeed(sim, item), `${item.id} ${from}`).toEqual([id, lv]);
        expect(buyRefusal(sim, idx(item.id)), `${item.id} ${from}`).toBe('locked');
        expect(buy(sim, idx(item.id)), `${item.id} ${from}`).toBe(false);
        // the level before it does not wait for it
        own(sim, { ...all, [item.id]: from - 2, [id]: lv - 1 });
        expect(missingNeed(sim, item), `${item.id} ${from - 1}`).not.toEqual([id, lv]);
        own(sim, { ...all, [item.id]: from - 1, [id]: lv });
        expect(missingNeed(sim, item), `${item.id} ${from}`).toBe(null);
        expect(buy(sim, idx(item.id)), `${item.id} ${from}`).toBe(true);
        expect(sim.s.levels[idx(item.id)]).toBe(from);
      }
    }
  });

  it('can always be bought out: whatever is on offer leads to every level there is', () => {
    const sim = newSim();
    sim.s.remaining = 1_000_000;
    for (let bought = 1; bought > 0; ) {
      bought = 0;
      for (let i = 0; i < CATALOG.length; i++) {
        sim.s.money = 1e15;
        if (buy(sim, i)) bought++;
      }
      sim.ev.length = 0;
    }
    expect(CATALOG.filter((item, i) => sim.s.levels[i] < levelCount(item)).map((item) => item.id)).toEqual([]);
  });

  it('opens a zone with its certificate; nothing in an uncertified zone can be removed', () => {
    const sim = newSim();
    const t2 = tilesOfZone(sim, 2)[0];
    const cell = cellsOfTile(t2).find((c) => sim.s.rem[c] !== 0)!;
    expect(removeBits(sim, cell, 0xffff, SRC_TWEEZERS)).toBe(0);
    expect(sim.s.remaining).toBe(31_415_926);
    sim.s.money = priceMc(CATALOG[CERT], 1);
    expect(buy(sim, CERT)).toBe(true);
    expect(sim.s.zoneCert[2]).toBe(1);
    expect(sim.s.money).toBe(0);
    expect(eventsOf(sim, 'cert')).toEqual([{ t: 'cert', zone: 2, credit: false, mc: priceMc(CATALOG[CERT], 1) }]);
    expect(removeBits(sim, cell, 0xffff, SRC_TWEEZERS)).toBeGreaterThan(0);
    assertConservation(sim);
  });
});

describe('tiles and Clean Sweep', () => {
  it('finishes a tile at 3% left: the stragglers go to whoever set it off and are paid at once, with the tile bonus', () => {
    const sim = newSim();
    own(sim, { 'paper.tileBonus': 1 });
    expect(sim.d.tileBonus).toBe(0.1);
    const lastTile = tileOfCell(sim.world.lastCell);
    const t = tilesOfZone(sim, 1).find((x) => x !== lastTile && sim.world.tileStart[x] > 200)!;
    const start = sim.world.tileStart[t];
    const at = sim.sweepAt[t];
    expect(at).toBe(Math.floor(0.03 * start));
    for (const cell of cellsOfTile(t)) {
      let m = sim.s.rem[cell];
      while (m !== 0 && sim.s.tileRem[t] > at + 1) {
        const bit = m & -m;
        m ^= bit;
        expect(removeBits(sim, cell, bit, SRC_TWEEZERS)).toBe(1);
      }
    }
    expect(sim.s.tileRem[t]).toBe(at + 1);
    expect(sim.s.tileDone[t]).toBe(0);
    const money0 = sim.s.money;
    const brush0 = sim.s.removedBy[SRC_BRUSH];
    sim.ev.length = 0;
    const cell = cellsOfTile(t).find((c) => sim.s.rem[c] !== 0)!;
    expect(removeBits(sim, cell, sim.s.rem[cell] & -sim.s.rem[cell], SRC_BRUSH)).toBe(1);
    expect(sim.s.tileDone[t]).toBe(1);
    expect(sim.s.tileRem[t]).toBe(0);
    for (const c of cellsOfTile(t)) expect(sim.s.rem[c]).toBe(0);
    expect(sim.s.removedBy[SRC_BRUSH] - brush0).toBe(at + 1);
    const val = sim.valTool[1];
    const bonus = Math.floor(0.1 * start * val);
    expect(eventsOf(sim, 'tileDone')).toEqual([{ t: 'tileDone', tile: t, src: SRC_BRUSH, n: at, bonus }]);
    // the one sprinkle that set it off goes to the pouch as usual; the stragglers and the bonus are paid now
    expect(sim.s.money - money0).toBe(at * val + bonus);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('finishes the tile that holds the last sprinkle without taking it', () => {
    const sim = newSim();
    const w = sim.world;
    const t = tileOfCell(w.lastCell);
    sweepTile(sim, t, SRC_TWEEZERS);
    expect(sim.s.tileDone[t]).toBe(1);
    expect(sim.s.tileRem[t]).toBe(0);
    expect(sim.s.rem[w.lastCell]).toBe(1 << w.lastSlot);
    expect(sim.s.lastAlive).toBe(1);
    // and no tool can take it while others remain
    expect(removeBits(sim, w.lastCell, 0xffff, SRC_TWEEZERS)).toBe(0);
    assertConservation(sim);
  });

  it('pays the zone bonus once, when the zone\'s last tile is finished', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 1, 'paper.zoneBonus': 1 });
    const tiles = tilesOfZone(sim, 1);
    const share = CATALOG[idx('paper.zoneBonus')].values![0];
    expect(sim.d.zoneBonus).toBe(share);
    const zoneValue = Math.floor(share * sim.world.zoneStart[1] * sim.valTool[1]);
    sim.ev.length = 0;
    for (const t of tiles.slice(0, -1)) sweepTile(sim, t, SRC_TWEEZERS);
    expect(eventsOf(sim, 'zoneDone')).toEqual([]);
    const money0 = sim.s.money;
    sweepTile(sim, tiles[tiles.length - 1], SRC_TWEEZERS);
    expect(sim.s.zoneRem[1]).toBe(0);
    expect(eventsOf(sim, 'zoneDone')).toEqual([{ t: 'zoneDone', zone: 1, bonus: zoneValue }]);
    expect(sim.s.money - money0).toBeGreaterThanOrEqual(zoneValue);
    sweepTile(sim, tiles[0], SRC_TWEEZERS); // already finished: nothing happens
    expect(eventsOf(sim, 'zoneDone')).toHaveLength(1);
    expect(sim.s.tilesDone).toBe(tiles.length);
    assertConservation(sim);
    assertHealthy(sim);
  });
});

describe('credit when stuck', () => {
  it('issues the next certificate on credit only when every certified zone is done and nothing can pay for it', () => {
    const sim = newSim();
    const price = priceMc(CATALOG[CERT], 1);
    checkCredit(sim); // zone 1 has work left
    expect(sim.s.levels[CERT]).toBe(0);
    for (const t of tilesOfZone(sim, 1)) sweepTile(sim, t, SRC_TWEEZERS);
    sim.s.money = price;
    checkCredit(sim); // the player can pay
    expect(sim.s.levels[CERT]).toBe(0);
    sim.s.money = price - 1000;
    sim.s.pouchMc = 1000;
    checkCredit(sim); // the pouch makes up the rest
    expect(sim.s.levels[CERT]).toBe(0);
    sim.s.pouchMc = 0;
    sim.s.hopperN = 10;
    sim.s.hopperMc = 1000;
    checkCredit(sim); // so does the Glazier's hopper
    expect(sim.s.levels[CERT]).toBe(0);
    sim.s.hopperN = 0;
    sim.s.hopperMc = 0;
    sim.s.money = 0;
    sim.s.pouchMc = 0;
    sim.s.pouchN = 0;
    sim.ev.length = 0;
    checkCredit(sim);
    expect(sim.s.levels[CERT]).toBe(1);
    expect(sim.s.zoneCert[2]).toBe(1);
    expect(sim.s.debt).toBe(price);
    expect(eventsOf(sim, 'cert')).toEqual([{ t: 'cert', zone: 2, credit: true, mc: price }]);
    checkCredit(sim); // zone 2 has work: no second certificate
    expect(sim.s.levels[CERT]).toBe(1);
    // half of each payment goes to the debt until it is settled
    pay(sim, 1000);
    expect(sim.s.money).toBe(500);
    expect(sim.s.debt).toBe(price - 500);
    pay(sim, 2 * price);
    expect(sim.s.debt).toBe(0);
    expect(sim.s.money).toBe(500 + 2 * price - (price - 500));
    pay(sim, 1000);
    expect(sim.s.money).toBe(500 + 2 * price - (price - 500) + 1000);
    expect(sim.s.earned).toBeGreaterThanOrEqual(2 * price + 2000);
    assertHealthy(sim);
  });
});

describe('placing inlets and colonies', () => {
  it('follows the placement rules, and picking up gives the permit back', () => {
    const sim = newSim();
    const probe = aroundPass(6, 0.3);
    expect(spotRefusal(sim, 'inlet', probe.u, probe.v)).toBe('noPermit');
    expect(spotRefusal(sim, 'colony', probe.u, probe.v)).toBe('noPermit');
    own(sim, { 'carry.apron': 4, 'legs.permits': 2, 'paper.cert': 1, 'crew.ants': 1 });
    expect(freeToPlace(sim, 'inlet')).toBe(2);
    expect(freeToPlace(sim, 'colony')).toBe(1);
    // never on the pad, never at the frosting edge
    const onPad = aroundPass(PLACE_TUNING.padClear - 0.3, 0.3);
    expect(spotRefusal(sim, 'inlet', onPad.u, onPad.v)).toBe('pad');
    expect(spotRefusal(sim, 'inlet', 1, V_MAX - 1 / R_TUBE)).toBe('edge');
    expect(spotRefusal(sim, 'inlet', 1, V_MAX - 2 / R_TUBE)).toBe(null);
    expect(spotRefusal(sim, 'inlet', Number.NaN, 0)).toBe('spot');
    // inlets keep 4 m from each other and from the chute
    const chute = sim.s.inlets[0];
    for (let d = 3.85; d < 12; d += 0.25) {
      const p = aroundPass(d, Math.atan2(chute.v * R_TUBE, wrapPi(chute.u) * R_MAJOR));
      const near = surfDist(p.u, p.v, chute.u, chute.v) < PLACE_TUNING.inletSpacing;
      if (near) expect(spotRefusal(sim, 'inlet', p.u, p.v)).toBe(surfDist(p.u, p.v, 0, 0) < PLACE_TUNING.padClear ? 'pad' : 'crowded');
    }
    const a = goodSpot(sim, 'inlet');
    expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: a.u, v: a.v })).toBe(true);
    const tooClose = { u: a.u + 3.9 / ringAt(a.v), v: a.v };
    expect(spotRefusal(sim, 'inlet', tooClose.u, tooClose.v)).toBe('crowded');
    const b = goodSpot(sim, 'inlet');
    expect(surfDist(a.u, a.v, b.u, b.v)).toBeGreaterThanOrEqual(PLACE_TUNING.inletSpacing);
    expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: b.u, v: b.v })).toBe(true);
    expect(freeToPlace(sim, 'inlet')).toBe(0);
    expect(spotRefusal(sim, 'inlet', probe.u + 0.2, probe.v)).toBe('noPermit');
    // picking up is free; the chute cannot be picked up
    const money = sim.s.money;
    expect(applyCommand(sim, { t: 'pickup', kind: 'inlet', index: 1 })).toBe(true);
    expect(freeToPlace(sim, 'inlet')).toBe(1);
    expect(sim.s.money).toBe(money);
    expect(applyCommand(sim, { t: 'pickup', kind: 'inlet', index: 0 })).toBe(false);
    expect(sim.s.inlets[0].kind).toBe(0);
    // colonies keep 3 m apart; one colony per level plus the first
    const c = goodSpot(sim, 'colony');
    expect(applyCommand(sim, { t: 'place', kind: 'colony', u: c.u, v: c.v })).toBe(true);
    expect(freeToPlace(sim, 'colony')).toBe(0);
    own(sim, { 'crew.colonies': 1 });
    expect(freeToPlace(sim, 'colony')).toBe(1);
    expect(spotRefusal(sim, 'colony', c.u + 2.5 / ringAt(c.v), c.v)).toBe('crowded');
    expect(applyCommand(sim, { t: 'pickup', kind: 'colony', index: 0 })).toBe(true);
    expect(freeToPlace(sim, 'colony')).toBe(2);
    expect(applyCommand(sim, { t: 'pickup', kind: 'colony', index: 5 })).toBe(false);
    assertHealthy(sim);
  });

  it('ends a pour cleanly when its inlet is picked up', () => {
    const sim = newSim();
    own(sim, { 'carry.apron': 4, 'legs.permits': 1 });
    const a = goodSpot(sim, 'inlet');
    applyCommand(sim, { t: 'place', kind: 'inlet', u: a.u, v: a.v });
    sim.s.pourInlet = 1; // pouring into it
    sim.s.pourRunN = 3;
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'pickup', kind: 'inlet', index: 1 })).toBe(true);
    expect(sim.s.pourInlet).toBe(-1);
    expect(eventsOf(sim, 'pourEnd')).toHaveLength(1);
  });
});

describe('ants', () => {
  /** A fresh game with ants, one colony placed in zone 1, and the time of the colony's nearest tile. */
  function antGame(): { sim: Sim; u: number; v: number } {
    const sim = newSim();
    own(sim, { 'paper.cert': 0, 'crew.ants': 1 });
    const spot = goodSpot(sim, 'colony', 6);
    expect(applyCommand(sim, { t: 'place', kind: 'colony', u: spot.u, v: spot.v })).toBe(true);
    return { sim, ...spot };
  }

  it('carry from the nearest unfinished tiles in range at their rate, and are paid at once', () => {
    const { sim, u, v } = antGame();
    expect(sim.d.antRate).toBe(5);
    const money0 = sim.s.money;
    sim.ev.length = 0;
    run(sim, 50 * 60); // fifty seconds, the player standing still
    const sweptByAnts = eventsOf(sim, 'tileDone').filter((e) => e.src === SRC_ANTS).reduce((n, e) => n + e.n, 0);
    expect(sim.s.removedBy[SRC_ANTS]).toBe(250 + sweptByAnts);
    expect(sim.s.removedBy[SRC_TWEEZERS]).toBe(0);
    expect(sim.s.money - money0).toBe(sim.s.valueBy[SRC_ANTS]);
    expect(sim.s.valueBy[SRC_ANTS]).toBe(sim.valTool[1] * sim.s.removedBy[SRC_ANTS]);
    // every sprinkle they took came from a tile within range, and the nearest workable tile was the first one worked
    const worked: number[] = [];
    for (let t = 0; t < TILES; t++) if (sim.s.tileRem[t] < sim.world.tileStart[t] && t !== tileOfCell(sim.world.lastCell)) worked.push(t);
    expect(worked.length).toBeGreaterThan(0);
    for (const t of worked) expect(surfDist(u, v, tileCenterU(t), tileCenterV(t))).toBeLessThanOrEqual(sim.d.antRange);
    const dist = (t: number): number => surfDist(u, v, tileCenterU(t), tileCenterV(t));
    let nearest = -1;
    for (let t = 0; t < TILES; t++) {
      if (sim.world.tileZone[t] !== 1 || sim.world.tileStart[t] === 0) continue;
      if (nearest < 0 || dist(t) < dist(nearest)) nearest = t;
    }
    expect(worked).toContain(nearest);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('stop at uncertified zones, never take the last sprinkle, and bank nothing while idle', () => {
    const sim = newSim();
    own(sim, { 'crew.ants': 1 });
    const w = sim.world;
    const lastTile = tileOfCell(w.lastCell);
    const spot = goodSpot(sim, 'colony', 4);
    expect(applyCommand(sim, { t: 'place', kind: 'colony', u: spot.u, v: spot.v })).toBe(true);
    // a very fast, long-reaching colony, so that it runs out of work within a minute
    sim.d.antRate = 3000;
    sim.d.antRange = 40;
    run(sim, 60 * 60);
    expect(colonyIdle(sim, 0)).toBe(true);
    expect(sim.s.colonies[0].acc).toBe(0);
    let zone2Touched = 0;
    let zone2InRange = 0;
    for (let t = 0; t < TILES; t++) {
      if (w.tileZone[t] !== 2 || w.tileStart[t] === 0) continue;
      if (surfDist(spot.u, spot.v, tileCenterU(t), tileCenterV(t)) <= 40) zone2InRange++;
      if (sim.s.tileRem[t] !== w.tileStart[t]) zone2Touched++;
    }
    expect(zone2InRange).toBeGreaterThan(0);
    expect(zone2Touched).toBe(0);
    expect(sim.s.lastAlive).toBe(1);
    expect(sim.s.rem[w.lastCell] & (1 << w.lastSlot)).not.toBe(0);
    expect(sim.s.tileDone[lastTile]).toBe(1);
    const taken = sim.s.removedBy[SRC_ANTS];
    run(sim, 30 * 60);
    expect(sim.s.removedBy[SRC_ANTS]).toBe(taken);
    // once zone 2 is certified they start again at their rate, with no banked burst
    sim.s.levels[CERT] = 1;
    sim.s.zoneCert[2] = 1;
    sim.d.antRate = 3000;
    sim.d.antRange = 40;
    sim.ev.length = 0;
    run(sim, 6);
    const swept = eventsOf(sim, 'tileDone').reduce((n, e) => n + e.n, 0);
    expect(sim.s.removedBy[SRC_ANTS] - taken - swept).toBe(300);
    assertConservation(sim);
    assertHealthy(sim);
  });
});

describe('a long session keeps the counter honest', () => {
  it('through 45 minutes of the reference player with every M2 system in use', () => {
    const sim = newSim();
    const bot = new Bot(sim, MODELS.steady, HOUSE_SEED);
    const seen = new Set<string>();
    let prev = sim.s.remaining;
    for (let i = 0; i < 45 * 3600; i++) {
      step(sim, bot.tick());
      for (const e of sim.ev) seen.add(e.t === 'place' ? `place:${e.kind}` : e.t);
      bot.observe(sim.ev);
      sim.ev.length = 0;
      sim.fx.n = 0;
      clearDirty(sim);
      if (sim.s.remaining > prev) throw new Error(`the counter rose at tick ${sim.s.tick}`);
      prev = sim.s.remaining;
      if (sim.s.tick % 600 === 0) {
        assertConservation(sim);
        assertHealthy(sim);
        if (sim.s.debt < 0) throw new Error('negative debt');
      }
    }
    for (const t of ['buy', 'cert', 'tileDone', 'zoneDone', 'place:inlet', 'place:colony', 'pourEnd']) expect(seen.has(t), t).toBe(true);
    for (const src of [SRC_TWEEZERS, SRC_BRUSH, SRC_SCRAPER, SRC_ANTS]) expect(sim.s.removedBy[src], `source ${src}`).toBeGreaterThan(0);
  });

  it('stands still without input: nothing is bought, placed or certified by itself', () => {
    const sim = newSim();
    run(sim, 10 * 3600, neutralInput(sim.s.p.yaw));
    expect(sim.s.remaining).toBe(31_415_926);
    expect(sim.s.levels.every((x) => x === 0)).toBe(true);
    expect(sim.s.money).toBe(0);
    assertHealthy(sim);
  });
});

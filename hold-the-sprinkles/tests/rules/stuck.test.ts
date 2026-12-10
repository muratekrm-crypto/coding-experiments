// No order of purchases leaves the player stuck (docs/SPEC.md, "Pacing and
// balance bands"): hand work in a certified zone always pays, and when no
// certified zone has work left the next certificate is there, on credit if
// need be. Games that buy in random orders are played to the last sprinkle:
// some buy every certificate they can as soon as they can, some never buy one
// and wait for the credit, and the rest anything in between.

import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex } from '../../src/content/catalog.ts';
import { TOOL_TWEEZERS } from '../../src/content/tools.ts';
import { ZONES } from '../../src/content/zones.ts';
import { TILES, tileCenterU, tileCenterV } from '../../src/sim/geom.ts';
import { SRC_TWEEZERS, applyCommand, atCatalog, itemState, neutralInput, step, sweepTile, topCertified, type Sim } from '../../src/sim/index.ts';
import { aimAtNearest, assertConservation, assertHealthy, newSim } from './helpers.ts';

const CERT = catalogIndex(CERT_ITEM);

function rng(seed: number): () => number {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

/** Put the player at (u, v), standing still. */
function standAt(sim: Sim, u: number, v: number): void {
  const p = sim.s.p;
  p.u = u;
  p.v = v;
  p.ve = 0;
  p.vs = 0;
}

/** At the chute, pour until the pouch is empty. */
function pourAll(sim: Sim): void {
  const chute = sim.s.inlets[0];
  standAt(sim, chute.u, chute.v);
  for (let k = 0; k < 20 * 60 && sim.s.pouchN > 0; k++) step(sim, neutralInput(sim.s.p.yaw));
  expect(sim.s.pouchN).toBe(0);
}

/**
 * Pluck sprinkles by hand on tile t until one is taken, pour the pouch at the
 * chute, and return what the plucks were worth (mc). Hooked up to an inlet in
 * range, a pluck goes straight down the tube and is paid at once.
 */
function handWork(sim: Sim, t: number): number {
  standAt(sim, tileCenterU(t), tileCenterV(t));
  applyCommand(sim, { t: 'tool', tool: TOOL_TWEEZERS });
  const value0 = sim.s.valueBy[SRC_TWEEZERS];
  const earned = sim.s.earned;
  for (let k = 0; k < 120 && sim.s.valueBy[SRC_TWEEZERS] === value0; k++) {
    const inp = aimAtNearest(sim, k * 0.1);
    expect(inp).not.toBeNull();
    step(sim, inp!);
  }
  const value = sim.s.valueBy[SRC_TWEEZERS] - value0;
  pourAll(sim);
  // poured or sent down the tube, it is paid (half of it to the debt while there is one), with whatever the crew earned meanwhile
  expect(sim.s.pouchMc).toBe(0);
  expect(sim.s.earned - earned).toBeGreaterThanOrEqual(value);
  return value;
}

/** The open tiles (something left on them) of the certified zones, zone by zone. */
function openTiles(sim: Sim): Map<number, number[]> {
  const out = new Map<number, number[]>();
  const w = sim.world;
  for (let t = 0; t < TILES; t++) {
    const z = w.tileZone[t];
    if (z < 1 || sim.s.zoneCert[z] !== 1 || sim.s.tileRem[t] === 0) continue;
    let list = out.get(z);
    if (!list) out.set(z, (list = []));
    list.push(t);
  }
  return out;
}

/** Play one game to the last sprinkle, buying in a random order; returns how many certificates came on credit. */
function playToTheEnd(seed: number, certTaste: number): number {
  const sim = newSim();
  const pass = { u: sim.s.p.u, v: sim.s.p.v }; // where the shift starts, at the Pass
  const rand = rng(seed);
  let credits = 0;
  for (let round = 0; round < 2000; round++) {
    const open = openTiles(sim);
    if (open.size === 0) {
      // no certified zone has work left
      if (topCertified(sim) >= ZONES.length) break;
      const certs = sim.s.levels[CERT];
      pourAll(sim);
      standAt(sim, pass.u, pass.v);
      step(sim, neutralInput(sim.s.p.yaw)); // the credit, if nothing the player has can pay
      if (sim.s.levels[CERT] === certs) {
        // none came: the player can pay for it, here at the Pass
        expect(atCatalog(sim)).toBe(true);
        expect(itemState(sim, CERT), `round ${round}`).toBe('affordable');
        expect(applyCommand(sim, { t: 'buy', item: CERT_ITEM })).toBe(true);
      } else credits++;
      expect(sim.s.levels[CERT]).toBe(certs + 1);
      continue;
    }
    // hand work in a certified zone pays: one sprinkle, plucked and poured
    const zones = [...open.keys()];
    const z = zones[Math.floor(rand() * zones.length)];
    const tiles = open.get(z)!;
    expect(handWork(sim, tiles[Math.floor(rand() * tiles.length)]), `zone ${z}`).toBeGreaterThan(0);
    // a stretch of work in that zone
    const n = 1 + Math.floor(rand() * 1500);
    for (let k = 0; k < n && k < tiles.length; k++) sweepTile(sim, tiles[Math.floor(rand() * tiles.length)], SRC_TWEEZERS);
    standAt(sim, pass.u, pass.v);
    step(sim, neutralInput(sim.s.p.yaw));
    // then, at the Pass, anything it can afford, in a random order
    expect(atCatalog(sim)).toBe(true);
    const buys = Math.floor(rand() * 8);
    for (let b = 0; b < buys; b++) {
      const can: number[] = [];
      for (let i = 0; i < CATALOG.length; i++) {
        if (itemState(sim, i) !== 'affordable') continue;
        if (i === CERT && rand() >= certTaste) continue;
        can.push(i);
      }
      if (can.length === 0) break;
      const i = can[Math.floor(rand() * can.length)];
      expect(applyCommand(sim, { t: 'buy', item: CATALOG[i].id })).toBe(true);
    }
  }
  // the whole donut done, save the last sprinkle, which waits for its own moment
  for (let z = 1; z <= ZONES.length; z++) {
    expect(sim.s.zoneCert[z]).toBe(1);
    expect(sim.s.zoneRem[z]).toBe(0);
  }
  expect(sim.s.remaining).toBe(1);
  assertConservation(sim);
  assertHealthy(sim);
  return credits;
}

describe('no order of purchases leaves the player stuck', () => {
  it('games buying in random orders, some never buying a certificate themselves, play to the last sprinkle: hand work in a certified zone always pays, and with every certified zone done the next certificate is there, on credit if need be', () => {
    let credits = 0;
    let games = 0;
    for (let seed = 1; seed <= 12; seed++) {
      // a third never buy a certificate before they must, a third buy one whenever they can
      const taste = seed % 3 === 0 ? 0 : seed % 3 === 1 ? 1 : 0.3;
      credits += playToTheEnd(seed * 7919, taste);
      games++;
    }
    expect(games).toBe(12);
    // some of the certificates came on credit
    expect(credits).toBeGreaterThan(0);
  });
});

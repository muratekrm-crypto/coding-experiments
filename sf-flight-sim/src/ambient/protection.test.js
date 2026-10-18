// Player protection on the SFO runways (QA: AI traffic collided with / overlapped the player, then
// faded out near the player without any conflict). Uses the airport agent's real RUNWAYS (via
// getAmbientRunways), its pavement sampler, and the production seed; drives the controller exactly
// like index.js (tools/runwaySim.mjs).
import { describe, it, expect } from 'vitest';
import { AIRPORT_DATA } from '../world/airports/airfield.js';
import { RUNWAYS } from '../world/airports/runways.js';
import { createAirportSurface } from '../world/airports/surfaces.js';
import { getAmbientRunways } from './airfield.js';
import { createAirTraffic } from './airTraffic.js';
import { FLAG, STRIDE, F, PERF } from './flightpaths.js';
import { SEED } from './index.js';
import { mulberry32 } from './rng.js';
import { simulateTakeoff, simulateRespawn, simulateAiPairs, runScenario, scenarioPath, SCENARIOS, MANEUVERS } from './tools/runwaySim.mjs';

const R = getAmbientRunways(null);
const mk = () => createAirTraffic({ runways: R, seed: SEED });
/** Lets the worker's event loop breathe between scenarios (long synchronous blocks on a loaded
 * machine make Vitest's worker RPC time out: "Timeout calling onTaskUpdate"). */
const breathe = () => new Promise((r) => setTimeout(r, 0));

/** Is (x, z) inside runway `rw`'s strip (+ `margin` m beyond its half width and ends)? */
function inStrip(rw, x, z, margin) {
  const rx = x - rw.x;
  const rz = z - rw.z;
  const along = rx * rw.dx + rz * rw.dz;
  const lat = -rx * rw.dz + rz * rw.dx;
  return along > -margin && along < rw.length + margin && Math.abs(lat) < rw.width / 2 + margin;
}

describe('runway use', () => {
  it('airliners and regionals turn off before 01R; heavies roll through 01R/01L to the next connector', () => {
    const tr = mk();
    for (const rwKey of ['SFO-28R', 'SFO-28L']) {
      const parallel = rwKey === 'SFO-28R' ? 'SFO-28L' : 'SFO-28R';
      for (const type of ['airliner', 'heavy', 'regional']) {
        for (const side of [1, -1]) {
          const tpl = tr.arrivalTpl(rwKey, type, side);
          let ground = 0;
          const crossed = new Set();
          for (let i = 0; i < tpl.count; i++) {
            const o = i * STRIDE;
            if (!(tpl.data[o + F.FLAGS] & FLAG.GROUND)) continue;
            ground++;
            const x = tpl.data[o + F.X];
            const z = tpl.data[o + F.Z];
            // never onto the parallel runway (+ a heavy's half span)
            expect(inStrip(R[parallel], x, z, 34), `${rwKey} ${type} ${side} sample ${i} on ${parallel}`).toBe(false);
            for (const other of ['SFO-01R', 'SFO-01L']) if (inStrip(R[other], x, z, 34)) crossed.add(other);
          }
          expect(ground).toBeGreaterThan(40);
          if (type === 'heavy') {
            expect([...crossed].sort(), `${rwKey} heavy`).toEqual(['SFO-01L', 'SFO-01R']);
            expect(tpl.crossings.map((c) => c.other).sort()).toEqual(['SFO-01L', 'SFO-01R']);
          } else {
            expect([...crossed], `${rwKey} ${type} ${side} crosses`).toEqual([]);
            expect(tpl.crossings).toEqual([]);
          }
        }
      }
    }
  });

  it('every landing brakes like a normal one (≤ 3 m/s², ~0.3 g) and touches down 300–420 m past the threshold', () => {
    const tr = mk();
    for (const rwKey of ['SFO-28R', 'SFO-28L', 'OAK-30']) {
      const rw = R[rwKey];
      for (const type of rwKey.startsWith('OAK') ? ['airliner', 'regional'] : ['airliner', 'heavy', 'regional']) {
        const tpl = tr.arrivalTpl(rwKey, type, 1);
        expect(tpl.marks.maxDecel, `${rwKey} ${type}`).toBeLessThanOrEqual(PERF[type].maxBrake + 0.05);
        let td = null;
        let peak = 0;
        for (let i = 1; i < tpl.count; i++) {
          const o = i * STRIDE;
          if (!(tpl.data[o + F.FLAGS] & FLAG.GROUND)) continue;
          td ??= (tpl.data[o + F.X] - rw.x) * rw.dx + (tpl.data[o + F.Z] - rw.z) * rw.dz - rw.displaced;
          peak = Math.max(peak, (tpl.data[o - STRIDE + F.SPEED] - tpl.data[o + F.SPEED]) / 0.5);
        }
        expect(peak, `${rwKey} ${type} sampled deceleration`).toBeLessThanOrEqual(3.05);
        expect(td, `${rwKey} ${type} touchdown`).toBeGreaterThan(300);
        expect(td, `${rwKey} ${type} touchdown`).toBeLessThan(420);
      }
    }
  });

  it('every AI ground movement at SFO stays on the real pavement (airport pavement sampler)', () => {
    const surf = createAirportSurface(AIRPORT_DATA.SFO, RUNWAYS.filter((r) => r.airport === 'SFO'));
    const tr = mk();
    const tpls = [];
    for (const rw of ['SFO-28R', 'SFO-28L']) for (const type of ['airliner', 'heavy', 'regional']) for (const side of [1, -1]) tpls.push([`arr ${rw} ${type} ${side}`, tr.arrivalTpl(rw, type, side)]);
    for (const rw of ['SFO-01R', 'SFO-01L']) for (const type of ['airliner', 'regional']) for (const turn of [55, -60]) tpls.push([`dep ${rw} ${type} ${turn}`, tr.departureTpl(rw, type, turn)]);
    for (const rw of ['SFO-28R', 'SFO-28L']) for (const type of ['airliner', 'heavy']) tpls.push([`dep ${rw} ${type}`, tr.departureTpl(rw, type, -50)]);
    for (const [name, tpl] of tpls) {
      let n = 0;
      let on = 0;
      for (let i = 0; i < tpl.count; i++) {
        const o = i * STRIDE;
        if (!(tpl.data[o + F.FLAGS] & FLAG.GROUND)) continue;
        n++;
        if (surf.sample(tpl.data[o + F.X], tpl.data[o + F.Z])) on++;
      }
      expect(on / n, `${name}: ${n - on} of ${n} ground samples off the pavement`).toBeGreaterThan(0.98);
    }
  });
});

describe('runway protection', () => {
  it('a player taking off from 28R, 28L, 01R or 01L never touches AI traffic', async () => {
    const rnd = mulberry32(4242);
    for (const key of ['SFO-28R', 'SFO-28L', 'SFO-01R', 'SFO-01L']) {
      for (let i = 0; i < 24; i++) {
        const T0 = 3600 + rnd() * 14400;
        const wait = rnd() * 60; // sits on the runway first (crossing departures must hold even then)
        const r = simulateTakeoff(mk(), key, T0, wait, { type: i % 3 === 2 ? 'c172' : 'b737' });
        expect(r.hits, `${key} T0=${T0.toFixed(0)} wait=${wait.toFixed(0)}: ${JSON.stringify(r.hits[0])}`).toEqual([]);
        await breathe();
      }
    }
  }, 240000);

  it('no AI fades out near the player unless its own path would really conflict (take-offs 01L/01R, landings 28L/28R)', async () => {
    // QA: AIs in no conflict faded out in plain view (a 28L arrival flaring 1.2 km away while the
    // player rolled on 01R, departures lined up on 01R/01L while the player landed on 28L…). A
    // visible AI (alpha > 0.9) within 1.5 km may only be retired when its UNMODIFIED path would come
    // within 2× the guard radius of the player's real future path within 20 s.
    const rnd = mulberry32(2026);
    const names = ['737 take-off 01R', '737 take-off 01L', 'C172 take-off 01L', 'C172 take-off 01R', '737 landing 28L', 'C172 landing 28R'];
    let flights = 0;
    for (const sc of SCENARIOS.filter((s) => names.includes(s.name))) {
      for (let i = 0; i < 10; i++) {
        const T0 = 3600 + rnd() * 14400;
        const wait = rnd() * 60;
        const r = runScenario(mk(), scenarioPath(R, sc, wait), T0);
        const bad = r.vanishings.filter((v) => !v.justified);
        expect(bad, `${sc.name} T0=${T0.toFixed(0)} wait=${wait.toFixed(0)}: ${JSON.stringify(bad[0])}`).toEqual([]);
        expect(r.hits, `${sc.name} T0=${T0.toFixed(0)}: contact ${JSON.stringify(r.hits[0])}`).toEqual([]);
        flights++;
        await breathe();
      }
    }
    expect(flights).toBe(60);
  }, 240000);

  it('the controller estimates the player turn rate and acceleration from its 0.25 s ticks', () => {
    const tr = mk();
    tr.update(4000);
    const pl = { x: 0, y: 400, z: 0, vx: 0, vy: 0, vz: 0, agl: 400, heading: 0, radius: 7 };
    // a right-hand orbit: 50 m/s on a 500 m radius = +0.1 rad/s (heading increasing), 0.25 s ticks
    for (let k = 0; k < 40; k++) {
      const a = 0.1 * k * 0.25;
      Object.assign(pl, { x: 500 * Math.sin(a), z: -500 * Math.cos(a), vx: 50 * Math.cos(a), vz: 50 * Math.sin(a) });
      tr.setPlayer(pl);
      tr.update(4000 + (k + 1) * 0.25);
    }
    expect(tr.motion.turn).toBeCloseTo(0.1, 3);
    expect(Math.abs(tr.motion.acc)).toBeLessThan(1e-6);
    // straight north, accelerating at 2 m/s² (take-off roll)
    for (let k = 0; k < 40; k++) {
      Object.assign(pl, { x: 0, z: -k, vx: 0, vz: -(10 + 2 * k * 0.25) });
      tr.setPlayer(pl);
      tr.update(4010 + (k + 1) * 0.25);
    }
    expect(Math.abs(tr.motion.turn)).toBeLessThan(1e-3);
    expect(tr.motion.acc).toBeCloseTo(2, 3);
    // a clock jump (seek) or a purge (respawn) restarts the estimate
    tr.purge();
    expect(tr.motion.acc).toBe(0);
    expect(tr.motion.turn).toBe(0);
  });

  it('no AI fades out near a manoeuvring player unless it would really conflict, and none touches it (orbits, S-turns, base turns, crossings at the 28 finals)', async () => {
    // QA: a C172 circling beside the 28L/28R finals (never crossing them) had arrivals 0.5–2.5 km
    // away faded out — 92 fades in 90 ten-minute orbits, real closest approaches 180–920 m: the
    // guard extrapolated a turning player along a straight line, which sweeps every direction.
    // The last manoeuvres fly THROUGH the arrival stream: there the guard must still prevent every
    // contact (each of its fades then a genuine conflict).
    const rnd = mulberry32(909);
    let flights = 0;
    let fades = 0;
    for (const sc of MANEUVERS) {
      for (let i = 0; i < 5; i++) {
        const T0 = 3600 + rnd() * 14400;
        const wait = rnd() * 60;
        const r = runScenario(mk(), scenarioPath(R, sc, wait), T0, { near: 2500 });
        const bad = r.vanishings.filter((v) => !v.justified);
        expect(bad, `${sc.name} T0=${T0.toFixed(0)} wait=${wait.toFixed(0)}: ${JSON.stringify(bad[0])}`).toEqual([]);
        expect(r.hits, `${sc.name} T0=${T0.toFixed(0)} wait=${wait.toFixed(0)}: contact ${JSON.stringify(r.hits[0])}`).toEqual([]);
        fades += r.vanishings.length;
        flights++;
        await breathe();
      }
    }
    expect(flights).toBe(MANEUVERS.length * 5);
    expect(fades).toBeLessThan(flights); // (before the fix: ~1 per orbit minute beside the finals)
  }, 240000);

  it('a respawn lined up on a runway clears it: nothing within 45 m of the spawn point', async () => {
    const rnd = mulberry32(77);
    for (const key of ['SFO-01R', 'SFO-28R', 'SFO-28L']) {
      for (let i = 0; i < 16; i++) {
        const T0 = 3600 + rnd() * 14400;
        const r = simulateRespawn(mk(), key, T0, { stay: 45 });
        expect(r.ok, `${key} T0=${T0.toFixed(0)}: ${r.worst} at ${r.minD.toFixed(0)} m`).toBe(true);
        await breathe();
      }
    }
  }, 240000);

  it('the respawn found by QA (SRA1749 lined up on 01R) is removed at once', () => {
    // QA probe: spawn 28R, 44 s later respawn at 01R with an AI lined up there 0.5 m away
    const tr = mk();
    let found = null;
    for (let T = 3600; T < 3600 + 14400 && !found; T += 2) {
      tr.setPlayer(null);
      tr.update(T);
      found = tr.slots.find((s) => s.active && s.runway === 'SFO-01R' && s.kind === 'dep' && s.local > s.tpl.marks.lineup + 1 && s.local < s.tpl.marks.roll - 1);
      if (found) {
        const cs = found.callsign;
        const r = simulateRespawn(tr, 'SFO-01R', T + 0.5, { stay: 30 });
        expect(r.ok, r.worst).toBe(true);
        // the lined-up movement was removed (the camera cuts to the spawn: no fade needed)
        expect(tr.slots.some((s) => s.active && s.callsign === cs)).toBe(false);
      }
    }
    expect(found).toBeTruthy();
  }, 60000);

  it('AI traffic keeps clear of other AI traffic on and near the ground (4 h)', async () => {
    const tr = mk();
    let worst = { minD: Infinity, worst: null };
    for (let h = 0; h < 4; h++) {
      const r = simulateAiPairs(tr, 3600 + h * 3600, 3600, { step: 0.5 }); // same controller, hour by hour
      if (r.minD < worst.minD) worst = r;
      await breathe();
    }
    expect(worst.minD, worst.worst).toBeGreaterThan(20);
  }, 240000);
});

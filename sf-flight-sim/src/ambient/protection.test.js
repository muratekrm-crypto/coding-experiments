// Player protection on the SFO runways (QA: AI traffic collided with / overlapped the player).
// Uses the airport agent's real RUNWAYS (via getAmbientRunways) and the production seed, and
// drives the controller exactly like index.js (tools/runwaySim.mjs).
import { describe, it, expect } from 'vitest';
import { getAmbientRunways } from './airfield.js';
import { createAirTraffic } from './airTraffic.js';
import { FLAG, STRIDE, F } from './flightpaths.js';
import { SEED } from './index.js';
import { mulberry32 } from './rng.js';
import { simulateTakeoff, simulateRespawn, simulateAiPairs } from './tools/runwaySim.mjs';

const R = getAmbientRunways(null);
const mk = () => createAirTraffic({ runways: R, seed: SEED });

describe('runway protection', () => {
  it('arrival rollouts and exits stay off every other runway (hold short of 01L/01R)', () => {
    const tr = mk();
    for (const rwKey of ['SFO-28R', 'SFO-28L']) {
      for (const type of ['airliner', 'heavy', 'regional']) {
        for (const side of [1, -1]) {
          const tpl = tr.arrivalTpl(rwKey, type, side);
          let ground = 0;
          for (let i = 0; i < tpl.count; i++) {
            const o = i * STRIDE;
            if (!(tpl.data[o + F.FLAGS] & FLAG.GROUND)) continue;
            ground++;
            for (const other of ['SFO-01R', 'SFO-01L', rwKey === 'SFO-28R' ? 'SFO-28L' : 'SFO-28R']) {
              const rw = R[other];
              const rx = tpl.data[o + F.X] - rw.x;
              const rz = tpl.data[o + F.Z] - rw.z;
              const along = rx * rw.dx + rz * rw.dz;
              const lat = -rx * rw.dz + rz * rw.dx;
              // the strip of the other runway (+ a heavy's half span) is never entered
              const inside = along > -60 && along < rw.length + 60 && Math.abs(lat) < rw.width / 2 + 34;
              expect(inside, `${rwKey} ${type} ${side} sample ${i} on ${other}`).toBe(false);
            }
          }
          expect(ground).toBeGreaterThan(40);
        }
      }
    }
  });

  it('a player taking off from 28R, 28L, 01R or 01L never touches AI traffic', () => {
    const rnd = mulberry32(4242);
    for (const key of ['SFO-28R', 'SFO-28L', 'SFO-01R', 'SFO-01L']) {
      for (let i = 0; i < 24; i++) {
        const T0 = 3600 + rnd() * 14400;
        const wait = rnd() * 60; // sits on the runway first (crossing departures must hold even then)
        const r = simulateTakeoff(mk(), key, T0, wait);
        expect(r.hits, `${key} T0=${T0.toFixed(0)} wait=${wait.toFixed(0)}: ${JSON.stringify(r.hits[0])}`).toEqual([]);
      }
    }
  }, 240000);

  it('a respawn lined up on a runway clears it: nothing within 45 m of the spawn point', () => {
    const rnd = mulberry32(77);
    for (const key of ['SFO-01R', 'SFO-28R', 'SFO-28L']) {
      for (let i = 0; i < 16; i++) {
        const T0 = 3600 + rnd() * 14400;
        const r = simulateRespawn(mk(), key, T0, { stay: 45 });
        expect(r.ok, `${key} T0=${T0.toFixed(0)}: ${r.worst} at ${r.minD.toFixed(0)} m`).toBe(true);
      }
    }
  }, 240000);

  it('the respawn found by QA (SRA1749 lined up on 01R) is cleared within the fade', () => {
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
        // the lined-up movement was retired (faded, never solid again)
        expect(tr.slots.some((s) => s.active && s.callsign === cs && !s.retiring)).toBe(false);
      }
    }
    expect(found).toBeTruthy();
  }, 60000);

  it('AI traffic keeps clear of other AI traffic on and near the ground (4 h)', () => {
    const r = simulateAiPairs(mk(), 3600, 14400, { step: 0.5 });
    expect(r.minD, r.worst).toBeGreaterThan(20);
  }, 240000);
});

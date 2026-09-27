import { describe, it, expect } from 'vitest';
import { MISSIONS, validateRings, ring, courseSpeed, refReady } from './defs.js';
import { dirFromHeading } from '../../core/geo.js';
import { aircraftInfo } from '../catalog.js';
import { FALLBACK_RUNWAYS } from './fallback-runways.js';

const flatWorld = {
  groundAt: (x, z, out = {}) => Object.assign(out, { height: 0, type: 'water' }),
  collide: () => null,
};

await refReady;

describe('mission courses', () => {
  for (const id of ['c172', 'b737', 'fa18']) {
    const info = aircraftInfo(id);
    it(`every mission builds a sane course for ${id}`, () => {
      for (const m of MISSIONS) {
        const built = m.build({ ctx: {}, info, runways: FALLBACK_RUNWAYS, world: flatWorld });
        expect(built.start, m.id).toBeTruthy();
        expect(Number.isFinite(built.start.x) && Number.isFinite(built.start.z) && built.start.alt > 0, m.id).toBe(true);
        if (m.kind === 'landing') {
          expect(built.runway?.id).toBe('28L');
          continue;
        }
        expect(built.rings.length, m.id).toBeGreaterThanOrEqual(6);
        expect(built.parS, m.id).toBeGreaterThan(20);
        for (const r of built.rings) {
          expect(Math.hypot(r.nx, r.ny, r.nz)).toBeCloseTo(1, 6);
          expect(r.y - r.radius, `${m.id} ring clears the water`).toBeGreaterThan(3);
        }
        // the first ring is ahead of the start (within ±60° of the start heading)
        const d = dirFromHeading(built.start.heading);
        const r0 = built.rings[0];
        const vx = r0.x - built.start.x;
        const vz = r0.z - built.start.z;
        const cos = (vx * d.x + vz * d.z) / Math.hypot(vx, vz);
        expect(cos, `${m.id} first ring ahead`).toBeGreaterThan(0.5);
      }
    });
  }

  it('the Golden Gate pass sits under the deck at ~35 m', () => {
    const gg = MISSIONS.find((m) => m.id === 'gg-under').build({ ctx: {}, info: aircraftInfo('c172'), world: flatWorld });
    const under = gg.rings.find((r) => r.under);
    expect(under.y).toBeCloseTo(35, 0);
    expect(under.y + under.radius).toBeLessThan(67 - 5); // deck clearance ≈ 67 m
    // deck centreline at mid-span ≈ (-8791, -22042) (integrator survey; towers from ref data)
    expect(Math.hypot(under.x + 8791, under.z + 22042)).toBeLessThan(40);
  });

  it('the Bay Bridge passes sit mid-span under both west main spans', () => {
    const bb = MISSIONS.find((m) => m.id === 'bay-bridge').build({ ctx: {}, info: aircraftInfo('c172'), world: flatWorld });
    const unders = bb.rings.filter((r) => r.under);
    expect(unders.length).toBe(2);
    for (const r of unders) expect(r.y + r.radius).toBeLessThan(67 - 5);
    // W2–W3 mid ≈ 37.79317,-122.38324 ; W5–W6 mid ≈ 37.80320,-122.37249 (Overture / Caltrans)
    const L = (lat, lon) => ({ x: (lon + 122.379) * 88282.17, z: -(lat - 37.6213) * 110989.33 });
    const a = L(37.79317, -122.38324);
    const b = L(37.8032, -122.37249);
    expect(Math.hypot(unders[0].x - a.x, unders[0].z - a.z)).toBeLessThan(150);
    expect(Math.hypot(unders[1].x - b.x, unders[1].z - b.z)).toBeLessThan(150);
  });

  it('course speed scales with the aircraft', () => {
    expect(courseSpeed(aircraftInfo('c172'))).toBeLessThan(courseSpeed(aircraftInfo('b737')));
  });
});

describe('ring validation', () => {
  it('lowers an under-bridge ring out of the deck and raises others out of buildings', () => {
    const deck = { collide: (x, y, z, r) => (y + r > 60 && y - r < 70 ? { name: 'deck' } : null), groundAt: flatWorld.groundAt };
    const r1 = { ...ring(0, 45, 0, 1, 0, 20), under: true };
    validateRings(deck, [r1]);
    expect(r1.y + r1.radius).toBeLessThanOrEqual(60);
    expect(r1.y - r1.radius).toBeGreaterThan(3);
    const tower = { collide: (x, y, z, r) => (y - r < 200 && Math.hypot(x, z) < 30 + r ? { name: 'tower' } : null), groundAt: flatWorld.groundAt };
    const r2 = ring(10, 150, 0, 1, 0, 30);
    validateRings(tower, [r2]);
    expect(r2.y - 2.5).toBeGreaterThanOrEqual(200 - 30);
  });
});

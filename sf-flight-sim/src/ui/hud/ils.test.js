import { describe, it, expect } from 'vitest';
import { approachGuidance, selectApproach, runwayPosition, runwayGeometry } from './ils.js';

// Synthetic runway landing WEST (heading 270): threshold at the origin, far end 3000 m west.
const RWY = {
  airport: 'TST',
  id: '27',
  threshold: { x: 0, z: 0 },
  end: { x: -3000, z: 0 },
  headingTrue: 270,
  lengthM: 3000,
  widthM: 45,
  elevation: 4,
  displacedM: 0,
  ils: { freqMHz: 109.9, ident: 'ITST', glideslopeDeg: 3, tchM: 15 },
};
const g = runwayGeometry(RWY);
const DEG = Math.PI / 180;

/** Point on the approach: `dist` m before the aiming point, `h` m above/below the glidepath, `lat` m right. */
function onApproach(dist, dh = 0, lat = 0) {
  // landing direction is -X; approach side is +X; right of track (facing west) is north = -Z
  const x = g.gsX + dist;
  const y = RWY.elevation + Math.tan(3 * DEG) * dist + dh;
  const z = -lat;
  return [x, y, z];
}

describe('approach guidance', () => {
  it('derives geometry from the runway ends', () => {
    expect(g.dx).toBeCloseTo(-1, 9);
    expect(g.heading).toBeCloseTo(270, 6);
    expect(g.aimDist).toBeCloseTo(15 / Math.tan(3 * DEG), 6);
  });
  it('reads centred on the ILS when on the glidepath', () => {
    const r = approachGuidance(RWY, ...onApproach(7000));
    expect(r.locValid).toBe(true);
    expect(r.gsValid).toBe(true);
    expect(Math.abs(r.locDots)).toBeLessThan(1e-6);
    expect(Math.abs(r.gsDots)).toBeLessThan(0.02);
    expect(r.ident).toBe('ITST');
    expect(r.distM / 1852).toBeCloseTo((7000 - g.aimDist) / 1852, 1);
    expect(r.papi).toEqual([true, true, false, false]); // two white, two red
  });
  it('signs: right of course and above the path are positive', () => {
    const right = approachGuidance(RWY, ...onApproach(7000, 0, 150));
    expect(right.locDots).toBeGreaterThan(0.5);
    expect(right.lateralM).toBeCloseTo(150, 6);
    const left = approachGuidance(RWY, ...onApproach(7000, 0, -150));
    expect(left.locDots).toBeLessThan(-0.5);
    const high = approachGuidance(RWY, ...onApproach(5000, 60));
    expect(high.gsDots).toBeGreaterThan(1);
    expect(high.papi).toEqual([true, true, true, true]);
    const low = approachGuidance(RWY, ...onApproach(5000, -60));
    expect(low.gsDots).toBeLessThan(-1);
    expect(low.papi).toEqual([false, false, false, false]);
  });
  it('full-scale localizer is the course half-width (~106 m at the threshold)', () => {
    const r = approachGuidance(RWY, g.landX, 20, -106.5);
    expect(r.locDots).toBeCloseTo(2, 1);
  });
  it('is invalid behind the localizer or far off course', () => {
    expect(approachGuidance(RWY, -5000, 300, 0).locValid).toBe(false);
    expect(approachGuidance(RWY, 5000, 300, -6000).locValid).toBe(false);
  });
  it('selects the aligned runway and ignores reciprocal headings', () => {
    const opp = { ...RWY, id: '09', threshold: { x: -3000, z: 0 }, end: { x: 0, z: 0 }, headingTrue: 90, ils: null };
    const [x, y, z] = onApproach(9000);
    const r = selectApproach([opp, RWY], x, y, z, 270);
    expect(r?.runway).toBe(RWY);
    expect(selectApproach([opp, RWY], x, y, z, 90)).toBe(null); // flying away from both approaches
  });
  it('prefers the runway you are lined up with (parallel runways)', () => {
    const parallel = { ...RWY, id: '27R', threshold: { x: 0, z: 230 }, end: { x: -3000, z: 230 } };
    const [x, y, z] = onApproach(6000, 0, 0);
    expect(selectApproach([parallel, RWY], x, y, z, 270).runway).toBe(RWY);
    const [x2, y2] = onApproach(6000);
    expect(selectApproach([parallel, RWY], x2, y2, 230, 270).runway).toBe(parallel);
  });
  it('measures touchdown position against the aiming point', () => {
    const p = runwayPosition(RWY, g.gsX - 100, 3);
    expect(p.fromAimM).toBeCloseTo(100, 6);
    expect(p.lateralM).toBeCloseTo(-3, 6); // south of a westbound track is left
    expect(p.onRunway).toBe(true);
    expect(runwayPosition(RWY, 200, 0).onRunway).toBe(false); // short of the threshold
    expect(runwayPosition(RWY, -1000, 40).onRunway).toBe(false); // off the side
  });
});

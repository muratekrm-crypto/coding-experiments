import { describe, it, expect } from 'vitest';
import { computeWarnings, sinkRateLevel, terrainAheadLevel, hasRetractableGear } from './warnings.js';
import { FT, KT } from '../core/geo.js';

const b737 = { id: 'b737', engine: 'jet', vSpeeds: { vr: 145, vref: 140, vne: 340, stall: 115 } };
const c172 = { id: 'c172', engine: 'piston', vSpeeds: { vr: 55, vref: 65, vne: 163, stall: 48 } };
const base = (o = {}) => ({
  airspeed: 140 * KT, altitudeAGL: 1500 * FT, verticalSpeed: 0, onGround: false, stall: false,
  gearDown: true, gearPosition: 1, flaps: 0.5, roll: 0, crashed: false, ...o,
});

describe('warnings', () => {
  it('sink rate envelope is forgiving for normal approaches', () => {
    expect(sinkRateLevel(500, 800)).toBe(0);
    expect(sinkRateLevel(50, 900)).toBe(0);
    expect(sinkRateLevel(1000, 3000)).toBe(1);
    expect(sinkRateLevel(1000, 4500)).toBe(2);
    expect(sinkRateLevel(3000, 9000)).toBe(0); // above 2500 ft AGL
  });
  it('detects stall margin and overspeed', () => {
    expect(computeWarnings(base({ airspeed: 110 * KT }), b737).stall).toBe(true);
    expect(computeWarnings(base({ airspeed: 140 * KT }), b737).stall).toBe(false);
    expect(computeWarnings(base({ airspeed: 170 * KT }), c172).overspeed).toBe(true);
    expect(computeWarnings(base({ stall: true }), c172).list[0].id).toBe('STALL');
  });
  it('prefers the flight model stallWarning when present', () => {
    expect(computeWarnings(base({ airspeed: 60 * KT, stallWarning: false }), b737).stall).toBe(false);
    expect(computeWarnings(base({ airspeed: 200 * KT, stallWarning: true }), b737).stall).toBe(true);
    expect(computeWarnings(base({ onGround: true, stallWarning: true }), b737).stall).toBe(false);
  });
  it('GEAR only for retractable gear when low & slow', () => {
    const s = base({ gearDown: false, gearPosition: 0, altitudeAGL: 500 * FT, verticalSpeed: -3 });
    expect(computeWarnings(s, b737).gear).toBe(true);
    expect(computeWarnings(s, c172).gear).toBe(false);
    expect(computeWarnings({ ...s, altitudeAGL: 3000 * FT }, b737).gear).toBe(false);
    expect(hasRetractableGear({ id: 'fa18' })).toBe(true);
    expect(hasRetractableGear({ id: 'x', retractableGear: false })).toBe(false);
  });
  it('no warnings on the ground', () => {
    const w = computeWarnings(base({ onGround: true, airspeed: 0, altitudeAGL: 0 }), b737);
    expect(w.list).toEqual([]);
  });
  it('PULL UP from excessive sink', () => {
    const w = computeWarnings(base({ altitudeAGL: 800 * FT, verticalSpeed: -20 }), b737);
    expect(w.pullUp).toBe(true);
    expect(w.list[0].id).toBe('PULL UP');
  });
});

describe('terrain look-ahead', () => {
  const mountain = (x) => (x > 2000 ? 600 : 0); // wall of 600 m starting 2 km east
  it('warns when flying level toward rising terrain', () => {
    expect(terrainAheadLevel(mountain, { x: 0, y: 300, z: 0 }, { x: 150, y: 0, z: 0 }, 0)).toBe(2);
    expect(terrainAheadLevel(mountain, { x: -2500, y: 300, z: 0 }, { x: 150, y: 0, z: 0 }, 0)).toBe(1);
  });
  it('is quiet when climbing well above, flying away, or descending onto flat ground', () => {
    expect(terrainAheadLevel(mountain, { x: 0, y: 1200, z: 0 }, { x: 150, y: 0, z: 0 }, 0)).toBe(0);
    expect(terrainAheadLevel(mountain, { x: 0, y: 300, z: 0 }, { x: -150, y: 0, z: 0 }, 0)).toBe(0);
    expect(terrainAheadLevel(() => 4, { x: 0, y: 100, z: 0 }, { x: 70, y: -4, z: 0 }, 4)).toBe(0);
  });
});

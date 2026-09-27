import { describe, it, expect } from 'vitest';
import { evaluateWarnings, timeToImpact, sinkRateLimit, pullUpLimit } from './warnings.js';

const base = {
  onGround: false,
  aglFt: 3000,
  vsFpm: 0,
  iasKt: 110,
  vneKt: 163,
  vrefKt: 65,
  roll: 0,
  stallWarning: false,
  gearPosition: 1,
  retractable: false,
  timeToImpact: Infinity,
  lookAhead: 25,
};
const ids = (s) => evaluateWarnings({ ...base, ...s }).map((w) => w.id);

describe('warnings', () => {
  it('is quiet in normal flight and on the ground', () => {
    expect(ids({})).toEqual([]);
    expect(ids({ onGround: true, stallWarning: true, aglFt: 0 })).toEqual([]);
    expect(ids({ crashed: true, stallWarning: true })).toEqual([]);
  });
  it('stall and overspeed', () => {
    expect(ids({ stallWarning: true })).toEqual(['stall']);
    expect(ids({ iasKt: 170 })).toEqual(['overspeed']);
  });
  it('mode-1 sink rate and pull up boundaries', () => {
    expect(sinkRateLimit(0)).toBe(1000);
    expect(pullUpLimit(1000)).toBe(4500);
    expect(ids({ aglFt: 500, vsFpm: -1500 })).toEqual([]);
    expect(ids({ aglFt: 500, vsFpm: -2000 })).toEqual(['sinkRate']);
    expect(ids({ aglFt: 500, vsFpm: -3500 })).toEqual(['pullUp']);
    expect(ids({ aglFt: 3000, vsFpm: -6000 })).toEqual([]); // above the mode-1 envelope
  });
  it('terrain ahead: caution inside the window, pull up when imminent', () => {
    expect(ids({ timeToImpact: 20 })).toEqual(['terrain']);
    expect(ids({ timeToImpact: 6 })).toEqual(['pullUp']);
    expect(ids({ timeToImpact: 30 })).toEqual([]);
  });
  it('gear warning only for retractable gear, low, slow and descending', () => {
    const g = { retractable: true, gearPosition: 0, aglFt: 400, vsFpm: -700, iasKt: 150, vrefKt: 140, vneKt: 340 };
    expect(ids(g)).toEqual(['gear']);
    expect(ids({ ...g, gearPosition: 1 })).toEqual([]);
    expect(ids({ ...g, retractable: false })).toEqual([]);
    expect(ids({ ...g, vsFpm: 500 })).toEqual([]);
    expect(ids({ ...g, iasKt: 300 })).toEqual([]); // fast low pass
  });
  it('bank angle, suppressed for aerobatic aircraft', () => {
    expect(ids({ roll: 50 })).toEqual(['bankAngle']);
    expect(ids({ roll: 40, aglFt: 300 })).toEqual(['bankAngle']);
    expect(ids({ roll: 40, aglFt: 2000 })).toEqual([]);
    expect(ids({ roll: 70, aerobatic: true })).toEqual([]);
  });
  it('sorts by priority', () => {
    expect(ids({ stallWarning: true, roll: 60, aglFt: 400, vsFpm: -4000 })).toEqual(['pullUp', 'stall', 'bankAngle']);
  });
});

describe('terrain look-ahead', () => {
  // flat ground at 0 with a 400 m plateau starting at x = 3000, and a runway patch at x in [-2000, -1000]
  const world = {
    groundAt(x, z, out = {}) {
      out.height = x >= 3000 ? 400 : 0;
      out.type = x >= -2000 && x <= -1000 ? 'runway' : 'ground';
      return out;
    },
    collide: (x, y, z, r) => (Math.abs(x - 800) < r + 20 && y < 250 ? { name: 'tower' } : null),
  };
  it('predicts a hill ahead', () => {
    const t = timeToImpact(world, { x: 0, y: 300, z: 0 }, { x: 100, y: 0, z: 0 }, { window: 30, clearance: 20 });
    expect(t).toBeGreaterThan(25);
    expect(t).toBeLessThanOrEqual(30);
  });
  it('ignores level low passes and runway touchdowns', () => {
    expect(timeToImpact(world, { x: -5000, y: 12, z: 50 }, { x: -60, y: 0, z: 0 }, { window: 30 })).toBe(Infinity);
    // descending onto the runway patch
    expect(timeToImpact(world, { x: -400, y: 60, z: 0 }, { x: -70, y: -4, z: 0 }, { window: 30, clearance: 3 })).toBe(Infinity);
  });
  it('detects descending into the water and obstacles', () => {
    const t = timeToImpact(world, { x: -3000, y: 100, z: 0 }, { x: 0, y: -10, z: 60 }, { window: 30, clearance: 10 });
    expect(t).toBeGreaterThan(6);
    expect(t).toBeLessThan(10);
    expect(timeToImpact(world, { x: 0, y: 150, z: 0 }, { x: 100, y: 0, z: 0 }, { window: 30 })).toBeLessThanOrEqual(8);
  });
});

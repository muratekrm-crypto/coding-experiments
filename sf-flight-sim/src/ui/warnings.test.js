import { describe, it, expect } from 'vitest';
import { evaluateWarnings, createWarningLatch, predictImpact, warningInputs, bankLimitFor, WARNINGS } from './warnings.js';
import { KT, FT, FPM } from '../core/geo.js';

const base = { onGround: false, stallWarning: false, iasKt: 140, vneKt: 340, vrefKt: 141, rollDeg: 0, bankLimitDeg: 35, retractableGear: true, gearPosition: 1, aglFt: 3000, vsFpm: 0, throttle: 0.6, impactTime: Infinity };

describe('warnings', () => {
  it('quiet in normal flight', () => {
    expect(evaluateWarnings(base)).toEqual([]);
  });

  it('STALL comes from state.stallWarning (airborne only)', () => {
    expect(evaluateWarnings({ ...base, stallWarning: true })).toContain('stall');
    expect(evaluateWarnings({ ...base, stallWarning: true, onGround: true })).not.toContain('stall');
  });

  it('OVERSPEED above Vne', () => {
    expect(evaluateWarnings({ ...base, iasKt: 345 })).toContain('overspeed');
  });

  it('BANK ANGLE above the type limit (none for the Hornet)', () => {
    expect(evaluateWarnings({ ...base, rollDeg: -40 })).toContain('bankAngle');
    expect(evaluateWarnings({ ...base, rollDeg: 30 })).not.toContain('bankAngle');
    expect(bankLimitFor({ id: 'fa18', engine: 'jet', engineCount: 2 })).toBeNull();
    expect(bankLimitFor({ id: 'b737', engine: 'jet', engineCount: 2 })).toBe(35);
    expect(bankLimitFor({ id: 'c172', engine: 'piston', engineCount: 1 })).toBe(60);
  });

  it('GEAR when low, slow and descending with the gear up', () => {
    const w = { ...base, gearPosition: 0, aglFt: 600, iasKt: 150, vsFpm: -700 };
    expect(evaluateWarnings(w)).toContain('gear');
    expect(evaluateWarnings({ ...w, retractableGear: false })).not.toContain('gear');
    expect(evaluateWarnings({ ...w, gearPosition: 1 })).not.toContain('gear');
    expect(evaluateWarnings({ ...w, aglFt: 1500 })).not.toContain('gear');
    // fast low pass with power: no nuisance warning
    expect(evaluateWarnings({ ...w, iasKt: 250, vsFpm: 0 })).not.toContain('gear');
  });

  it('SINK RATE then PULL UP as the sink rate grows near the ground', () => {
    expect(evaluateWarnings({ ...base, aglFt: 500, vsFpm: -2000 })).toContain('sinkRate');
    const pu = evaluateWarnings({ ...base, aglFt: 500, vsFpm: -3000 });
    expect(pu).toContain('pullUp');
    expect(pu).not.toContain('sinkRate');
  });

  it('TERRAIN look-ahead caution, PULL UP when impact is imminent, suppressed in landing config', () => {
    expect(evaluateWarnings({ ...base, impactTime: 18 })).toContain('terrain');
    const w = evaluateWarnings({ ...base, impactTime: 6 });
    expect(w[0]).toBe('pullUp');
    expect(w).not.toContain('terrain');
    expect(evaluateWarnings({ ...base, impactTime: 6, impactSuppressed: true })).toEqual([]);
  });

  it('sorted by priority, nothing when crashed', () => {
    const w = evaluateWarnings({ ...base, stallWarning: true, rollDeg: 50, iasKt: 400 });
    const pr = w.map((id) => WARNINGS[id].priority);
    expect([...pr].sort((a, b) => a - b)).toEqual(pr);
    expect(evaluateWarnings({ ...base, stallWarning: true, crashed: true })).toEqual([]);
  });

  it('latch holds a warning briefly after the condition clears', () => {
    const latch = createWarningLatch(1);
    expect(latch.update(['stall'], 0.1)).toEqual(['stall']);
    expect(latch.update([], 0.5)).toEqual(['stall']);
    expect(latch.update([], 0.6)).toEqual([]);
    latch.update(['terrain'], 0.1);
    expect(latch.update(['pullUp'], 0.1)).toEqual(['pullUp']);
  });

  it('predictImpact finds the ground ahead along the velocity', () => {
    const world = { groundAt: (x, z, out) => Object.assign(out, { height: x > 1000 ? 300 : 0, type: 'ground' }) };
    const hit = predictImpact(world, 0, 200, 0, 100, 0, 0, 1.5, 8);
    expect(hit).not.toBeNull();
    expect(hit.time).toBeGreaterThan(9);
    expect(hit.time).toBeLessThan(12.5);
    expect(predictImpact(world, 0, 200, 0, -100, 0, 0)).toBeNull();
    expect(predictImpact(world, 0, 200, 0, 5, 0, 0)).toBeNull(); // too slow
    expect(predictImpact(null, 0, 0, 0, 1, 1, 1)).toBeNull();
  });

  it('warningInputs converts SI state to kt/ft/fpm', () => {
    const w = warningInputs(
      { ias: 100 * KT, altitudeAGL: 1000 * FT, verticalSpeed: -500 * FPM, roll: 12, onGround: false, gearPosition: 1, stallWarning: true },
      { id: 'b737', engine: 'jet', engineCount: 2, retractableGear: true, vSpeeds: { vne: 340, vref: 141 } },
    );
    expect(w.iasKt).toBeCloseTo(100, 5);
    expect(w.aglFt).toBeCloseTo(1000, 5);
    expect(w.vsFpm).toBeCloseTo(-500, 5);
    expect(w.stallWarning).toBe(true);
    expect(w.bankLimitDeg).toBe(35);
  });
});

describe('no per-frame allocation', () => {
  it('evaluateWarnings / warningInputs / latch reuse their outputs', () => {
    const state = { onGround: false, ias: 30, roll: 70, altitudeAGL: 300, verticalSpeed: -1, gearPosition: 1, throttle: 0.5 };
    const cfg = { vSpeeds: { vne: 163, vref: 61 }, engine: 'piston' };
    const wIn = {};
    const out = [];
    expect(warningInputs(state, cfg, null, wIn)).toBe(wIn);
    expect(evaluateWarnings(wIn, out)).toBe(out);
    expect(out).toContain('bankAngle');
    const latch = createWarningLatch(1);
    const a1 = latch.update(out, 0.1);
    const a2 = latch.update([], 0.1);
    expect(a1).toBe(a2); // same array, refreshed in place
    expect(a2).toContain('bankAngle'); // still latched
    latch.update([], 1);
    expect(a2).toEqual([]);
  });
});

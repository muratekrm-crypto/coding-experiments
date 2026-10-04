import { describe, it, expect } from 'vitest';
import { createGpws, gpwsProfileFor, CALLOUTS, PRIORITY, sinkRateLimit, pullUpLimit } from './callouts.js';

const base = { aglFt: 0, vsFpm: 0, gearDown: true, onGround: false, rollDeg: 0, iasKt: 140, crashed: false, terrainAhead: null };

/** Runs a profile through a list of segments [{seconds, from, to, ...overrides}] at 30 Hz. */
function fly(profile, segments, start = {}) {
  const g = createGpws(profile);
  const out = [];
  let t = 0;
  const dt = 1 / 30;
  g.update({ ...base, ...start }, 0);
  for (const s of segments) {
    const n = Math.round(s.seconds / dt);
    for (let i = 1; i <= n; i++) {
      const agl = s.from + ((s.to - s.from) * i) / n;
      const vs = ((s.to - s.from) / s.seconds) * 60;
      t += dt;
      for (const m of g.update({ ...base, ...s, aglFt: agl, vsFpm: s.vsFpm ?? vs }, dt)) out.push({ ...m, t });
    }
  }
  return out;
}

describe('GPWS profiles', () => {
  it('maps aircraft types to profiles', () => {
    expect(gpwsProfileFor('turbofan')).toBe('airliner');
    expect(gpwsProfileFor('fighter')).toBe('fighter');
    expect(gpwsProfileFor('piston')).toBe('none');
  });
  it('the callout table never contains "retard" (Airbus-only; not on the 737)', () => {
    expect(CALLOUTS.some((c) => /retard/i.test(c.word))).toBe(false);
  });
});

describe('737 approach callouts', () => {
  it('stabilised approach 1200 ft → 0 ft: 1000, 500, minimums, 100, 50 … 10 exactly once each, in order', () => {
    const m = fly('airliner', [{ seconds: 90, from: 1200, to: 0 }], { aglFt: 1200 });
    const words = m.filter((x) => x.kind === 'callout' || x.kind === 'minimums').map((x) => x.text);
    expect(words).toEqual(['One thousand', 'Five hundred', 'Minimums', 'One hundred', 'Fifty', 'Forty', 'Thirty', 'Twenty', 'Ten']);
    expect(m.some((x) => /retard/i.test(x.text))).toBe(false);
    expect(m.some((x) => x.kind === 'sinkRate' || x.kind === 'pullUp')).toBe(false); // 800 fpm is normal
  });
  it('callouts are said as the altitude is crossed (within one frame)', () => {
    const m = fly('airliner', [{ seconds: 60, from: 1200, to: 0 }], { aglFt: 1200 });
    const one = m.find((x) => x.text === 'Five hundred');
    // 1200 ft → 0 in 60 s: 500 ft is crossed at t = 35 s
    expect(one.t).toBeGreaterThan(34.9);
    expect(one.t).toBeLessThan(35.1);
  });
  it('no callouts while climbing out, and none on the ground', () => {
    const m = fly('airliner', [{ seconds: 5, from: 0, to: 0, onGround: true }, { seconds: 60, from: 0, to: 1500 }], { onGround: true });
    expect(m.filter((x) => x.kind === 'callout')).toEqual([]);
  });
  it('re-arms after climbing back above (go-around, second approach)', () => {
    const m = fly('airliner', [
      { seconds: 30, from: 1200, to: 400 },
      { seconds: 30, from: 400, to: 1300 },
      { seconds: 30, from: 1300, to: 400 },
    ], { aglFt: 1200 });
    expect(m.filter((x) => x.text === 'Five hundred').length).toBe(2);
    expect(m.filter((x) => x.text === 'One thousand').length).toBe(2);
  });
  it('no 1000/500 callouts when descending with the gear up (sightseeing), but "Too low, gear" on a gear-up approach', () => {
    const m = fly('airliner', [{ seconds: 60, from: 1200, to: 100, gearDown: false, iasKt: 150 }], { aglFt: 1200 });
    expect(m.some((x) => x.kind === 'callout')).toBe(false);
    expect(m.some((x) => x.kind === 'tooLowGear')).toBe(true);
  });
});

describe('737 warnings', () => {
  it('excessive sink rate → "Sink rate", then "Pull up" with the whoop', () => {
    const sink = fly('airliner', [{ seconds: 10, from: 1500, to: 1500 - (2800 / 60) * 10, vsFpm: -2800 }], { aglFt: 1500 });
    expect(sinkRateLimit(1000)).toBeLessThan(2800);
    expect(pullUpLimit(1000)).toBeGreaterThan(2800);
    expect(sink.some((x) => x.kind === 'sinkRate')).toBe(true);
    const pull = fly('airliner', [{ seconds: 6, from: 1500, to: 1500 - (6000 / 60) * 6, vsFpm: -6000 }], { aglFt: 1500 });
    const p = pull.find((x) => x.kind === 'pullUp');
    expect(p).toBeTruthy();
    expect(p.whoop).toBe(true);
    expect(p.priority).toBe(PRIORITY.pullUp);
  });
  it('look-ahead terrain → "Terrain ahead, pull up"; farther out a caution', () => {
    const near = fly('airliner', [{ seconds: 4, from: 2000, to: 2000, gearDown: false, terrainAhead: { seconds: 20 } }], { aglFt: 2000 });
    expect(near.some((x) => /terrain ahead/i.test(x.text))).toBe(true);
    const far = fly('airliner', [{ seconds: 4, from: 2000, to: 2000, gearDown: false, terrainAhead: { seconds: 45 } }], { aglFt: 2000 });
    expect(far.some((x) => /caution, terrain/i.test(x.text))).toBe(true);
  });
  it('bank angle beyond 35° (repeats only when it gets worse or after a while)', () => {
    const m = fly('airliner', [
      { seconds: 2, from: 3000, to: 3000, rollDeg: 38 },
      { seconds: 2, from: 3000, to: 3000, rollDeg: 38 },
      { seconds: 2, from: 3000, to: 3000, rollDeg: 47 },
    ], { aglFt: 3000 });
    expect(m.filter((x) => x.kind === 'bankAngle').length).toBe(2);
  });
  it('"Don\'t sink" when losing altitude right after take-off', () => {
    const m = fly('airliner', [
      { seconds: 3, from: 0, to: 0, onGround: true },
      { seconds: 20, from: 0, to: 600, gearDown: false },
      { seconds: 6, from: 600, to: 450, gearDown: false },
    ], { onGround: true });
    expect(m.some((x) => x.kind === 'dontSink')).toBe(true);
  });
  it('silent once crashed', () => {
    const m = fly('airliner', [{ seconds: 30, from: 1200, to: 0, crashed: true }], { aglFt: 1200 });
    expect(m).toEqual([]);
  });
});

describe('Hornet and C172', () => {
  it('Hornet: "Altitude, altitude" descending through 300 ft gear up; callouts only with the gear down', () => {
    const lo = fly('fighter', [{ seconds: 40, from: 1200, to: 200, gearDown: false, iasKt: 400 }], { aglFt: 1200 });
    expect(lo.some((x) => x.kind === 'altitude')).toBe(true);
    expect(lo.some((x) => x.kind === 'callout')).toBe(false);
    const app = fly('fighter', [{ seconds: 60, from: 1200, to: 0 }], { aglFt: 1200 });
    expect(app.filter((x) => x.kind === 'callout').length).toBeGreaterThan(5);
    expect(app.some((x) => x.kind === 'sinkRate' || x.kind === 'bankAngle' || x.kind === 'dontSink')).toBe(false);
  });
  it('C172 has no GPWS at all', () => {
    const m = fly('none', [{ seconds: 30, from: 1200, to: 0, vsFpm: -5000, rollDeg: 60 }], { aglFt: 1200 });
    expect(m).toEqual([]);
  });
});

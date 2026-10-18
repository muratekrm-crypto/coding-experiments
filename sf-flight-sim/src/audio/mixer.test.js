import { describe, it, expect } from 'vitest';
import { AudioEngine, DELAY_LEAD, safetyCurve } from './mixer.js';

/** AudioParam stand-in recording automation events. */
function fakeParam(value = 0) {
  return {
    value,
    events: [],
    cancelScheduledValues(t) {
      this.events = this.events.filter((e) => e.t < t);
      this.events.push({ kind: 'cancel', t });
    },
    setValueAtTime(v, t) {
      this.events.push({ kind: 'set', v, t });
    },
    linearRampToValueAtTime(v, t) {
      this.events.push({ kind: 'ramp', v, t });
    },
  };
}

/** Just what _rampDelays touches: the four stems' delay lines and the chain time. */
function fakeEngine() {
  return { delays: [0, 1, 2, 3].map(() => ({ delayTime: fakeParam(0.5) })), _delayT: -1 };
}
const ramp = (eng, value, now, dt) => AudioEngine.prototype._rampDelays.call(eng, value, now, dt);

describe('delay lines (doppler) follow the listener with chained linear ramps', () => {
  it('steady frames: one ramp point per frame, spaced by the frame time (constant delay rate)', () => {
    const eng = fakeEngine();
    let now = 10;
    for (let k = 0; k < 30; k++) {
      ramp(eng, 0.5 - 0.55 * (k / 60), now, 1 / 60);
      now += 1 / 60;
    }
    const ev = eng.delays[0].delayTime.events;
    // the chain starts with an anchor at the current value (no jump), then ramps only
    expect(ev[0].kind).toBe('cancel');
    expect(ev[1]).toMatchObject({ kind: 'set', v: 0.5, t: 10 });
    const ramps = ev.filter((e) => e.kind === 'ramp');
    expect(ramps.length).toBe(30);
    expect(ramps[0].t).toBeCloseTo(10 + DELAY_LEAD, 9);
    for (let i = 1; i < ramps.length; i++) {
      expect(ramps[i].t - ramps[i - 1].t).toBeCloseTo(1 / 60, 9);
      // slope = the true delay rate: no frame-rate ripple in the doppler shift
      expect((ramps[i].v - ramps[i - 1].v) / (ramps[i].t - ramps[i - 1].t)).toBeCloseTo(-0.55, 6);
    }
    // all four stems get the same automation
    expect(eng.delays[3].delayTime.events.filter((e) => e.kind === 'ramp').length).toBe(30);
  });

  it('times strictly increase even when the audio clock does not move between frames', () => {
    const eng = fakeEngine();
    for (let k = 0; k < 5; k++) ramp(eng, 0.5, 20, 1 / 60); // same currentTime 5× (coarse audio callback)
    const ramps = eng.delays[0].delayTime.events.filter((e) => e.kind === 'ramp');
    for (let i = 1; i < ramps.length; i++) expect(ramps[i].t).toBeGreaterThan(ramps[i - 1].t);
  });

  it('a stall or pause restarts the chain from the current value (no interpolation jump)', () => {
    const eng = fakeEngine();
    ramp(eng, 0.5, 30, 1 / 60);
    ramp(eng, 0.49, 30 + 1 / 60, 1 / 60);
    // 2 s later (the chain ran out long ago)
    ramp(eng, 0.2, 32, 0.1);
    const ev = eng.delays[0].delayTime.events;
    const last3 = ev.slice(-3);
    expect(last3[0]).toMatchObject({ kind: 'cancel', t: 32 });
    expect(last3[1]).toMatchObject({ kind: 'set', t: 32 });
    expect(last3[2]).toMatchObject({ kind: 'ramp', v: 0.2 });
    expect(last3[2].t).toBeCloseTo(32 + DELAY_LEAD, 9);
  });

  it('a chain that ran ahead of the audio clock (tests faster than real time) is re-anchored', () => {
    const eng = fakeEngine();
    for (let k = 0; k < 40; k++) ramp(eng, 0.5, 40, 1 / 60); // 40 frames, audio clock frozen
    expect(eng._delayT - 40).toBeLessThanOrEqual(0.3 + 1 / 60);
  });
});

describe('safety clipper', () => {
  it('is transparent below 0.8 and never exceeds 0.99', () => {
    const c = safetyCurve();
    const n = c.length;
    const at = (x) => c[Math.round(((x / 2 + 1) / 2) * (n - 1))];
    expect(at(0.5)).toBeCloseTo(0.5, 2);
    expect(Math.max(...c)).toBeLessThanOrEqual(0.99);
    expect(Math.min(...c)).toBeGreaterThanOrEqual(-0.99);
  });
});

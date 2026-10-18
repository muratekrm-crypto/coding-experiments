import { describe, it, expect } from 'vitest';
import { setSmooth, setNow, SLOW_PARAM_INTERVAL, Voice } from './voice.js';

/** AudioParam stand-in that records automation calls. */
function fakeParam() {
  return {
    value: 0,
    calls: [],
    setTargetAtTime(v, t, tau) {
      this.calls.push({ v, t, tau });
    },
    cancelScheduledValues() {},
    setValueAtTime(v, t) {
      this.calls.push({ v, t, now: true });
    },
  };
}

describe('setSmooth (parameter writes)', () => {
  it('skips writes that change nothing audible', () => {
    const ac = { currentTime: 1 };
    const p = fakeParam();
    setSmooth(p, 0.5, ac, 0.05);
    setSmooth(p, 0.5005, ac, 0.05); // 0.1 %
    expect(p.calls.length).toBe(1);
    setSmooth(p, NaN, ac, 0.05);
    expect(p.calls.length).toBe(1);
  });

  it('fast parameters (pitch, rate: tau < 60 ms) are written every frame', () => {
    const ac = { currentTime: 1 };
    const p = fakeParam();
    for (let i = 0; i < 10; i++) {
      ac.currentTime += 1 / 60;
      setSmooth(p, 100 + i, ac, 0.03);
    }
    expect(p.calls.length).toBe(10);
  });

  it('slow parameters take small changes at most every ~33 ms, big ones at once', () => {
    const ac = { currentTime: 1 };
    const p = fakeParam();
    // 60 frames of a gain creeping up 0.5 % per frame
    let v = 0.5;
    for (let i = 0; i < 60; i++) {
      ac.currentTime += 1 / 60;
      v *= 1.005;
      setSmooth(p, v, ac, 0.1);
    }
    expect(p.calls.length).toBeGreaterThanOrEqual(25);
    expect(p.calls.length).toBeLessThanOrEqual(31);
    for (let i = 1; i < p.calls.length; i++) expect(p.calls[i].t - p.calls[i - 1].t).toBeGreaterThanOrEqual(SLOW_PARAM_INTERVAL - 1e-9);
    // the last value always lands within one interval
    ac.currentTime += SLOW_PARAM_INTERVAL;
    setSmooth(p, v, ac, 0.1);
    expect(p.calls.at(-1).v).toBe(v);
    // a big change (a kill, a cut) goes through immediately
    const n = p.calls.length;
    ac.currentTime += 0.001;
    setSmooth(p, 0, ac, 0.1);
    expect(p.calls.length).toBe(n + 1);
    expect(p.calls.at(-1).v).toBe(0);
  });

  it('setNow resets the smoothing state', () => {
    const ac = { currentTime: 2 };
    const p = fakeParam();
    setNow(p, 0.3, ac);
    setSmooth(p, 0.3, ac, 0.1);
    expect(p.calls.length).toBe(1); // only the immediate set
  });
});

describe('Voice wake', () => {
  /** Minimal AudioContext stand-in: gains with recording params. */
  function fakeAc() {
    const ac = {
      currentTime: 5,
      createGain() {
        const g = { gain: { value: 1, calls: [], setTargetAtTime(v, t, tau) { this.calls.push({ v, t, tau }); this.value = v; }, cancelScheduledValues() {}, setValueAtTime(v, t) { this.calls.push({ v, t, now: true }); this.value = v; } }, connected: 0, connect() { this.connected++; }, disconnect() { this.connected = 0; } };
        return g;
      },
    };
    return ac;
  }
  class TestVoice extends Voice {
    build() {}
    start() {}
    level() {
      return 1;
    }
    apply() {
      this.setOuts(0.7, 0.08);
    }
  }

  it('restarts silent and ramps every output up (no step onset after a pause)', () => {
    const ac = fakeAc();
    const engine = { ac, counters: { wakes: 0 }, takeWake: () => true, random: Math.random };
    const v = new TestVoice(engine, {}, 'test');
    const extra = v.output({});
    v.tick({}, 1 / 60);
    expect(v.awake).toBe(true);
    for (const o of [v.out, extra]) {
      // first an immediate 0, then a smooth approach to the level
      expect(o.gain.calls[0]).toMatchObject({ v: 0, now: true });
      expect(o.gain.calls.at(-1)).toMatchObject({ v: 0.7, tau: 0.08 });
      expect(o.connected).toBe(1);
    }
    // a pause puts it to sleep with its gains at full level; the wake starts from 0 again
    v.sleep();
    expect(v.out.connected).toBe(0);
    expect(v.out.gain.value).toBe(0.7);
    ac.currentTime += 1;
    v.tick({}, 1 / 60);
    const calls = v.out.gain.calls.slice(-2);
    expect(calls[0]).toMatchObject({ v: 0, now: true });
    expect(calls[1]).toMatchObject({ v: 0.7, tau: 0.08 });
  });
});

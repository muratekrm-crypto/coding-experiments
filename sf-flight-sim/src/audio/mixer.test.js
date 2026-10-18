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

describe('AI fly-by voices across a camera cut', () => {
  function cutRig() {
    const ac = { currentTime: 10 };
    const fadeEvents = [];
    const fade = {
      cancelScheduledValues(t) {
        fadeEvents.push({ kind: 'cancel', t });
      },
      setTargetAtTime(v, t, tau) {
        fadeEvents.push({ kind: 'target', v, t, tau });
      },
    };
    const voices = [0, 1, 2].map((i) => ({
      name: `traffic${i}`,
      awake: i < 2,
      target: { active: false },
      ticks: 0,
      jumps: 0,
      snaps: 0,
      tick() {
        this.ticks++;
      },
      jumpTo() {
        this.jumps++;
      },
      snapParams() {
        this.snaps++;
      },
    }));
    const eng = { ac, ready: true, paused: false, traffic: voices, trafficFade: { gain: fade }, _trafficCutAt: 0, _trafficCutReq: false };
    const targets = voices.map(() => ({ active: true, kind: 'jet', distance: 500, pan: 0, doppler: 1, power: 0.5, alpha: 1, fresh: false }));
    const update = (cut = false) => AudioEngine.prototype.updateTraffic.call(eng, targets, 1 / 60, cut);
    return { ac, eng, voices, targets, fadeEvents, update };
  }

  it('the traffic fade closes, the voices jump once it is shut, then it re-opens', () => {
    const { ac, eng, voices, fadeEvents, update } = cutRig();
    update(true);
    expect(fadeEvents.at(-1)).toMatchObject({ kind: 'target', v: 0, t: 10 });
    expect(voices.every((v) => v.jumps === 0)).toBe(true); // nothing moves while still audible
    ac.currentTime = 10.05;
    update();
    expect(voices.every((v) => v.jumps === 0)).toBe(true);
    ac.currentTime = 10.08; // fade shut (−78 dB): jump, then re-open
    update();
    expect(voices.map((v) => v.jumps)).toEqual([1, 1, 0]); // awake voices only
    expect(fadeEvents.at(-1)).toMatchObject({ kind: 'target', v: 1, t: 10.08 });
    expect(eng._trafficCutAt).toBe(0);
    ac.currentTime = 10.1;
    update();
    expect(voices.map((v) => v.jumps)).toEqual([1, 1, 0]); // once per cut
  });

  it('a slot re-assigned on a cut does not snap while still audible: the jump moves it once the fade is shut', () => {
    const { ac, voices, targets, update } = cutRig();
    targets[0].fresh = true; // on a cut every voice is free: voice 0 may still be playing another aircraft
    update(true);
    expect(voices[0].snaps).toBe(0);
    targets[0].fresh = false;
    ac.currentTime = 10.08;
    update();
    expect(voices[0].jumps).toBe(1);
    expect(voices[0].snaps).toBe(0);
  });

  it('a cut of the player view (resume, mode switch) cuts the fly-bys too; a new slot snaps', () => {
    const { ac, eng, voices, targets, fadeEvents, update } = cutRig();
    eng._trafficCutReq = true; // set by AudioEngine.update on a view jump
    update();
    expect(fadeEvents.at(-1)).toMatchObject({ kind: 'target', v: 0 });
    ac.currentTime = 10.2;
    update();
    targets[1].fresh = true;
    ac.currentTime = 10.3;
    update();
    expect(voices[1].snaps).toBe(1);
    expect(voices[0].snaps).toBe(0);
  });
});

describe('pause / resume of the simulation sounds', () => {
  /** setPaused on a stand-in engine whose sim-bus gain records its automation events. */
  function pauseRig(hold) {
    const ac = { currentTime: 3 };
    const g = {
      value: 1,
      events: [],
      setTargetAtTime(v, t, tau) {
        this.events.push({ kind: 'target', v, t, tau });
      },
      setValueAtTime(v, t) {
        this.events.push({ kind: 'set', v, t });
      },
      cancelScheduledValues(t) {
        this.events = this.events.filter((e) => e.t < t);
      },
    };
    if (hold) {
      g.cancelAndHoldAtTime = function (t) {
        this.events = this.events.filter((e) => e.t < t);
        this.events.push({ kind: 'hold', t });
      };
    }
    const eng = { ac, paused: false, pausedAt: 0, pendingJump: false, simBus: { gain: g } };
    const set = (p) => AudioEngine.prototype.setPaused.call(eng, p);
    return { ac, g, eng, set };
  }

  for (const hold of [true, false]) {
    it(`a pause right after a resume stays muted (${hold ? 'cancelAndHoldAtTime' : 'fallback without it'})`, () => {
      const { ac, g, eng, set } = pauseRig(hold);
      set(true);
      expect(g.events.at(-1)).toMatchObject({ kind: 'target', v: 0, t: 3 });
      ac.currentTime = 5;
      set(false);
      expect(eng.pendingJump).toBe(true); // resumed like a camera cut
      expect(g.events.at(-1)).toMatchObject({ kind: 'target', v: 1, t: 5.075 }); // re-opens with the cut fade
      ac.currentTime = 5.03; // paused again before the sim bus has re-opened
      set(true);
      // nothing still scheduled after the second pause brings the sound back
      expect(g.events.filter((e) => e.kind === 'target' && e.t >= 5.03).map((e) => e.v)).toEqual([0]);
      expect(eng.pausedAt).toBe(5.03);
    });
  }
});

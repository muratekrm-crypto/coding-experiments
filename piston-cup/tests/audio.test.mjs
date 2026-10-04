// Audio regression tests (node): the AudioWorklet processor source is evaluated with a tiny worklet-scope shim, so the exact
// code that runs in the browser is exercised. The full OfflineAudioContext suite lives in dev/audio.html (tools/audio-verify.mjs).
import assert from 'node:assert/strict';
import { ENGINE_WORKLET_SOURCE } from '../src/audio/engineWorklet.js';
import { GameAudio } from '../src/audio/GameAudio.js';
import * as AN from '../src/audio/analysis.js';

const SR = 48000;
function makeVoice() {
  let Cls = null;
  new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', ENGINE_WORKLET_SOURCE)(class { constructor() { this.port = {}; } }, (n, c) => { Cls = c; }, SR);
  return new Cls();
}
const DEF = { rpm: 1000, throttle: 1, load: 1, skid: 0, dirt: 0, speed: 0, gain: 0.5, delay: 0, drate: 0, pan: 0, front: 1, lp: 20000, active: 1, reset: 1, shift: 0, lod: 1, seed: 7, maxRpm: 9000, idleRpm: 1000, cyl: 8 };
function render(fn, dur) {
  const v = makeVoice(), n = Math.floor(dur * SR / 128) * 128, L = new Float32Array(n), R = new Float32Array(n);
  const P = {}; for (const k in DEF) P[k] = new Float32Array(1);
  const bl = new Float32Array(128), br = new Float32Array(128);
  for (let b = 0; b < n / 128; b++) {
    const pv = Object.assign({}, DEF, fn(b * 128 / SR));
    for (const k in DEF) P[k][0] = pv[k];
    v.process([], [[bl, br]], P); L.set(bl, b * 128); R.set(br, b * 128);
  }
  return { L, R };
}

export const tests = {
  'engine voice: fundamental tracks rpm/15 (V8 firing frequency) within 2%'() {
    for (const rpm of [1500, 3000, 5200, 7000, 8500]) {
      const r = render(() => ({ rpm }), 2.5), win = 16384, mag = AN.magSpectrum(r.L, SR, win), f0 = rpm / 15;
      const pk = AN.peakIn(mag, SR, win, f0 * 0.85, f0 * 1.15);
      assert.ok(Math.abs(pk.f - f0) / f0 < 0.02, `rpm ${rpm}: ${pk.f.toFixed(1)} Hz vs ${f0.toFixed(1)} Hz`);
      for (const h of [2, 3, 4]) assert.ok(AN.levelAt(mag, SR, win, pk.f * h, 0.02) > pk.mag * 0.03, `rpm ${rpm}: harmonic ${h} too weak`);
    }
  },
  'engine voice: finite, bounded output through rpm/throttle/skid/shift abuse'() {
    const r = render((t) => ({ rpm: 500 + 12000 * Math.abs(Math.sin(t * 3)), throttle: t % 0.5 < 0.25 ? 1 : 0, load: (t * 7) % 1, skid: (t * 2) % 1, dirt: t > 1 ? 1 : 0, speed: 90, shift: Math.floor(t * 4), pan: Math.sin(t * 5), delay: 0.1 + 0.05 * Math.sin(t * 9), drate: 0.3 * Math.cos(t * 9) }), 3);
    assert.ok(AN.allFinite(r.L) && AN.allFinite(r.R), 'non-finite sample');
    assert.ok(AN.peakAbs(r.L) < 4, 'unbounded peak ' + AN.peakAbs(r.L));
  },
  'engine voice: NaN/Infinity params are sanitised'() {
    const r = render((t) => ({ rpm: t > 0.5 ? NaN : 6000, throttle: NaN, load: Infinity, skid: NaN, speed: NaN, pan: NaN, lp: NaN, gain: NaN, delay: NaN }), 1.5);
    assert.ok(AN.allFinite(r.L) && AN.allFinite(r.R), 'NaN leaked into the output');
  },
  'engine voice: inactive voice is silent (and free)'() {
    const r = render(() => ({ active: 0 }), 0.5);
    assert.equal(AN.peakAbs(r.L), 0);
  },
  'engine voice: delay line shifts pitch (Doppler) - delay shrinking at 0.25 s/s plays 1.25x faster'() {
    const rate = -0.25;
    const r = render((t) => ({ rpm: 6000, delay: Math.max(0.05, 0.9 + rate * t), drate: rate }), 2.5);
    const pk = AN.peakIn(AN.magSpectrum(r.L, 24000, 16384), SR, 16384, 300, 700);   // 6000 rpm -> 400 Hz source
    assert.ok(Math.abs(pk.f / 400 - 1.25) < 0.04, `expected ~500 Hz, got ${pk.f.toFixed(1)} Hz`);
  },
  'GameAudio: public API never throws without AudioContext (node has none)': async () => {
    const g = new GameAudio();
    assert.equal(await g.start(), false);
    assert.equal(await g.start(), false);   // idempotent
    g.updateCar('a', { rpm: 5000, throttle: 1, load: 1, speed: 50, pos: { x: 0, y: 0, z: -5 }, vel: { x: 0, y: 0, z: 0 }, isPlayer: true, skid: 0, surface: 0 });
    g.updateCar('b', null); g.updateCar('c', { rpm: NaN, pos: { x: NaN } });
    g.update(0.016, { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 } });
    g.update(NaN); g.playSfx('impact-wall', { intensity: 1 }); g.playSfx('nope'); g.setCameraMode('hood'); g.setCameraMode('???');
    g.setMuted(true); g.setMuted(false); g.setVolumes({ master: 0.5, engine: 1, ambience: 0.5, sfx: 1 }); g.setVolumes(); g.setZone('infield'); g.removeCar('a'); g.removeCar('zzz'); g.dispose();
  },
};

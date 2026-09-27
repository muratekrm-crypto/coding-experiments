// Noise and modulation buffers. Generated once per AudioContext (deterministic seeds), looped by
// many AudioBufferSourceNodes at different offsets / rates. All loops are made seamless with an
// equal-power crossfade so no click is heard at the wrap point.
import { mulberry32 } from './dsp.js';

/** Target RMS of every noise buffer (so component gains are comparable across noise colours). */
export const NOISE_RMS = 0.25;

export function whiteNoise(n, seed = 1) {
  const rnd = mulberry32(seed);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = rnd() * 2 - 1;
  return a;
}

/** Pink (−3 dB/oct) noise, Paul Kellet's refined filter. */
export function pinkNoise(n, seed = 2) {
  const rnd = mulberry32(seed);
  const a = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = rnd() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    a[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
    b6 = w * 0.115926;
  }
  return removeDc(a);
}

/** Brown (−6 dB/oct) noise: leaky integrated white noise. */
export function brownNoise(n, seed = 3) {
  const rnd = mulberry32(seed);
  const a = new Float32Array(n);
  let last = 0;
  for (let i = 0; i < n; i++) {
    last = (last + 0.02 * (rnd() * 2 - 1)) / 1.02;
    a[i] = last;
  }
  return removeDc(a);
}

/**
 * Smooth random modulation signal in [-1, 1]: periodic Catmull-Rom spline through random points
 * (`pointsPerSec` of them). Perfectly loopable by construction.
 */
export function smoothRandom(n, sampleRate, pointsPerSec = 20, seed = 4) {
  const rnd = mulberry32(seed);
  const k = Math.max(4, Math.round((n / sampleRate) * pointsPerSec));
  const pts = new Float32Array(k);
  for (let i = 0; i < k; i++) pts[i] = rnd() * 2 - 1;
  const a = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const u = (i / n) * k;
    const j = Math.floor(u);
    const t = u - j;
    const p0 = pts[(j - 1 + k) % k];
    const p1 = pts[j % k];
    const p2 = pts[(j + 1) % k];
    const p3 = pts[(j + 2) % k];
    const t2 = t * t;
    const v = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t2 * t);
    a[i] = v;
    if (Math.abs(v) > peak) peak = Math.abs(v);
  }
  if (peak > 0) for (let i = 0; i < n; i++) a[i] /= peak;
  return a;
}

/**
 * Sparse crackle: Poisson-distributed short noise bursts with heavy-tailed amplitudes
 * (afterburner crackle, scrape grit, debris). Peak-normalised to 0.9.
 */
export function crackleNoise(n, sampleRate, ratePerSec = 55, seed = 5) {
  const rnd = mulberry32(seed);
  const a = new Float32Array(n);
  let t = 0;
  for (;;) {
    t += -Math.log(1 - rnd()) / ratePerSec;
    const start = Math.floor(t * sampleRate);
    if (start >= n) break;
    const amp = (rnd() < 0.5 ? -1 : 1) * rnd() ** 2.2;
    const len = Math.floor(sampleRate * (0.0008 + rnd() * 0.004));
    const tau = len / 3;
    for (let i = 0; i < len; i++) {
      const idx = (start + i) % n;
      a[idx] += amp * Math.exp(-i / tau) * (rnd() * 2 - 1);
    }
  }
  return normalizePeak(a, 0.9);
}

/** Short radio squelch click (a damped ~1.4 kHz ring over a noise transient). */
export function clickSample(sampleRate, seed = 6) {
  const rnd = mulberry32(seed);
  const n = Math.floor(sampleRate * 0.035);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    a[i] = Math.exp(-t / 0.004) * (0.7 * Math.sin(2 * Math.PI * 1400 * t) + 0.5 * (rnd() * 2 - 1)) + Math.exp(-t / 0.0006) * 0.6;
  }
  return normalizePeak(a, 0.9);
}

export function removeDc(a) {
  let m = 0;
  for (let i = 0; i < a.length; i++) m += a[i];
  m /= a.length || 1;
  for (let i = 0; i < a.length; i++) a[i] -= m;
  return a;
}

export function normalizePeak(a, peak = 1) {
  let p = 0;
  for (let i = 0; i < a.length; i++) p = Math.max(p, Math.abs(a[i]));
  if (p > 0) for (let i = 0; i < a.length; i++) a[i] *= peak / p;
  return a;
}

export function normalizeRms(a, target = NOISE_RMS) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * a[i];
  const r = Math.sqrt(s / (a.length || 1));
  if (r > 0) for (let i = 0; i < a.length; i++) a[i] *= target / r;
  return a;
}

/**
 * Makes `src` (length ≥ n + fade) loop seamlessly as a buffer of length n: the first `fade`
 * samples are an equal-power crossfade between src[i] and src[n + i].
 */
export function loopCrossfade(src, n, fade) {
  const out = new Float32Array(n);
  out.set(src.subarray(0, n));
  for (let i = 0; i < fade; i++) {
    const x = (i / fade) * (Math.PI / 2);
    out[i] = src[i] * Math.sin(x) + src[n + i] * Math.cos(x);
  }
  return out;
}

const banks = new WeakMap();
const mods = new WeakMap();

/** Sample rate the audio system asks for (and pre-computes its noise data at). */
export const PREFERRED_RATE = 48000;
const LFO_RATE = 3000; // low-rate buffers for modulation signals (< 50 Hz content)

/**
 * Noise data recipes (pure; Float32Array per sample rate, cached). Pre-computed in idle time
 * after init (see prewarmTasks) so creating the AudioContext on the first click costs ~nothing.
 */
const RECIPES = {
  white: (sr) => loopNoise(whiteNoise, sr, 2.0, 11),
  pink: (sr) => loopNoise(pinkNoise, sr, 3.0, 12),
  brown: (sr) => loopNoise(brownNoise, sr, 4.0, 13),
  crackle: (sr) => crackleNoise(Math.floor(sr * 2.5), sr, 55, 14),
  wander: () => smoothRandom(4000 * 8, 4000, 20, 15),
  fastMod: () => smoothRandom(LFO_RATE * 6, LFO_RATE, 30, 22),
  click: (sr) => clickSample(sr, 16),
};
const RECIPE_RATE = { wander: 4000, fastMod: LFO_RATE };
const dataCache = new Map();

function loopNoise(fn, sr, seconds, seed) {
  const fade = Math.floor(sr * 0.05);
  const n = Math.floor(sr * seconds);
  return normalizeRms(loopCrossfade(fn(n + fade, seed), n, fade));
}

/** Cached noise data for `name` at sample rate `sr`. */
export function noiseData(name, sr) {
  const rate = RECIPE_RATE[name] ?? sr;
  const key = `${name}@${rate}`;
  let d = dataCache.get(key);
  if (!d) {
    d = RECIPES[name](rate);
    dataCache.set(key, d);
  }
  return d;
}

/** Small independent jobs that pre-compute everything context-independent (run when idle). */
export function prewarmTasks(sr = PREFERRED_RATE) {
  return Object.keys(RECIPES).map((name) => () => noiseData(name, sr));
}

/**
 * Shared low-frequency modulators for one AudioContext (smooth random, about ±1):
 *   slow — ~0.05–0.7 Hz wander (gusts, surges): an oscillator playing a 20 s random periodic wave
 *   fast — ~1–15 Hz jitter / flutter / buffet: a looping low-rate smooth-random buffer
 * One source each feeds every voice that needs it (instead of a resampling source per effect);
 * they cost nothing while no awake component listens.
 */
export function getModulators(ac) {
  let m = mods.get(ac);
  if (m) return m;
  const rnd = mulberry32(23);
  const H = 14;
  const real = new Float32Array(H + 1);
  const imag = new Float32Array(H + 1);
  let norm = 0;
  for (let k = 1; k <= H; k++) {
    const a = (0.4 + 0.6 * rnd()) / Math.sqrt(k);
    const ph = rnd() * Math.PI * 2;
    real[k] = a * Math.sin(ph);
    imag[k] = a * Math.cos(ph);
    norm += a;
  }
  for (let k = 1; k <= H; k++) {
    real[k] /= norm * 0.55; // ≈ ±1 peaks for a random-phase sum
    imag[k] /= norm * 0.55;
  }
  const osc = ac.createOscillator();
  osc.setPeriodicWave(ac.createPeriodicWave(real, imag, { disableNormalization: true }));
  osc.frequency.value = 1 / 20;
  osc.start(ac.currentTime);
  const slow = ac.createGain();
  osc.connect(slow);
  const src = ac.createBufferSource();
  src.buffer = toBuffer(ac, noiseData('fastMod', ac.sampleRate), LFO_RATE);
  src.loop = true;
  src.start(ac.currentTime);
  const fast = ac.createGain();
  src.connect(fast);
  m = { slow, fast };
  mods.set(ac, m);
  return m;
}

function toBuffer(ac, data, sampleRate = ac.sampleRate) {
  const b = ac.createBuffer(1, data.length, sampleRate);
  b.copyToChannel(data, 0);
  return b;
}

/**
 * Shared buffers for one AudioContext: { white, pink, brown, crackle, wander, click }.
 * `wander` is a slow smooth-random signal (±1, ~20 control points/s at playbackRate 1) used for
 * AM/FM modulation; play it faster for jitter, slower for drift.
 */
export function getNoiseBank(ac) {
  let bank = banks.get(ac);
  if (bank) return bank;
  const sr = ac.sampleRate;
  const buf = (name) => toBuffer(ac, noiseData(name, sr), RECIPE_RATE[name] ?? sr);
  bank = {
    white: buf('white'),
    pink: buf('pink'),
    brown: buf('brown'),
    crackle: buf('crackle'),
    wander: buf('wander'),
    click: buf('click'),
  };
  banks.set(ac, bank);
  return bank;
}

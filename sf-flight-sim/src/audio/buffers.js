// Procedural source material: noise beds, piston firing cycles, afterburner crackle and the
// harmonic tables for PeriodicWaves. Generators are pure (Float32Array out, seeded) so Vitest can
// check them; toAudioBuffer() wraps them for a (Offline)AudioContext. Every looped buffer is
// seamless (no click at the wrap point).

/** Small fast seeded PRNG (mulberry32) → () => [0, 1). */
export function rng(seed = 1) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Approximately normal random numbers from a uniform PRNG. */
export function gauss(r) {
  return (r() + r() + r() + r() - 2) * 1.732;
}

/**
 * Makes a buffer loop seamlessly: generate N + F samples, then cross-fade the F-sample tail into
 * the head (equal power, the two parts are uncorrelated noise).
 */
export function loopable(src, n) {
  const f = src.length - n;
  const out = new Float32Array(n);
  out.set(src.subarray(0, n));
  for (let i = 0; i < f; i++) {
    const w = i / f;
    out[i] = src[i] * Math.sin((w * Math.PI) / 2) + src[n + i] * Math.cos((w * Math.PI) / 2);
  }
  return out;
}

function normalise(x, target = 0.9) {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  if (p > 0) for (let i = 0; i < x.length; i++) x[i] *= target / p;
  return x;
}

function removeDc(x) {
  let m = 0;
  for (let i = 0; i < x.length; i++) m += x[i];
  m /= x.length || 1;
  for (let i = 0; i < x.length; i++) x[i] -= m;
  return x;
}

/** Seamless white noise, uniform in [-1, 1]. */
export function whiteNoise(n, seed = 11) {
  const r = rng(seed);
  const x = new Float32Array(n); // white noise needs no seam treatment
  for (let i = 0; i < n; i++) x[i] = r() * 2 - 1;
  return x;
}

/** Seamless pink (-3 dB/oct) noise (Paul Kellet's refined filter), peak-normalised. */
export function pinkNoise(n, seed = 23) {
  const r = rng(seed);
  const f = Math.min(4096, n >> 3);
  const x = new Float32Array(n + f);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = -2048; i < n + f; i++) {
    const w = r() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    const v = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
    b6 = w * 0.115926;
    if (i >= 0) x[i] = v;
  }
  return normalise(removeDc(loopable(x, n)));
}

/** Seamless brown (-6 dB/oct, leaky-integrated) noise, peak-normalised. */
export function brownNoise(n, seed = 37) {
  const r = rng(seed);
  const f = Math.min(8192, n >> 2);
  const x = new Float32Array(n + f);
  let v = 0;
  for (let i = -4096; i < n + f; i++) {
    v = 0.996 * v + (r() * 2 - 1) * 0.06;
    if (i >= 0) x[i] = v;
  }
  return normalise(removeDc(loopable(x, n)));
}

/** Gamma-shaped pulse with peak 1 at t = tau (t, tau in samples). */
function gammaPulse(t, tau) {
  return t <= 0 ? 0 : (t / tau) * Math.exp(1 - t / tau);
}

/**
 * Piston engine firing cycles for a 4-cylinder 4-stroke at `rpm` (2 firings per revolution),
 * `cycles` complete engine cycles (4 firings each) so the loop wraps on a cycle boundary.
 * Per-cylinder amplitude/timing differences (scaled by `uneven`) give the lumpy, uneven pulse
 * train of a real flat-four; small random combustion variation keeps the loop from sounding static.
 * Returns { exc, env }: exc = zero-mean pressure pulses (feeds fixed exhaust/cowl resonators),
 * env = per-firing envelope (gates the exhaust rasp noise). Play back at rate rpmNow / rpm.
 */
export function pistonCycles({ sampleRate, rpm, cycles = 16, uneven = 1, seed = 7 }) {
  const r = rng(seed);
  const fireHz = rpm / 30;
  const firings = cycles * 4;
  const n = Math.round((firings / fireHz) * sampleRate);
  const interval = n / firings;
  const exc = new Float32Array(n);
  const env = new Float32Array(n);
  const cylAmp = [1.0, 0.82, 0.93, 0.74];
  const cylOff = [0, 0.04, -0.03, 0.055];
  const tau1 = 0.0006 * sampleRate;
  const tau2 = 0.003 * sampleRate;
  const tauN = 0.0015 * sampleRate;
  const tauA = 0.0006 * sampleRate; // ~1 ms rise: a pressure pulse, not a digital click
  const tauE = 0.0055 * sampleRate;
  const len = Math.ceil(0.03 * sampleRate);
  for (let k = 0; k < firings; k++) {
    const cyl = k % 4;
    let amp = (1 + (cylAmp[cyl] - 1) * uneven) * (1 + 0.07 * uneven * gauss(r));
    if (uneven > 0.6 && r() < 0.035) amp *= 0.5; // occasional lazy combustion at idle
    const t0 = k * interval + (cylOff[cyl] * uneven + 0.015 * uneven * (r() * 2 - 1)) * interval;
    const i0 = Math.floor(t0);
    const frac = t0 - i0;
    for (let i = 0; i < len; i++) {
      const t = i - frac;
      const p = gammaPulse(t, tau1) - 0.2 * gammaPulse(t, tau2); // ≈ zero net area
      const rise = t <= 0 ? 0 : 1 - Math.exp(-t / tauA); // ~1 ms: a pressure pulse, not a digital click
      const noise = (r() * 2 - 1) * 0.35 * rise * Math.exp(-Math.max(t, 0) / tauN);
      const e = rise * Math.exp(-t / tauE);
      const idx = (((i0 + i) % n) + n) % n; // wrap: the loop is seamless by construction
      exc[idx] += amp * (p + noise * (t > 0 ? 1 : 0));
      env[idx] += amp * e;
    }
  }
  removeDc(exc);
  normalise(exc, 0.9);
  normalise(env, 1);
  return { exc, env, fireHz, length: n };
}

/**
 * Smooth random control signal for amplitude modulation (buffet, rumble, rough ground): random
 * points at `pointsPerSec`, Catmull-Rom interpolated, wrapping seamlessly, peak 1 / RMS ≈ 0.45.
 * Playing it back at rate k scales its speed (≈ k × pointsPerSec / 2 Hz of wander).
 */
export function lfoNoise({ sampleRate, seconds = 6, pointsPerSec = 14, seed = 57 }) {
  const r = rng(seed);
  const m = Math.max(4, Math.round(seconds * pointsPerSec));
  const pts = new Float32Array(m);
  for (let i = 0; i < m; i++) pts[i] = r() * 2 - 1;
  const n = Math.round(seconds * sampleRate);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = (i / n) * m;
    const k = Math.floor(u);
    const t = u - k;
    const p0 = pts[(k - 1 + m) % m];
    const p1 = pts[k % m];
    const p2 = pts[(k + 1) % m];
    const p3 = pts[(k + 2) % m];
    x[i] = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  }
  return normalise(removeDc(x), 1);
}

/**
 * Afterburner / jet-mixing crackle: sparse shocklets (N-waves) with heavy-tailed amplitudes,
 * Poisson-distributed in time. Loops seamlessly (events wrap around).
 */
export function crackle({ sampleRate, seconds = 3, rate = 32, seed = 91 }) {
  const r = rng(seed);
  const n = Math.round(seconds * sampleRate);
  const x = new Float32Array(n);
  let t = 0;
  for (;;) {
    t += (-Math.log(1 - r()) / rate) * sampleRate;
    if (t >= n) break;
    const amp = Math.pow(r(), 2.6) * (r() < 0.5 ? 1 : -1);
    const dur = Math.max(4, (0.00025 + r() * 0.0011) * sampleRate);
    const i0 = Math.floor(t);
    // N-wave: jump to +a, ramp down to -a over dur, then a short exponential recovery to 0
    for (let i = 0; i < dur * 3; i++) {
      let v;
      if (i < dur) v = amp * (1 - (2 * i) / dur);
      else v = -amp * Math.exp(-(i - dur) / (dur * 0.35));
      x[(i0 + i) % n] += v;
    }
  }
  return normalise(removeDc(x), 0.95);
}

/**
 * Sum of exponentially decaying sines starting at sample i0 (helper for mechanical loops).
 * modes: [[freqHz, amp, tauSeconds], …]; wraps around n (seamless loops).
 */
function strike(x, i0, sampleRate, modes, r) {
  const n = x.length;
  for (const [f, a, tau] of modes) {
    const len = Math.ceil(7 * tau * sampleRate);
    const ph = r() * Math.PI * 2;
    const w = (2 * Math.PI * f) / sampleRate;
    const td = tau * sampleRate;
    const atk = 0.0008 * sampleRate;
    for (let i = 0; i < len; i++) x[(i0 + i) % n] += a * (1 - Math.exp(-i / atk)) * Math.exp(-i / td) * Math.sin(w * i + ph);
  }
}

/** Boeing overspeed clacker: ~8 hard clacks per second (1 s seamless loop). */
export function clackerLoop({ sampleRate, perSec = 8, seed = 13 }) {
  const r = rng(seed);
  const n = Math.round(sampleRate);
  const x = new Float32Array(n);
  for (let k = 0; k < perSec; k++) {
    const i0 = Math.round((k / perSec) * n);
    const v = 0.85 + 0.3 * r();
    strike(x, i0, sampleRate, [
      [1820, 0.9 * v, 0.018],
      [3650, 0.5 * v, 0.01],
      [690, 0.6 * v, 0.03],
      [5400, 0.25 * v, 0.006],
    ], r);
  }
  return normalise(removeDc(x), 0.9);
}

/** Stick shaker: eccentric-mass motor rattling the control column (~18 Hz), 1 s seamless loop. */
export function shakerLoop({ sampleRate, perSec = 18, seed = 17 }) {
  const r = rng(seed);
  const n = Math.round(sampleRate);
  const x = new Float32Array(n);
  for (let k = 0; k < perSec; k++) {
    const i0 = Math.round(((k + 0.08 * (r() - 0.5)) / perSec) * n + n) % n;
    const v = 0.8 + 0.4 * r();
    strike(x, i0, sampleRate, [
      [95, 1.0 * v, 0.02],
      [190, 0.5 * v, 0.012],
      [780 + 120 * r(), 0.35 * v, 0.008],
      [1650 + 300 * r(), 0.2 * v, 0.005],
    ], r);
  }
  return normalise(removeDc(x), 0.9);
}

/**
 * Fourier tables { real, imag } (Float32Array, index = harmonic) for PeriodicWave.
 *  kind 'prop'    — 2-blade prop blade-pass series: buzzy sawtooth-like roll-off
 *  kind 'buzzsaw' — fan shaft-order comb, irregular blade-to-blade amplitudes (seeded),
 *                   log-normal hump centred on order ~10
 *  kind 'motor'   — electric/hydraulic motor whine (odd-heavy)
 *  kind 'horn'    — reed stall-warning horn
 */
export function harmonicTable(kind, count = 64, seed = 5) {
  const r = rng(seed);
  const real = new Float32Array(count + 1);
  const imag = new Float32Array(count + 1);
  for (let k = 1; k <= count; k++) {
    let a = 0;
    let ph = 0;
    switch (kind) {
      case 'prop':
        a = 1 / Math.pow(k, 1.15);
        break;
      case 'buzzsaw': {
        const l = Math.log(k / 10);
        a = (0.2 + 0.8 * r()) * Math.exp(-(l * l) / (2 * 0.65 * 0.65)) + (k <= 2 ? 0.25 : 0);
        ph = r() * Math.PI * 2;
        break;
      }
      case 'motor':
        a = (k % 2 ? 1 : 0.35) / Math.pow(k, 0.9);
        break;
      case 'horn':
        a = (k % 2 ? 1 : 0.6) / Math.pow(k, 0.7) * (k > 14 ? 0.3 : 1);
        break;
      default:
        a = 1 / k;
    }
    real[k] = a * Math.sin(ph);
    imag[k] = a * Math.cos(ph);
  }
  return { real, imag };
}

/**
 * Copies Float32Array channels into an AudioBuffer. `sampleRate` may differ from the context's:
 * the browser resamples buffers on playback, so pre-generated material works at any context rate.
 */
export function toAudioBuffer(ac, channels, sampleRate = ac.sampleRate) {
  const buf = ac.createBuffer(channels.length, channels[0].length, sampleRate);
  channels.forEach((c, i) => buf.copyToChannel(c, i));
  return buf;
}

/** Rate at which the shared material is synthesised (independent of the AudioContext's rate). */
export const GEN_RATE = 48000;

/**
 * Every shared source buffer: key → () => { ch: Float32Array[] (channels), rpm? }. Pure, so they can
 * be generated off the main thread (bufferWorker.js) before the first user gesture.
 */
export const RECIPES = Object.freeze({
  // (generation order of the worker: the shared noise beds and the default aircraft's engine first —
  // the audio warm-up waits for them — then the rest)
  white: () => ({ ch: [whiteNoise(Math.round(GEN_RATE * 3.3))] }),
  pink: () => ({ ch: [pinkNoise(Math.round(GEN_RATE * 4.1))] }),
  brown: () => ({ ch: [brownNoise(Math.round(GEN_RATE * 5.3))] }),
  lfo: () => ({ ch: [lfoNoise({ sampleRate: GEN_RATE })] }),
  pistonIdle: () => {
    const c = pistonCycles({ sampleRate: GEN_RATE, rpm: 800, cycles: 12, uneven: 1, seed: 3 });
    return { ch: [c.exc, c.env], rpm: 800 };
  },
  pistonPower: () => {
    const c = pistonCycles({ sampleRate: GEN_RATE, rpm: 2400, cycles: 24, uneven: 0.45, seed: 4 });
    return { ch: [c.exc, c.env], rpm: 2400 };
  },
  crackle: () => ({ ch: [crackle({ sampleRate: GEN_RATE, seconds: 3.7 })] }),
  clacker: () => ({ ch: [clackerLoop({ sampleRate: GEN_RATE })] }),
  shaker: () => ({ ch: [shakerLoop({ sampleRate: GEN_RATE })] }),
});

const RAW = new Map();
/** Raw material for a recipe key: pre-generated (worker) or generated now (fallback). */
export function rawData(key) {
  let r = RAW.get(key);
  if (!r) {
    r = RECIPES[key]();
    RAW.set(key, r);
  }
  return r;
}
/** Stores worker-generated material. */
export function primeRaw(key, data) {
  if (!RAW.has(key) && data?.ch?.length) RAW.set(key, data);
}
/** Keys not generated yet. */
export function missingRaw() {
  return Object.keys(RECIPES).filter((k) => !RAW.has(k));
}

let pregenPending = false;
/**
 * true when using the material for `key` now costs no main-thread synthesis: it is ready, or no
 * worker is (still) producing it (then rawData() generates it on the spot — the fallback). While
 * the worker is busy, callers that can wait (the warm-up) should try again a frame later instead
 * of synthesizing the same buffer again on the main thread (~0.1 s each on a slow machine).
 */
export function rawAvailable(key) {
  return RAW.has(key) || !pregenPending || !(key in RECIPES);
}

let pregen = null;
/**
 * Generates all material in a module Web Worker (no main-thread cost; ~0.1–0.3 s of CPU). Safe to
 * call repeatedly; resolves when done (or immediately where workers are unavailable — the bank
 * then falls back to generating on first use).
 */
export function pregenerate() {
  if (pregen) return pregen;
  pregen = new Promise((resolve) => {
    const keys = missingRaw();
    if (!keys.length || typeof Worker === 'undefined') return resolve(false);
    let w;
    try {
      w = new Worker(new URL('./bufferWorker.js', import.meta.url), { type: 'module' });
    } catch {
      return resolve(false);
    }
    pregenPending = true;
    let watchdog = 0;
    const done = (ok) => {
      clearTimeout(watchdog);
      pregenPending = false;
      w.terminate();
      resolve(ok);
    };
    // a worker that never answers must not stall the warm-up forever
    watchdog = setTimeout(() => done(false), 15000);
    w.onmessage = (e) => {
      if (e.data?.key) primeRaw(e.data.key, e.data.data);
      if (e.data?.done) done(true);
    };
    w.onerror = () => done(false);
    w.postMessage({ keys });
  });
  return pregen;
}

/**
 * Lazily-built shared buffers & waves for one audio context (built once, reused by every voice).
 */
export function createBank(ac) {
  const cache = new Map();
  const get = (key, make) => {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  };
  const buf = (key) =>
    get(key, () => {
      const r = rawData(key);
      const b = toAudioBuffer(ac, r.ch, GEN_RATE);
      return r.rpm ? { buffer: b, rpm: r.rpm } : b;
    });
  return {
    white: () => buf('white'),
    pink: () => buf('pink'),
    brown: () => buf('brown'),
    clacker: () => buf('clacker'),
    shaker: () => buf('shaker'),
    lfo: () => buf('lfo'),
    crackle: () => buf('crackle'),
    pistonIdle: () => buf('pistonIdle'),
    pistonPower: () => buf('pistonPower'),
    wave: (kind, count = 64, seed = 5) =>
      get(`wave:${kind}:${count}:${seed}`, () => {
        const { real, imag } = harmonicTable(kind, count, seed);
        return ac.createPeriodicWave(real, imag, { disableNormalization: false });
      }),
  };
}

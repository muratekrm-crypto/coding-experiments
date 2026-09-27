// Custom oscillator waveforms (PeriodicWave). Each waveform is defined either as a function of the
// cycle phase t ∈ [0, 1) (converted to Fourier coefficients with an FFT) or directly by its
// harmonic amplitudes. Coefficients are pure data (testable in Node) and computed once; the
// PeriodicWave objects are created once per AudioContext.
//
// All waves use disableNormalization with an AC peak of 1, so levels are predictable. For
// envelope waves used as amplitude modulators, `mean` is the DC offset that makes
// (osc + mean) equal to the original non-negative shape (PeriodicWave drops the DC term).
import { fft, mulberry32 } from './dsp.js';

/** Alpha-function pulse: 0 for u ≤ 0, rises to 1 at u = w, decays exponentially after. */
export function alphaPulse(u, w) {
  if (u <= 0) return 0;
  const x = u / w;
  return x > 60 ? 0 : x * Math.exp(1 - x);
}

const wrap01 = (u) => u - Math.floor(u);

/**
 * Exhaust pressure over one 4-stroke cycle (= 2 crank revolutions) of an N-cylinder engine:
 * one blow-down pulse per cylinder with a negative rebound (exhaust tuning). Slightly different
 * amplitudes and timing per cylinder give the characteristic uneven "lope".
 */
export function pistonCycleFn({ amps, offsets, width, rebound = 0.45 }) {
  const n = amps.length;
  return (t) => {
    let y = 0;
    for (let i = 0; i < n; i++) {
      const u = wrap01(t - (i / n + offsets[i]));
      y += amps[i] * (alphaPulse(u, width) - rebound * alphaPulse(u - 2.2 * width, 1.8 * width));
    }
    return y;
  };
}

/** Non-negative pulse train envelope (for amplitude modulation). */
export function pulseEnvelopeFn(amps, width, offsets = amps.map(() => 0)) {
  const n = amps.length;
  return (t) => {
    let y = 0;
    for (let i = 0; i < n; i++) y += amps[i] * alphaPulse(wrap01(t - (i / n + offsets[i])), width);
    return y;
  };
}

/**
 * Fourier coefficients (PeriodicWave convention: x(t) = Σ real[k]cos(2πkt) + imag[k]sin(2πkt))
 * of fn over one cycle, AC part normalised to peak 1.
 * @returns {{real: Float32Array, imag: Float32Array, mean: number}}
 */
export function waveCoefficients(fn, harmonics, n = 8192) {
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) {
    re[i] = fn(i / n);
    mean += re[i];
  }
  mean /= n;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    re[i] -= mean;
    peak = Math.max(peak, Math.abs(re[i]));
  }
  peak = peak || 1;
  for (let i = 0; i < n; i++) re[i] /= peak;
  fft(re, im);
  const h = Math.min(harmonics, n / 2 - 1);
  const real = new Float32Array(h + 1);
  const imag = new Float32Array(h + 1);
  for (let k = 1; k <= h; k++) {
    real[k] = (2 / n) * re[k];
    imag[k] = (-2 / n) * im[k];
  }
  return { real, imag, mean: mean / peak };
}

/** Coefficients from harmonic amplitudes/phases (sine phase 0), normalised to peak 1. */
export function harmonicCoefficients(amps, phases = []) {
  const h = amps.length;
  const real = new Float32Array(h + 1);
  const imag = new Float32Array(h + 1);
  for (let k = 1; k <= h; k++) {
    const a = amps[k - 1];
    const p = phases[k - 1] ?? 0;
    real[k] = a * Math.sin(p);
    imag[k] = a * Math.cos(p);
  }
  const peak = evalPeak(real, imag);
  for (let k = 1; k <= h; k++) {
    real[k] /= peak;
    imag[k] /= peak;
  }
  return { real, imag, mean: 0 };
}

/** Evaluates a coefficient set at phase t (for tests / peak normalisation). */
export function evalWave(real, imag, t) {
  let y = 0;
  for (let k = 1; k < real.length; k++) {
    const a = 2 * Math.PI * k * t;
    y += real[k] * Math.cos(a) + imag[k] * Math.sin(a);
  }
  return y;
}

function evalPeak(real, imag, n = 2048) {
  let p = 0;
  for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(evalWave(real, imag, i / n)));
  return p || 1;
}

function buzzsawAmps() {
  // Supersonic fan-tip "buzzsaw": many engine-order tones at multiples of the N1 shaft rate with
  // irregular amplitudes (blade-to-blade differences), concentrated around EO 8–25.
  const rnd = mulberry32(737);
  const amps = [];
  const phases = [];
  for (let k = 1; k <= 72; k++) {
    const bump = Math.exp(-((Math.log(k / 13) ** 2) / (2 * 0.6 ** 2)));
    amps.push((0.3 + 0.7 * rnd()) * bump + (k === 24 ? 0.25 : 0));
    phases.push(rnd() * Math.PI * 2);
  }
  return harmonicCoefficients(amps, phases);
}

/** Waveform definitions. `build()` returns coefficients (cached in `coefficients`). */
export const WAVE_DEFS = {
  // C172 exhaust, idle: sharp isolated pulses, strong cylinder-to-cylinder variation.
  pistonIdle: {
    build: () =>
      waveCoefficients(pistonCycleFn({ amps: [1, 0.7, 0.88, 0.62], offsets: [0, 0.012, -0.008, 0.009], width: 0.016 }), 1024),
  },
  // C172 exhaust, power: broader, fuller pulses, more even firing.
  pistonPower: {
    build: () =>
      waveCoefficients(pistonCycleFn({ amps: [1, 0.86, 0.95, 0.8], offsets: [0, 0.007, -0.004, 0.005], width: 0.027 }), 1024),
  },
  // Firing envelope (one lobe per cylinder) that gates the combustion rasp noise.
  pistonEnv: { build: () => waveCoefficients(pulseEnvelopeFn([1, 0.82, 0.95, 0.78], 0.045, [0, 0.011, -0.007, 0.008]), 48) },
  // Propeller blade-pass: buzzy harmonic series (runs at the blade-pass frequency).
  prop: {
    build: () =>
      harmonicCoefficients(
        Array.from({ length: 40 }, (_, i) => (i + 1) ** -1.15 * ((i + 1) % 2 ? 1 : 0.75)),
        Array.from({ length: 40 }, (_, i) => (i % 3) * 0.4),
      ),
  },
  // Fan blade-pass tone: mostly sine with a little 2nd/3rd harmonic.
  fan: { build: () => harmonicCoefficients([1, 0.22, 0.07], [0, 0.3, 1.1]) },
  buzzsaw: { build: buzzsawAmps },
  // Pneumatic reed stall horn.
  reed: {
    build: () => harmonicCoefficients([1, 0.62, 0.5, 0.34, 0.28, 0.2, 0.15, 0.1, 0.08, 0.05, 0.04, 0.03], [0, 0.2, 0.1, 0.4, 0.3, 0.2]),
  },
  // Stick shaker: eccentric-motor rattle, two knocks per revolution with a short ring.
  shaker: {
    build: () =>
      waveCoefficients((t) => {
        const ring = (u) => alphaPulse(u, 0.03) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 7 * u));
        return ring(t) + 0.65 * ring(wrap01(t - 0.5));
      }, 96),
  },
  // Overspeed clacker: one hard click per cycle.
  clacker: { build: () => waveCoefficients((t) => alphaPulse(t, 0.003) - 0.6 * alphaPulse(t - 0.009, 0.005), 600) },
  // Runway centre-line light / joint thump envelope (non-negative, one lobe per cycle).
  thumpEnv: { build: () => waveCoefficients((t) => alphaPulse(t, 0.03), 64) },
};

const wavesByContext = new WeakMap();

/** One job per waveform: compute its coefficients ahead of time (idle time after init). */
export function prewarmWaveTasks() {
  return Object.keys(WAVE_DEFS).map((name) => () => getCoefficients(name));
}

/** Coefficients for a named wave (computed once). */
export function getCoefficients(name) {
  const def = WAVE_DEFS[name];
  if (!def.coefficients) def.coefficients = def.build();
  return def.coefficients;
}

/**
 * PeriodicWaves for one AudioContext: { [name]: PeriodicWave, means: { [name]: number } }.
 */
export function getWaveBank(ac) {
  let bank = wavesByContext.get(ac);
  if (bank) return bank;
  bank = { means: {} };
  for (const name of Object.keys(WAVE_DEFS)) {
    const c = getCoefficients(name);
    bank[name] = ac.createPeriodicWave(c.real, c.imag, { disableNormalization: true });
    bank.means[name] = c.mean;
  }
  wavesByContext.set(ac, bank);
  return bank;
}

/** tanh soft-clip transfer curve for a WaveShaperNode (odd-symmetric, unity at ±1). */
export function softClipCurve(k = 2.5, n = 2049) {
  const c = new Float32Array(n);
  const norm = Math.tanh(k);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(k * x) / norm;
  }
  return c;
}

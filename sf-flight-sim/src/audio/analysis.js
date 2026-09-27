// Signal analysis used by the offline render checks (browser) and unit tests (Node):
// levels, clipping / NaN detection, averaged power spectra, peak frequency, band energy.
import { fft } from './dsp.js';

/** Root-mean-square of x[start, end). */
export function rms(x, start = 0, end = x.length) {
  let s = 0;
  for (let i = start; i < end; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, end - start));
}

/** Largest absolute sample value. */
export function peakAbs(x) {
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > p) p = a;
  }
  return p;
}

/** Number of NaN / ±Infinity samples. */
export function countNonFinite(x) {
  let n = 0;
  for (let i = 0; i < x.length; i++) if (!Number.isFinite(x[i])) n++;
  return n;
}

/** Largest sample-to-sample jump |x[i] - x[i-1]| (discontinuity / click indicator). */
export function maxAbsStep(x, start = 1, end = x.length) {
  let m = 0;
  for (let i = Math.max(1, start); i < end; i++) {
    const d = Math.abs(x[i] - x[i - 1]);
    if (d > m) m = d;
  }
  return m;
}

/** RMS per consecutive window of `windowSec` seconds. */
export function envelope(x, sampleRate, windowSec = 0.01) {
  const w = Math.max(1, Math.round(sampleRate * windowSec));
  const n = Math.floor(x.length / w);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = rms(x, i * w, (i + 1) * w);
  return out;
}

/**
 * Welch-averaged power spectrum (Hann window, 50 % overlap).
 * @returns {{power: Float64Array, binHz: number, sampleRate: number, size: number}}
 */
export function powerSpectrum(x, sampleRate, { size = 16384, start = 0, end = x.length } = {}) {
  const win = new Float64Array(size);
  for (let i = 0; i < size; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
  const power = new Float64Array(size / 2 + 1);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  let segments = 0;
  for (let off = start; off + size <= end; off += size / 2) {
    for (let i = 0; i < size; i++) {
      re[i] = x[off + i] * win[i];
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 0; k <= size / 2; k++) power[k] += re[k] * re[k] + im[k] * im[k];
    segments++;
  }
  if (segments) for (let k = 0; k < power.length; k++) power[k] /= segments;
  return { power, binHz: sampleRate / size, sampleRate, size };
}

/** Frequency (Hz, parabolic-interpolated) of the strongest bin within [fMin, fMax]. */
export function peakFrequency(spec, fMin, fMax) {
  const { power, binHz } = spec;
  const k0 = Math.max(1, Math.floor(fMin / binHz));
  const k1 = Math.min(power.length - 2, Math.ceil(fMax / binHz));
  let best = k0;
  for (let k = k0; k <= k1; k++) if (power[k] > power[best]) best = k;
  const a = Math.log(power[best - 1] + 1e-30);
  const b = Math.log(power[best] + 1e-30);
  const c = Math.log(power[best + 1] + 1e-30);
  const den = a - 2 * b + c;
  const delta = den !== 0 ? (0.5 * (a - c)) / den : 0;
  return { hz: (best + Math.max(-0.5, Math.min(0.5, delta))) * binHz, power: power[best] };
}

/** Strongest power within ±halfWidthHz of `hz`. */
export function powerAt(spec, hz, halfWidthHz = spec.binHz * 2) {
  const { power, binHz } = spec;
  const k0 = Math.max(0, Math.floor((hz - halfWidthHz) / binHz));
  const k1 = Math.min(power.length - 1, Math.ceil((hz + halfWidthHz) / binHz));
  let m = 0;
  for (let k = k0; k <= k1; k++) if (power[k] > m) m = power[k];
  return m;
}

/** Summed power in [f0, f1]. */
export function bandPower(spec, f0, f1) {
  const { power, binHz } = spec;
  const k0 = Math.max(0, Math.floor(f0 / binHz));
  const k1 = Math.min(power.length - 1, Math.ceil(f1 / binHz));
  let s = 0;
  for (let k = k0; k <= k1; k++) s += power[k];
  return s;
}

/** Power-weighted mean frequency within [f0, f1]. */
export function spectralCentroid(spec, f0 = 20, f1 = spec.sampleRate / 2) {
  const { power, binHz } = spec;
  const k0 = Math.max(1, Math.floor(f0 / binHz));
  const k1 = Math.min(power.length - 1, Math.ceil(f1 / binHz));
  let s = 0;
  let w = 0;
  for (let k = k0; k <= k1; k++) {
    s += power[k] * k * binHz;
    w += power[k];
  }
  return w > 0 ? s / w : 0;
}

/**
 * Tonality within [f0, f1]: strongest bin over the median bin (dB). Noise ≈ 10–15 dB, clear
 * tonal lines (fan tones, buzzsaw) ≫ 20 dB.
 */
export function peakToMedianDb(spec, f0, f1) {
  const { power, binHz } = spec;
  const k0 = Math.max(1, Math.floor(f0 / binHz));
  const k1 = Math.min(power.length - 1, Math.ceil(f1 / binHz));
  const band = Array.from(power.subarray(k0, k1 + 1)).sort((a, b) => a - b);
  const median = band[Math.floor(band.length / 2)];
  return 10 * Math.log10((band[band.length - 1] + 1e-30) / (median + 1e-30));
}

/** IEC 61672 A-weighting as a power factor at frequency f (Hz). */
export function aWeight(f) {
  const f2 = f * f;
  const ra = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
  return ra * ra * 10 ** 0.2; // +2.0 dB normalisation (1 kHz → 0 dB)
}

/**
 * A-weighted level (dB re full-scale sine RMS² for the given window) from a power spectrum —
 * compares perceived loudness of sounds with very different spectra (sub-bass vs whine).
 */
export function aWeightedDb(spec) {
  const { power, binHz, size } = spec;
  let s = 0;
  for (let k = 1; k < power.length; k++) s += power[k] * aWeight(k * binHz);
  // Hann window power normalisation: Σw² = 3N/8; one-sided spectrum ×2; RMS² = 2·Σ|X|²/(N·Σw²)
  const rms2 = (2 * s) / (size * ((3 * size) / 8));
  return 10 * Math.log10(rms2 + 1e-30);
}

/** Ratio in dB between two powers (safe for zeros). */
export const powerRatioDb = (a, b) => 10 * Math.log10((a + 1e-30) / (b + 1e-30));

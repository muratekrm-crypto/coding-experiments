// Signal analysis helpers (pure, no WebAudio): used by the offline render checks in the browser
// (sandbox/audio.*) and by Vitest. Everything works on plain Float32Array/Array sample buffers.

/** Root-mean-square level of x[start, end). */
export function rms(x, start = 0, end = x.length) {
  let s = 0;
  const a = Math.max(0, start | 0);
  const b = Math.min(x.length, end | 0);
  for (let i = a; i < b; i++) s += x[i] * x[i];
  return b > a ? Math.sqrt(s / (b - a)) : 0;
}

/** Absolute peak of x[start, end). */
export function peak(x, start = 0, end = x.length) {
  let p = 0;
  for (let i = Math.max(0, start | 0); i < Math.min(x.length, end | 0); i++) {
    const v = Math.abs(x[i]);
    if (v > p) p = v;
  }
  return p;
}

/** Number of non-finite samples (NaN / ±Infinity). */
export function countNonFinite(x) {
  let n = 0;
  for (let i = 0; i < x.length; i++) if (!Number.isFinite(x[i])) n++;
  return n;
}

/** Linear amplitude -> dBFS (floored at -200). */
export const toDb = (a) => (a > 1e-10 ? 20 * Math.log10(a) : -200);

/**
 * Largest sample-to-sample step |x[n] - x[n-1]| relative to the RMS of the first difference.
 * A click/pop shows up as a step many times larger than the typical difference.
 */
export function clickScore(x, start = 1, end = x.length) {
  let maxStep = 0;
  let s = 0;
  let n = 0;
  for (let i = Math.max(1, start | 0); i < Math.min(x.length, end | 0); i++) {
    const d = Math.abs(x[i] - x[i - 1]);
    if (d > maxStep) maxStep = d;
    s += d * d;
    n++;
  }
  const dr = n ? Math.sqrt(s / n) : 0;
  return { maxStep, diffRms: dr, ratio: dr > 1e-9 ? maxStep / dr : 0 };
}

/** In-place iterative radix-2 complex FFT (re, im length = power of two). */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      const half = len >> 1;
      for (let k = 0; k < half; k++) {
        const a = i + k;
        const b = a + half;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/**
 * Averaged power spectrum (Welch, Hann window, 50 % overlap) of x[start, end).
 * Returns { power: Float64Array(n/2), binHz }. power is mean |X|^2 (window-normalised).
 */
export function powerSpectrum(x, sampleRate, { n = 8192, start = 0, end = x.length } = {}) {
  const half = n >> 1;
  const power = new Float64Array(half);
  const win = new Float64Array(n);
  let wsum = 0;
  for (let i = 0; i < n; i++) {
    win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    wsum += win[i] * win[i];
  }
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  let segs = 0;
  for (let s = Math.max(0, start); s + n <= Math.min(end, x.length); s += half) {
    for (let i = 0; i < n; i++) {
      re[i] = x[s + i] * win[i];
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 0; k < half; k++) power[k] += (re[k] * re[k] + im[k] * im[k]) / wsum;
    segs++;
  }
  if (segs) for (let k = 0; k < half; k++) power[k] /= segs;
  return { power, binHz: sampleRate / n, segments: segs };
}

/** Frequency (Hz) of the strongest bin in [fMin, fMax], refined by parabolic interpolation. */
export function dominantFrequency(spec, fMin = 20, fMax = 20000) {
  const { power, binHz } = spec;
  const k0 = Math.max(1, Math.ceil(fMin / binHz));
  const k1 = Math.min(power.length - 2, Math.floor(fMax / binHz));
  let best = k0;
  for (let k = k0; k <= k1; k++) if (power[k] > power[best]) best = k;
  const a = Math.log(power[best - 1] + 1e-30);
  const b = Math.log(power[best] + 1e-30);
  const c = Math.log(power[best + 1] + 1e-30);
  const den = a - 2 * b + c;
  const off = Math.abs(den) > 1e-12 ? (0.5 * (a - c)) / den : 0;
  return (best + Math.max(-0.5, Math.min(0.5, off))) * binHz;
}

/** Summed power in [f1, f2] Hz. */
export function bandPower(spec, f1, f2) {
  const { power, binHz } = spec;
  let s = 0;
  for (let k = Math.max(0, Math.floor(f1 / binHz)); k <= Math.min(power.length - 1, Math.ceil(f2 / binHz)); k++) s += power[k];
  return s;
}

/** Power-weighted mean frequency in [f1, f2] Hz (spectral centroid — "brightness"). */
export function spectralCentroid(spec, f1 = 20, f2 = 20000) {
  const { power, binHz } = spec;
  let s = 0;
  let w = 0;
  for (let k = Math.max(1, Math.floor(f1 / binHz)); k <= Math.min(power.length - 1, Math.ceil(f2 / binHz)); k++) {
    s += power[k] * k * binHz;
    w += power[k];
  }
  return w > 0 ? s / w : 0;
}

/**
 * Tone prominence (dB): peak power within ±tolHz of f versus the median power in the
 * surrounding band [f - span, f + span] (excluding the tolerance window).
 */
export function toneProminence(spec, f, { tolHz = 6, spanHz = 150 } = {}) {
  const { power, binHz } = spec;
  const kc = Math.round(f / binHz);
  const kt = Math.max(1, Math.round(tolHz / binHz));
  const ks = Math.max(kt + 2, Math.round(spanHz / binHz));
  let pk = 0;
  for (let k = kc - kt; k <= kc + kt; k++) if (k > 0 && k < power.length && power[k] > pk) pk = power[k];
  const around = [];
  for (let k = kc - ks; k <= kc + ks; k++) {
    if (k <= 0 || k >= power.length || Math.abs(k - kc) <= kt) continue;
    around.push(power[k]);
  }
  around.sort((a, b) => a - b);
  const med = around.length ? around[around.length >> 1] : 1e-30;
  return 10 * Math.log10((pk + 1e-30) / (med + 1e-30));
}

/**
 * How strongly the spectrum is a harmonic comb of f0 within [fLo, fHi]: fraction of the band's
 * power that lies within ±tol·f0 of the harmonics k·f0 (white noise scores ≈ 2·tol·… ≈ 0.1–0.2).
 */
export function harmonicity(spec, f0, { fLo = f0 * 0.5, fHi = f0 * 12, tol = 0.06 } = {}) {
  const { power, binHz } = spec;
  let on = 0;
  let all = 0;
  for (let k = Math.max(1, Math.floor(fLo / binHz)); k <= Math.min(power.length - 1, Math.ceil(fHi / binHz)); k++) {
    const f = k * binHz;
    const h = f / f0;
    const d = Math.abs(h - Math.round(h));
    all += power[k];
    if (Math.round(h) >= 1 && d <= tol) on += power[k];
  }
  return all > 0 ? on / all : 0;
}

/** RMS envelope in blocks of `block` samples (for decay/onset checks and plots). */
export function envelope(x, block = 1024) {
  const out = new Float32Array(Math.ceil(x.length / block));
  for (let i = 0; i < out.length; i++) out[i] = rms(x, i * block, (i + 1) * block);
  return out;
}

/** Peak-normalised autocorrelation period estimate (s) of x[start,end) in [minP, maxP] seconds. */
export function periodEstimate(x, sampleRate, minP, maxP, start = 0, end = x.length) {
  const a = Math.max(0, start);
  const b = Math.min(x.length, end);
  const lo = Math.max(1, Math.floor(minP * sampleRate));
  const hi = Math.min(b - a - 1, Math.ceil(maxP * sampleRate));
  let best = lo;
  let bestV = -Infinity;
  for (let lag = lo; lag <= hi; lag++) {
    let s = 0;
    for (let i = a; i + lag < b; i++) s += x[i] * x[i + lag];
    s /= b - a - lag;
    if (s > bestV) {
      bestV = s;
      best = lag;
    }
  }
  return best / sampleRate;
}

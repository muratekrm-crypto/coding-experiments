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

/**
 * Short-time spectrum (dB) for spectrograms: `cols` frames evenly spread over x, each an n-point
 * Hann-windowed FFT. Returns { cols, bins, binHz, hopS, db: Float32Array(cols × n/2) } (row-major
 * by column).
 */
export function stft(x, sampleRate, { n = 2048, cols = 800 } = {}) {
  const half = n >> 1;
  const usable = Math.max(1, x.length - n);
  const c = Math.max(1, Math.min(cols, Math.floor(usable / 64)));
  const db = new Float32Array(c * half);
  const win = new Float64Array(n);
  let wsum = 0;
  for (let i = 0; i < n; i++) {
    win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    wsum += win[i];
  }
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let k = 0; k < c; k++) {
    const s = Math.floor((k / c) * usable);
    for (let i = 0; i < n; i++) {
      re[i] = (x[s + i] ?? 0) * win[i];
      im[i] = 0;
    }
    fft(re, im);
    for (let b = 0; b < half; b++) {
      const mag = (2 * Math.hypot(re[b], im[b])) / wsum; // sine amplitude
      db[k * half + b] = 20 * Math.log10(mag + 1e-9);
    }
  }
  return { cols: c, bins: half, binHz: sampleRate / n, hopS: usable / c / sampleRate, db };
}

/**
 * Click / pop detector (LPC residual, as used in audio restoration): per block, an order-`order`
 * linear predictor is fitted to the block's own spectrum; a discontinuity is unpredictable and
 * shows up as an isolated spike in the prediction residual. Score = max |residual| / robust RMS
 * of the residual (median-based, so the spike doesn't hide itself). Gaussian-like residuals score
 * ~4–6; a step that is audible over the local signal scores » 10. Returns { score, at }.
 * Blocks that are partly digital silence (a sound starting from, or ending in, exact zeros) are
 * skipped: there the robust floor is meaningless and the score depends only on where the onset
 * falls in the block — onsets and cuts are judged by maxRiseDb / maxDropDb instead.
 */
export function localClickScore(x, start = 0, end = x.length, { order = 16, block = 2048 } = {}) {
  const a0 = Math.max(order, start | 0);
  const b0 = Math.min(x.length, end | 0);
  let best = 0;
  let at = a0;
  const r = new Float64Array(order + 1);
  const a = new Float64Array(order + 1);
  const tmp = new Float64Array(order + 1);
  const e = new Float64Array(block);
  const absE = new Float64Array(block);
  for (let s0 = a0; s0 + block <= b0; s0 += block >> 1) {
    let zeros = 0;
    for (let i = 0; i < block; i++) if (Math.abs(x[s0 + i]) < 1e-9) zeros++;
    if (zeros > block * 0.05) continue; // (partly) digital silence: see above
    // autocorrelation (Hann-windowed) of the block
    for (let k = 0; k <= order; k++) {
      let acc = 0;
      for (let i = k; i < block; i++) {
        const w1 = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (block - 1));
        const w2 = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - k)) / (block - 1));
        acc += x[s0 + i] * w1 * x[s0 + i - k] * w2;
      }
      r[k] = acc;
    }
    if (r[0] < 1e-10) continue; // silence
    r[0] *= 1 + 1e-6; // white-noise correction for stability
    // Levinson–Durbin
    a.fill(0);
    a[0] = 1;
    let err = r[0];
    for (let m = 1; m <= order; m++) {
      let acc = r[m];
      for (let k = 1; k < m; k++) acc += a[k] * r[m - k];
      const kk = -acc / err;
      tmp.set(a);
      for (let k = 1; k < m; k++) a[k] = tmp[k] + kk * tmp[m - k];
      a[m] = kk;
      err *= 1 - kk * kk;
      if (err <= 0) break;
    }
    let peak = 0;
    let pi = 0;
    let ss = 0;
    for (let i = 0; i < block; i++) {
      let v = x[s0 + i];
      for (let k = 1; k <= order; k++) v += a[k] * x[s0 + i - k];
      e[i] = v;
      ss += v * v;
      absE[i] = Math.abs(v);
      if (absE[i] > peak) {
        peak = absE[i];
        pi = i;
      }
    }
    if (peak < 2e-4) continue; // inaudible
    const sorted = absE.slice().sort();
    // median-based (a lone spike can't hide itself), floored by the plain RMS so that a block that
    // is half silence (a sound starting) isn't judged against a zero median
    const robust = Math.max(sorted[block >> 1] * 1.4826, 0.7 * Math.sqrt(ss / block), 1e-6);
    const score = peak / robust;
    if (score > best) {
      best = score;
      at = s0 + pi;
    }
  }
  return { score: best, at };
}

/** 2nd-order Butterworth high-pass (RBJ biquad) of x[start, end) → new Float32Array. */
export function highpass(x, sampleRate, fc, start = 0, end = x.length) {
  const w0 = (2 * Math.PI * fc) / sampleRate;
  const cs = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * Math.SQRT1_2);
  const a0 = 1 + alpha;
  const b0 = (1 + cs) / 2 / a0;
  const b1 = -(1 + cs) / a0;
  const b2 = b0;
  const a1 = (-2 * cs) / a0;
  const a2 = (1 - alpha) / a0;
  const a = Math.max(0, start | 0);
  const b = Math.min(x.length, end | 0);
  const y = new Float32Array(Math.max(0, b - a));
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = a; i < b; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i - a] = v;
  }
  return y;
}

/**
 * Transition click check: a click/pop is a broadband discontinuity, so it shows up as a peak in
 * the signal high-passed at `fc` (default 10 kHz). Returns the ratio (dB) of the largest |hp|
 * sample inside [t0, t1] to the largest one in the steady reference windows `refs`
 * ([[a, b], …], seconds). A fade/cut done right stays ≤ ~0–2 dB; an audible click is ≫ 6 dB.
 */
export function hfSpikeDb(x, sampleRate, t0, t1, refs, { fc = 10000 } = {}) {
  const maxAbs = (a, b) => {
    const pre = Math.round(0.02 * sampleRate);
    const s = Math.max(0, Math.round(a * sampleRate) - pre);
    const y = highpass(x, sampleRate, fc, s, Math.round(b * sampleRate));
    let m = 0;
    for (let i = pre; i < y.length; i++) m = Math.max(m, Math.abs(y[i]));
    return m;
  };
  const inside = maxAbs(t0, t1);
  let ref = 0;
  for (const [a, b] of refs) ref = Math.max(ref, maxAbs(a, b));
  return 20 * Math.log10((inside + 1e-12) / (ref + 1e-12));
}

/**
 * Abrupt-cut detector: the steepest DROP of the 2 ms peak envelope over 4 ms (dB), counting only
 * drops that start within `withinDb` of the reference level (the loudest frame in `refs`).
 * Smooth fades (τ ≈ 7 ms) drop ~5 dB per 4 ms; a hard cut drops ≫ 15 dB.
 */
export function maxDropDb(x, sampleRate, t0, t1, refs, { withinDb = 20 } = {}) {
  const n = Math.round(0.002 * sampleRate);
  const env = (a, b) => {
    const out = [];
    for (let i = Math.round(a * sampleRate); i + n <= Math.min(x.length, Math.round(b * sampleRate)); i += n) {
      let m = 0;
      for (let k = i; k < i + n; k++) m = Math.max(m, Math.abs(x[k]));
      out.push(20 * Math.log10(m + 1e-9));
    }
    return out;
  };
  let ref = -200;
  for (const [a, b] of refs) for (const v of env(a, b)) ref = Math.max(ref, v);
  const e = env(t0, t1);
  let worst = 0;
  for (let i = 2; i < e.length; i++) {
    if (e[i - 2] < ref - withinDb) continue;
    worst = Math.max(worst, e[i - 2] - e[i]);
  }
  return worst;
}

/**
 * Abrupt-onset detector (the mirror of maxDropDb): the steepest RISE of the 2 ms peak envelope over
 * 4 ms (dB), counting only rises that END within `withinDb` of the reference level (the loudest
 * frame in `refs` — the steady state after the transition) and measured from no lower than
 * `floorDb` below it, so the first blocks of any fade-in from silence count for what they are.
 * A smooth fade-in (τ ≥ ~30 ms) rises a few dB per 4 ms; a sound switched on at once ≫ 30 dB.
 */
export function maxRiseDb(x, sampleRate, t0, t1, refs, { withinDb = 10, floorDb = 60 } = {}) {
  const n = Math.round(0.002 * sampleRate);
  const env = (a, b) => {
    const out = [];
    for (let i = Math.round(a * sampleRate); i + n <= Math.min(x.length, Math.round(b * sampleRate)); i += n) {
      let m = 0;
      for (let k = i; k < i + n; k++) m = Math.max(m, Math.abs(x[k]));
      out.push(20 * Math.log10(m + 1e-9));
    }
    return out;
  };
  let ref = -200;
  for (const [a, b] of refs) for (const v of env(a, b)) ref = Math.max(ref, v);
  const e = env(t0, t1);
  let worst = 0;
  for (let i = 2; i < e.length; i++) {
    if (e[i] < ref - withinDb) continue;
    worst = Math.max(worst, e[i] - Math.max(e[i - 2], ref - floorDb));
  }
  return worst;
}

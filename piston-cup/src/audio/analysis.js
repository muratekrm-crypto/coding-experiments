// Pure-JS signal analysis helpers (FFT, STFT, pitch tracking, click detection, WAV encoding).
// Used by the audio dev page / node tests only - NOT imported by GameAudio, so it never ends up in the game bundle.

/** In-place radix-2 complex FFT. re/im: Float64Array of power-of-two length. */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
}

const winCache = new Map();
export function hann(n) {
  let w = winCache.get(n);
  if (!w) { w = new Float64Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); winCache.set(n, w); }
  return w;
}

/** Magnitude spectrum (n/2+1 bins) of x[start..start+n), Hann windowed, scaled so a full-scale sine reads ~1.0. */
export function magSpectrum(x, start, n) {
  const re = new Float64Array(n), im = new Float64Array(n), w = hann(n);
  let ws = 0;
  for (let i = 0; i < n; i++) { const v = (x[start + i] || 0) * w[i]; re[i] = v; ws += w[i]; }
  fft(re, im);
  const out = new Float64Array(n / 2 + 1), sc = 2 / ws;
  for (let k = 0; k <= n / 2; k++) out[k] = Math.hypot(re[k], im[k]) * sc;
  return out;
}

/** Short-time spectra. Returns {frames: Float32Array[], n, hop, sr, binHz, times}. */
export function stft(x, sr, n = 4096, hop = 1024, from = 0, to = x.length) {
  const frames = [], times = [];
  for (let s = from; s + n <= to; s += hop) {
    const m = magSpectrum(x, s, n);
    frames.push(Float32Array.from(m));
    times.push((s + n / 2) / sr);
  }
  return { frames, n, hop, sr, binHz: sr / n, times };
}

/** Parabolic-interpolated spectral peak (Hz, magnitude) in [fLo,fHi]. */
export function peakIn(mag, sr, n, fLo, fHi) {
  const bh = sr / n;
  let k0 = Math.max(1, Math.floor(fLo / bh)), k1 = Math.min(mag.length - 2, Math.ceil(fHi / bh)), best = k0;
  for (let k = k0; k <= k1; k++) if (mag[k] > mag[best]) best = k;
  const a = Math.log(mag[best - 1] + 1e-12), b = Math.log(mag[best] + 1e-12), c = Math.log(mag[best + 1] + 1e-12);
  const d = a - 2 * b + c;
  const off = d !== 0 ? 0.5 * (a - c) / d : 0;
  return { f: (best + off) * bh, mag: mag[best] };
}

/** Magnitude (linear) of the spectral peak near f (+-tolRel). */
export function levelAt(mag, sr, n, f, tolRel = 0.03) {
  return peakIn(mag, sr, n, f * (1 - tolRel), f * (1 + tolRel)).mag;
}

/** Median of the spectrum magnitudes in [fLo,fHi] (noise-floor estimate). */
export function floorIn(mag, sr, n, fLo, fHi) {
  const bh = sr / n, a = [];
  for (let k = Math.floor(fLo / bh); k <= Math.ceil(fHi / bh) && k < mag.length; k++) a.push(mag[k]);
  a.sort((p, q) => p - q);
  return a.length ? a[a.length >> 1] : 0;
}

export function rms(x, from = 0, to = x.length) {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, to - from));
}
export function peakAbs(x, from = 0, to = x.length) {
  let p = 0;
  for (let i = from; i < to; i++) { const v = Math.abs(x[i]); if (v > p) p = v; }
  return p;
}
export const db = (v) => 20 * Math.log10(Math.max(1e-12, v));
export function allFinite(x) { for (let i = 0; i < x.length; i++) if (!Number.isFinite(x[i])) return false; return true; }

/** Largest |x[n]-x[n-1]| (absolute) over the range. */
export function maxStep(x, from = 1, to = x.length) {
  let m = 0;
  for (let i = Math.max(1, from); i < to; i++) { const d = Math.abs(x[i] - x[i - 1]); if (d > m) m = d; }
  return m;
}

/**
 * Click detector: ratio of |first difference| to the local RMS of the first difference (window +-w samples).
 * Stationary noise-like signals give ~4-6; an isolated discontinuity gives >> 12. Returns {ratio, at}.
 */
export function clickRatio(x, from = 0, to = x.length, w = 96, minAbs = 1e-3) {
  let worst = 0, at = -1;
  const n = to - from;
  if (n < 4 * w) return { ratio: 0, at: -1 };
  // running sum of d^2
  const d2 = new Float64Array(n);
  for (let i = 1; i < n; i++) { const d = x[from + i] - x[from + i - 1]; d2[i] = d * d; }
  let acc = 0;
  for (let i = 0; i < 2 * w && i < n; i++) acc += d2[i];
  for (let i = w; i < n - w; i++) {
    // window [i-w, i+w) excluding the sample itself
    const loc = Math.sqrt(Math.max(0, acc - d2[i]) / (2 * w - 1));
    const d = Math.sqrt(d2[i]);
    if (d > minAbs) { const r = d / (loc + 1e-9); if (r > worst) { worst = r; at = from + i; } }
    acc += d2[Math.min(n - 1, i + w)] - d2[i - w];
  }
  return { ratio: worst, at };
}

/** Band energy (RMS of linear magnitudes) between fLo..fHi from a magSpectrum. */
export function bandRms(mag, sr, n, fLo, fHi) {
  const bh = sr / n; let s = 0, c = 0;
  for (let k = Math.max(1, Math.floor(fLo / bh)); k <= Math.min(mag.length - 1, Math.ceil(fHi / bh)); k++) { s += mag[k] * mag[k]; c++; }
  return Math.sqrt(s / Math.max(1, c));
}

export function spectralCentroid(mag, sr, n, fLo = 20, fHi = 12000) {
  const bh = sr / n; let a = 0, b = 0;
  for (let k = Math.floor(fLo / bh); k <= Math.min(mag.length - 1, Math.ceil(fHi / bh)); k++) { a += k * bh * mag[k]; b += mag[k]; }
  return b > 0 ? a / b : 0;
}

/** Encode 16-bit PCM WAV. chans: Float32Array[] (1 or 2). Returns Uint8Array. */
export function wavEncode16(chans, sr) {
  const nch = chans.length, len = chans[0].length, bytes = len * nch * 2;
  const buf = new ArrayBuffer(44 + bytes), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nch, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * nch * 2, true); v.setUint16(32, nch * 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, bytes, true);
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < nch; c++) {
      const s = Math.max(-1, Math.min(1, chans[c][i]));
      v.setInt16(o, s < 0 ? s * 32768 : s * 32767, true); o += 2;
    }
  }
  return new Uint8Array(buf);
}

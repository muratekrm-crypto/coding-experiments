// Small sound toolbox for building the sound files. Mono Float32Arrays at 44.1 kHz in, the same out. No dependencies.
export const SR = 44100, TAU = Math.PI * 2;
export const rng = (s = 1) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rr = (r, a, b) => a + (b - a) * r(), dB = (d) => 10 ** (d / 20);

/** RBJ biquad. 'bp' has 0 dB at the peak; fc may be a function of the sample index. */
export function biquad(x, type, fc, Q = .707) {
  const y = new Float32Array(x.length); let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0; const dyn = typeof fc === 'function';
  const set = (f) => { const w = TAU * clamp(f, 20, SR * .45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al;
    if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; } else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * c / a0; a2 = (1 - al) / a0; };
  set(dyn ? fc(0) : fc);
  for (let i = 0; i < x.length; i++) { if (dyn && !(i & 31)) set(fc(i)); const o = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = o; y[i] = o; }
  return y;
}
export const hp = (x, f) => biquad(biquad(x, 'hp', f, .54), 'hp', f, 1.31), lp = (x, f) => biquad(biquad(x, 'lp', f, .54), 'lp', f, 1.31); // 24 dB per octave
export const noise = (n, r) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = r() * 2 - 1; return o; };
export const add = (dst, src, at = 0, g = 1) => { const o = Math.round(at * SR); for (let i = 0; i < src.length && i + o < dst.length; i++) if (i + o >= 0) dst[i + o] += src[i] * g; return dst; };
export const env = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; };
export const peak = (x) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; };
export const scale = (x, g) => { for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
export const norm = (x, p = .9) => scale(x, p / (peak(x) || 1));
export const sat = (x, k = 1.5) => { const d = Math.tanh(k); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / d; return x; };
/** Leaves everything below `knee` alone and bends the rest so that nothing passes `top`. */
export const softClip = (x, knee, top) => { for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > knee) x[i] = Math.sign(x[i]) * (knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); } return x; };
/** Decaying partials: [Hz, gain, T60 s]. */
export function modes(sec, list, r = null, detune = 0, phase = 0) { const o = buf(sec); for (const [f0, g, t60] of list) { const w = TAU * f0 * (1 + (r ? (r() * 2 - 1) * detune : 0)) / SR, k = Math.exp(-6.908 / (t60 * SR)); let a = g, p = phase * r?.() || 0; for (let i = 0; i < o.length; i++) { o[i] += a * Math.sin(p); p += w; a *= k; } } return o; }
/** Short burst of coloured noise, peak 1. */
export function burst(ms, fc, Q, r) { const n = noise(Math.ceil((ms / 1000 + .012 + 3 / fc * Q) * SR), r), d = ms / 1000; env(n, t => t < d ? (1 - t / d) ** 2 : 0); return norm(biquad(n, 'bp', fc, Q), 1); }
/** Plays faster or slower (pitch goes with it). */
export function speed(x, k) { const o = new Float32Array(Math.floor(x.length / k)); for (let i = 0; i < o.length; i++) { const p = i * k, j = Math.floor(p), f = p - j, a = x[j - 1] ?? 0, b = x[j] ?? 0, c = x[j + 1] ?? 0, d = x[j + 2] ?? 0; o[i] = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); } return o; }
export const reverse = (x) => Float32Array.from(x).reverse();
/** Layers: [sound, at seconds, gain]. */
export function mix(...parts) { const o = new Float32Array(Math.max(...parts.map(([x, at = 0]) => x.length + Math.round(at * SR)))); for (const [x, at = 0, g = 1] of parts) add(o, x, at, g); return o; }

/** An endless texture: grains from several stretches laid round a circle, so that the end runs into the beginning without a seam. */
export function circle(srcs, { sec = 4, grain = .16, over = 4, seed = 1, wobble = .25 } = {}) {
  const r = rng(seed), n = Math.round(sec * SR), o = new Float32Array(n), g = Math.round(grain * SR), hop = g / over, count = Math.round(n / hop);
  for (let k = 0; k < count; k++) {
    const s = srcs[Math.floor(r() * srcs.length)], from = Math.floor(r() * Math.max(1, s.length - g)), at = Math.round(k * n / count + (r() - .5) * hop), a = 1 - wobble + 2 * wobble * r();
    let e = 0; for (let i = 0; i < g; i++) e += (s[from + i] ?? 0) ** 2; const lev = a / Math.sqrt(e / g + 1e-7); // every grain equally loud, then a little uneven
    for (let i = 0; i < g; i++) o[((at + i) % n + n) % n] += (s[from + i] ?? 0) * lev * Math.sin(Math.PI * i / g) ** 2;
  }
  return norm(o);
}
/** Runs a filter over an endless sound so that the seam stays closed. */
export const around = (x, fn) => { const n = x.length, two = new Float32Array(2 * n); two.set(x); two.set(x, n); return fn(two).slice(n); };
/** A long recording made endless: the last `x` seconds fade into the first. */
export function endless(s, x = 1.5) { const k = Math.round(x * SR), n = s.length - k, o = s.slice(0, n); for (let i = 0; i < k; i++) { const u = i / k * Math.PI / 2; o[i] = s[i] * Math.sin(u) + s[n + i] * Math.cos(u); } return o; }

/** K-weighting of ITU-R BS.1770, worked out for this sample rate. */
export function kWeight(x, sr = SR) {
  const run = (x, b, a) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  let K = Math.tan(Math.PI * 1681.974450955533 / sr), Q = .7071752369554196; const Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** .4996667741545416; let a0 = 1 + K / Q + K * K;
  const y = run(x, [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]);
  K = Math.tan(Math.PI * 38.13547087602444 / sr); Q = .5003270373238773; a0 = 1 + K / Q + K * K;
  return run(y, [1, -2, 1], [2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]);
}
/** Loudness in LUFS of the loudest stretch of `win` seconds; a shorter sound is filled up with silence. win = 0: the whole. */
export function loudness(x, win = .2, sr = SR) {
  const y = kWeight(x, sr), w = win ? Math.round(win * sr) : y.length; let s = 0, m = 0;
  for (let i = 0; i < y.length; i++) { s += y[i] * y[i]; if (i >= w) s -= y[i - w] * y[i - w]; if (s > m) m = s; }
  return -.691 + 10 * Math.log10((win ? m : s) / w + 1e-12);
}

/** Centre of the spectrum in Hz and the share of energy between two frequencies. Plain DFT through filters would be too coarse, so: radix-2 FFT. */
export function spectrum(x, sr = SR) {
  let N = 1; while (N < x.length) N <<= 1; N = Math.min(N, 65536); const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < Math.min(N, x.length); i++) re[i] = x[i];
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let l = 2; l <= N; l <<= 1) { const a = -TAU / l; for (let i = 0; i < N; i += l) for (let k = 0; k < l / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + l / 2, xr = re[q] * c - im[q] * s, xi = re[q] * s + im[q] * c; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; } }
  const P = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) P[i] = re[i] ** 2 + im[i] ** 2;
  const f = (i) => i * sr / N; let e = 0, c = 0; for (let i = 1; i < N / 2; i++) if (f(i) > 50) { e += P[i]; c += P[i] * f(i); }
  return { centre: c / (e || 1), share: (lo, hi) => { let s = 0; for (let i = 1; i < N / 2; i++) if (f(i) >= lo && f(i) < hi) s += P[i]; return s / (e || 1); }, P, hz: sr / N };
}

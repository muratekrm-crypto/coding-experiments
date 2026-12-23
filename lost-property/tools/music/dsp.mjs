// What the instruments need beyond the common toolbox: a Fourier transform, a comb that keeps partials and lowers what lies between them, pitch, tuning.
import { SR, TAU, biquad, clamp } from '../audio/dsp.mjs';
export * from '../audio/dsp.mjs';

/** Radix-2, in place. */
export function fft(re, im, back = false) {
  const N = re.length; for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let l = 2; l <= N; l <<= 1) { const a = (back ? 1 : -1) * TAU / l, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < N; i += l) { let c = 1, s = 0; for (let k = 0; k < l / 2; k++) { const p = i + k, q = p + l / 2, xr = re[q] * c - im[q] * s, xi = re[q] * s + im[q] * c; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; const t = c * wr - s * wi; s = c * wi + s * wr; c = t; } } }
  if (back) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
}
/** Magnitudes of one stretch, Hann window. */
export function magnitudes(x, at = 0, N = 32768) { const re = new Float64Array(N), im = new Float64Array(N), n = Math.min(N, x.length - at); for (let i = 0; i < n; i++) re[i] = x[at + i] * (.5 - .5 * Math.cos(TAU * i / n)); fft(re, im); const m = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) m[i] = Math.hypot(re[i], im[i]) / (n / 4); return m; }
/** Highest bin near f, refined between the bins: [Hz, height]. */
export function peakNear(m, f, w = .02, N = m.length * 2) { const h = SR / N; let a = Math.max(1, Math.floor(f * (1 - w) / h)), b = Math.min(m.length - 2, Math.ceil(f * (1 + w) / h)), k = a; for (let i = a; i <= b; i++) if (m[i] > m[k]) k = i; const l = Math.log(m[k - 1] + 1e-15), c = Math.log(m[k] + 1e-15), r = Math.log(m[k + 1] + 1e-15), d = .5 * (l - r) / (l - 2 * c + r || 1); return [(k + clamp(d, -.5, .5)) * h, m[k]]; }
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12), semis = (f) => 69 + 12 * Math.log2(f / 440);

/** Partials of a string or an air column that lie near k·f0·√(1+Bk²): [[Hz, height]]. The stretch B is searched. */
export function partials(x, f0, { at = 2000, count = 24, N = 32768 } = {}) {
  const m = magnitudes(x, at, N); let best = [0, -1]; for (let B = 0; B < .0016; B += .00002) { let s = 0; for (let k = 1; k <= count; k++) { const f = f0 * k * Math.sqrt(1 + B * k * k); if (f > 9000) break; s += Math.sqrt(peakNear(m, f, .003, N)[1]); } if (s > best[1]) best = [B, s]; }
  const B = best[0], out = []; for (let k = 1; k <= count; k++) { const f = f0 * k * Math.sqrt(1 + B * k * k); if (f > SR * .42) break; out.push(peakNear(m, f, .006, N)); } return { B, list: out };
}
/**
 * Keeps narrow bands round the partials and lowers everything else to `floor`; the first `open` seconds stay as they are, because the noise of hammer, finger and tongue is there.
 * width in Hz to each side, grows a little with the frequency.
 */
export function comb(x, freqs, { floor = .25, open = .07, close = .12, width = 24, top = SR / 2 } = {}) {
  const N = 4096, H = N / 4, w = Float64Array.from({ length: N }, (_, i) => Math.sqrt(.5 - .5 * Math.cos(TAU * i / N))), g = new Float64Array(N / 2 + 1).fill(floor), h = SR / N;
  for (const f of freqs) { const s = width + f * .004; for (let i = Math.max(0, Math.floor((f - 3 * s) / h)); i <= Math.min(N / 2, Math.ceil((f + 3 * s) / h)); i++) { const d = Math.max(0, Math.abs(i * h - f) - s) / s; g[i] = Math.max(g[i], floor + (1 - floor) * Math.exp(-d * d * 2)); } }
  for (let i = 0; i <= N / 2; i++) if (i * h > top) g[i] *= Math.exp(-(i * h - top) / 800);
  const y = new Float32Array(x.length); for (let a = -N; a < x.length; a += H) {
    const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[a + i] ?? 0) * w[i]; fft(re, im);
    const t = (a + N / 2) / SR, u = clamp((t - open) / close, 0, 1); for (let i = 0; i <= N / 2; i++) { const k = 1 + (g[i] - 1) * u; re[i] *= k; im[i] *= k; if (i && i < N / 2) { re[N - i] *= k; im[N - i] *= k; } }
    fft(re, im, true); for (let i = 0; i < N; i++) if (a + i >= 0 && a + i < y.length) y[a + i] += re[i] * w[i] / 2;
  } return y;
}
/** Plays faster or slower through a windowed sinc, so that nothing folds back. */
export function resample(x, k) {
  const L = 16, n = Math.floor(x.length / k), y = new Float32Array(n), c = Math.min(1, 1 / k); for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p); let s = 0; for (let q = j - L + 1; q <= j + L; q++) { if (q < 0 || q >= x.length) continue; const d = p - q, a = Math.PI * d * c, z = d / L; s += x[q] * (Math.abs(a) < 1e-6 ? 1 : Math.sin(a) / a) * c * (.5 + .5 * Math.cos(Math.PI * z)); } y[i] = s; } return y;
}
/** Smooth level, one value per ms. */
export function envelope(x, ms = 8) { const w = Math.round(ms * SR / 1000), hop = Math.round(SR / 1000), o = []; let s = 0; const p = new Float64Array(x.length + 1); for (let i = 0; i < x.length; i++) p[i + 1] = p[i] + x[i] * x[i]; for (let i = 0; i < x.length; i += hop) { const a = Math.max(0, i - (w >> 1)), b = Math.min(x.length, i + (w >> 1)); s = Math.sqrt((p[b] - p[a]) / (b - a)); o.push(s); } return o; }
/** One-pole low pass with a cutoff that may change; softer than a biquad, like cloth. */
export function cloth(x, fc) { const y = new Float32Array(x.length); let z = 0, a = 0; for (let i = 0; i < x.length; i++) { if (!(i & 31)) a = 1 - Math.exp(-TAU * clamp(typeof fc === 'function' ? fc(i / SR) : fc, 20, SR * .45) / SR); z += a * (x[i] - z); y[i] = z; } return y; }
/** RBJ shelf and bell in dB. */
export function eq(x, type, f, db, Q = .8) { const A = 10 ** (db / 40), w = TAU * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * Q), r = 2 * Math.sqrt(A) * al; let b;
  if (type === 'bell') b = [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A]; else { const s = type === 'high' ? -1 : 1; b = [A * ((A + 1) - s * (A - 1) * c + r), s * 2 * A * ((A - 1) - s * (A + 1) * c), A * ((A + 1) - s * (A - 1) * c - r), (A + 1) + s * (A - 1) * c + r, -s * 2 * ((A - 1) + s * (A + 1) * c), (A + 1) + s * (A - 1) * c - r]; }
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = (b[0] * x[i] + b[1] * x1 + b[2] * x2 - b[4] * y1 - b[5] * y2) / b[3]; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
/** Time a partial needs to fall by 60 dB, from a straight line through its level. */
export function t60(x, f, from = .1, to = 2) { const Q = Math.max(8, f / 25), y = biquad(biquad(x, 'bp', f, Q), 'bp', f, Q), e = envelope(y, 60), a = Math.round(from * 1000), b = Math.min(e.length - 30, Math.round(to * 1000)); let n = 0, st = 0, sy = 0, stt = 0, sty = 0; for (let i = a; i < b; i += 10) { const v = 20 * Math.log10(e[i] + 1e-9), t = i / 1000; n++; st += t; sy += v; stt += t * t; sty += t * v; } const k = (n * sty - st * sy) / (n * stt - st * st); return -60 / k; }

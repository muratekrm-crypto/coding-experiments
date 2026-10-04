// Procedural crowd: a dense murmur bed (loop) plus cheer and gasp one-shots.
// Built from many short "syllables" (glottal pulse train -> two vowel formants) over a band-limited noise roar.
import { mulberry32, Res, Biquad, makeLoop, fadeOut } from './dsp.js';

const TAU = Math.PI * 2;
const yieldNow = () => new Promise((r) => setTimeout(r, 0));

/** Add one voiced syllable into stereo buffers (wraps around the buffer end when `wrap`). */
function addSyllable(L, R, sr, rnd, t0, dur, f0a, f0b, amp, f1, f2, pan, wrap, env) {
  const n = L.length, ns = Math.floor(dur * sr), s0 = Math.floor(t0 * sr);
  const r1 = new Res().set(f1, 7, sr), r2 = new Res().set(f2, 9, sr);
  const gl = Math.cos((pan * 0.5 + 0.5) * Math.PI / 2), gr = Math.sin((pan * 0.5 + 0.5) * Math.PI / 2);
  let ph = rnd(), lp = 0, vib = rnd() * 6.28;
  const vr = 4.5 + 2.5 * rnd();
  for (let i = 0; i < ns; i++) {
    const u = i / ns;
    const f0 = (f0a + (f0b - f0a) * u) * (1 + 0.012 * Math.sin(vib)); vib += TAU * vr / sr;
    ph += f0 / sr;
    let e = 0;
    if (ph >= 1) { ph -= 1; e = 1; }
    lp += 0.4 * (e - lp);
    const x = r1.p(lp) + r2.p(lp) * 0.55 + (rnd() - 0.5) * 0.012;
    const a = amp * (env ? env(u) : Math.sin(Math.PI * Math.min(1, u * 1.0)) ** 0.7);
    let k = s0 + i; if (k >= n) { if (!wrap) break; k -= n; }
    L[k] += x * a * gl; R[k] += x * a * gr;
  }
}

/** Dense crowd bed. Returns {L, R, sr}. Async (yields to the event loop between batches). */
export async function genCrowdBed(sr = 16000, secs = 14, seed = 11) {
  const rnd = mulberry32(seed), n = Math.floor(sr * secs), xf = Math.floor(sr * 0.5);
  let L, R;
  // roar bed: pink-ish noise, band-limited, slowly modulated; made n+xf long and cross-faded into a seamless loop
  for (let c = 0; c < 2; c++) {
    const X = new Float32Array(n + xf);
    const hp = new Biquad().set('hp', 140, 0.7, sr), lp = new Biquad().set('lp', 3600, 0.7, sr), f1 = new Res().set(620, 1.1, sr), f2 = new Res().set(1700, 1.4, sr);
    let b0 = 0, b1 = 0, b2 = 0, p1 = rnd() * 6.28, p2 = rnd() * 6.28, p3 = rnd() * 6.28;
    for (let i = 0; i < n + xf; i++) {
      const w = rnd() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.12; b2 = 0.85 * b2 + w * 0.4;
      const pink = b0 + b1 + b2 + w * 0.2;
      const t = i / sr;
      const am = 1 + 0.16 * Math.sin(TAU * 0.11 * t + p1) + 0.12 * Math.sin(TAU * 0.29 * t + p2) + 0.07 * Math.sin(TAU * 0.71 * t + p3);
      X[i] = (lp.p(hp.p(pink)) * 0.45 + f1.p(w) * 0.25 + f2.p(w) * 0.12) * am;
    }
    const loop = makeLoop(X, xf);
    if (c) R = loop; else L = loop;
  }
  // voiced syllables wrap around the loop end, so the seam stays seamless
  const K = Math.floor(secs * 52);
  for (let k = 0; k < K; k++) {
    const female = rnd() < 0.38;
    const f0 = female ? 175 + 90 * rnd() : 90 + 55 * rnd();
    const dur = 0.2 + 0.5 * rnd() * rnd();
    const amp = 0.012 * Math.pow(6, rnd());
    const vow = [[730, 1090], [570, 840], [300, 2290], [440, 1020], [660, 1720], [520, 1190], [350, 800]][Math.floor(rnd() * 7)];
    addSyllable(L, R, sr, rnd, rnd() * secs, dur, f0 * (0.95 + 0.1 * rnd()), f0 * (0.9 + 0.2 * rnd()), amp, vow[0] * (0.92 + 0.16 * rnd()), vow[1] * (0.92 + 0.16 * rnd()), rnd() * 2 - 1, true, null);
    if (k % 60 === 59) await yieldNow();
  }
  // normalise to a fixed RMS
  let s = 0; for (let i = 0; i < n; i++) s += L[i] * L[i] + R[i] * R[i];
  const g = 0.1 / Math.sqrt(s / (2 * n) + 1e-12);
  for (let i = 0; i < n; i++) { L[i] *= g; R[i] *= g; }
  return { L, R, sr };
}

/** Roaring cheer (stereo, ~4 s): swelling open vowels over rising applause crackle. */
export async function genCheer(sr = 22050, seed = 21) {
  const rnd = mulberry32(seed), secs = 4.2, n = Math.floor(sr * secs);
  const L = new Float32Array(n), R = new Float32Array(n);
  const K = 190;
  for (let k = 0; k < K; k++) {
    const t0 = 0.9 * rnd() * rnd() + 0.05 * rnd(), dur = 0.9 + 1.9 * rnd();
    const female = rnd() < 0.4, f0 = female ? 200 + 120 * rnd() : 100 + 70 * rnd();
    const vow = rnd() < 0.7 ? [700 + 80 * rnd(), 1100 + 100 * rnd()] : [450 + 60 * rnd(), 900 + 150 * rnd()];
    addSyllable(L, R, sr, rnd, t0, dur, f0, f0 * (1.12 + 0.18 * rnd()), 0.028 * Math.pow(3, rnd()), vow[0], vow[1], rnd() * 2 - 1, false, (u) => Math.pow(Math.sin(Math.PI * Math.pow(u, 0.55)), 1.2));
    if (k % 40 === 39) await yieldNow();
  }
  // roar + applause crackle
  const hp = new Biquad().set('hp', 2400, 0.7, sr), bp = new Biquad().set('bp', 900, 0.8, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr, w = rnd() * 2 - 1;
    const roar = bp.p(w) * 0.5 * Math.sin(Math.PI * Math.min(1, t / 3.8)) ** 1.3;
    const rate = 120 + 700 * Math.min(1, Math.max(0, (t - 0.6) / 1.5));
    const clap = (rnd() < rate / sr) ? (rnd() * 2 - 1) * 1.4 : 0;
    const c = hp.p(clap + w * 0.05) * 0.5 * Math.min(1, t / 1.0) * Math.exp(-Math.max(0, t - 2.0) / 1.0);
    L[i] += roar + c * (0.8 + 0.4 * rnd()); R[i] += roar * 0.95 + c * (0.8 + 0.4 * rnd());
  }
  const g = (t) => Math.min(1, t / 0.28) * (t < 1.7 ? 1 : Math.exp(-(t - 1.7) / 0.95));
  for (let i = 0; i < n; i++) { const e = g(i / sr); L[i] *= e; R[i] *= e; }
  fadeOut(L, Math.floor(sr * 0.5)); fadeOut(R, Math.floor(sr * 0.5));
  let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i]));
  const k = 0.85 / (m || 1); for (let i = 0; i < n; i++) { L[i] *= k; R[i] *= k; }
  return { L, R, sr };
}

/** Sharp collective inhale ("ooooh!"): rising breath noise followed by a short vocal murmur. */
export async function genGasp(sr = 22050, seed = 31) {
  const rnd = mulberry32(seed), secs = 1.9, n = Math.floor(sr * secs);
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let c = 0; c < 2; c++) {
    const X = c ? R : L, bp = new Biquad(), bp2 = new Biquad();
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      if (i % 24 === 0) { const f = 650 + 2300 * Math.min(1, t / 0.55); bp.set('bp', f, 0.9, sr); bp2.set('bp', f * 1.9, 1.3, sr); }
      const w = rnd() * 2 - 1;
      const e = t < 0.52 ? Math.pow(t / 0.52, 1.6) : Math.exp(-(t - 0.52) / 0.12);
      X[i] += (bp.p(w) + 0.4 * bp2.p(w)) * e * 0.8;
    }
  }
  for (let k = 0; k < 70; k++) {
    const t0 = 0.28 + 0.45 * rnd(), dur = 0.35 + 0.8 * rnd(), f0 = rnd() < 0.4 ? 190 + 70 * rnd() : 105 + 50 * rnd();
    addSyllable(L, R, sr, rnd, t0, dur, f0 * 0.95, f0 * 1.18, 0.03 * Math.pow(3, rnd()), 420 + 120 * rnd(), 900 + 200 * rnd(), rnd() * 2 - 1, false, (u) => Math.exp(-u * 2.4) * Math.min(1, u * 9));
  }
  fadeOut(L, Math.floor(sr * 0.5)); fadeOut(R, Math.floor(sr * 0.5));
  let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i]));
  const k = 0.85 / (m || 1); for (let i = 0; i < n; i++) { L[i] *= k; R[i] *= k; }
  return { L, R, sr };
}

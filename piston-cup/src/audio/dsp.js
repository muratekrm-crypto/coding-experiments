// Small offline-DSP toolbox used to pre-render SFX / crowd buffers (runs once, never per frame).

export function mulberry32(a) {
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a string hash -> uint32 */
export function hashString(s) {
  s = String(s);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const fin = (v, d = 0) => (typeof v === 'number' && v === v && v > -1e12 && v < 1e12 ? v : d);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Direct-form biquad (RBJ cookbook) with per-sample processing and retunable coefficients. */
export class Biquad {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; }
  set(type, f, q, sr) {
    const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, cw = Math.cos(w), sw = Math.sin(w), al = sw / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    switch (type) {
      case 'lp': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
      case 'hp': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
      default: /* bp, constant 0 dB peak */ b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  p(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
  reset() { this.x1 = this.x2 = this.y1 = this.y2 = 0; }
}

/** Two-pole resonator (impulse-response style, unity peak gain). */
export class Res {
  constructor() { this.c1 = 0; this.c2 = 0; this.g = 1; this.y1 = 0; this.y2 = 0; }
  set(f, q, sr) {
    const w = 2 * Math.PI * f / sr, r = Math.exp(-Math.PI * f / (q * sr));
    this.c1 = 2 * r * Math.cos(w); this.c2 = -r * r; this.g = (1 - r) * Math.sqrt(1 + r * r - 2 * r * Math.cos(2 * w));
    return this;
  }
  p(x) { const y = this.g * x + this.c1 * this.y1 + this.c2 * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}

/** Gaussian-ish noise sample from a uniform rng. */
export const gauss = (rnd) => (rnd() + rnd() + rnd() + rnd() - 2) * 1.732;

export function normalize(x, peak = 0.9) {
  let m = 0;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a; }
  if (m > 0) { const k = peak / m; for (let i = 0; i < x.length; i++) x[i] *= k; }
  return x;
}

/** Add a decaying modal ring (sum of sines) into buf starting at sample `s0`. modes: [[freq, amp, decaySeconds], ...] */
export function addModes(buf, sr, s0, modes, gain = 1, detuneRnd = null, detune = 0.02) {
  for (const [f0, a, dec] of modes) {
    const f = f0 * (detuneRnd ? 1 + (detuneRnd() * 2 - 1) * detune : 1);
    const w = 2 * Math.PI * f / sr, k = Math.exp(-1 / (sr * dec));
    let env = a * gain, ph = detuneRnd ? detuneRnd() * 6.28 : 0;
    const n = Math.min(buf.length - s0, Math.floor(sr * dec * 9));
    for (let i = 0; i < n; i++) { buf[s0 + i] += env * Math.sin(ph); ph += w; env *= k; if (env < 1e-5) break; }
  }
}

/** Seamless loop: crossfade the last `xf` samples into the first `xf` (equal power), return shortened copy. */
export function makeLoop(x, xf) {
  const n = x.length - xf, out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = x[i];
  for (let i = 0; i < xf; i++) {
    const t = i / xf, a = Math.cos(t * Math.PI / 2), b = Math.sin(t * Math.PI / 2);
    out[i] = out[i] * b + x[n + i] * a;
  }
  return out;
}

/** Cosine fade-out over the last `n` samples (so truncated tails never end in a click). */
export function fadeOut(x, n) {
  n = Math.min(n | 0, x.length);
  for (let i = 0; i < n; i++) x[x.length - n + i] *= 0.5 + 0.5 * Math.cos(Math.PI * (i + 1) / n);
  return x;
}

// Offline generators for the one-shot / looped sound effects (rendered once into Float32Arrays, cached by GameAudio).
// Everything is procedural: noise bursts, modal metal rings, swept sines, grain clouds.
import { mulberry32, Biquad, Res, normalize, addModes, makeLoop, gauss, fadeOut } from './dsp.js';

const TAU = Math.PI * 2;

/** Concrete wall hit. Returns {thud, crunch}: low body + concrete crack, and the metal crumple/debris layer. */
export function genImpactWall(sr, seed = 1) {
  const rnd = mulberry32(seed);
  const thud = new Float32Array(Math.floor(sr * 1.1));
  let ph = 0, ph2 = 0;
  const nlp = new Biquad().set('lp', 160, 0.7, sr), clp = new Biquad().set('lp', 3800, 0.7, sr), chp = new Biquad().set('hp', 140, 0.7, sr);
  for (let i = 0; i < thud.length; i++) {
    const t = i / sr;
    const f = 40 + 85 * Math.exp(-t / 0.045);
    ph += TAU * f / sr; ph2 += TAU * 57 / sr;
    const att = 1 - Math.exp(-t / 0.0010);
    let v = Math.sin(ph) * Math.exp(-t / 0.13) + 0.5 * Math.sin(ph2) * Math.exp(-t / 0.32);
    v += 1.4 * nlp.p(rnd() * 2 - 1) * Math.exp(-t / 0.06);                 // body "whump"
    v += 0.9 * clp.p(chp.p(rnd() * 2 - 1)) * Math.exp(-t / 0.011);          // concrete crack
    thud[i] = v * att;
  }
  fadeOut(thud, Math.floor(sr * 0.25)); normalize(thud, 0.95);

  const crunch = new Float32Array(Math.floor(sr * 1.4));
  addModes(crunch, sr, 0, [[186, 0.5, 0.33], [341, 0.42, 0.27], [623, 0.36, 0.21], [1017, 0.30, 0.17], [1762, 0.24, 0.11], [2790, 0.2, 0.08], [4310, 0.12, 0.05]], 0.9, rnd, 0.04);
  // crumple: a decaying cloud of band-passed noise grains
  const bp = new Biquad();
  for (let i = 0; i < sr * 0.9; i++) {
    const t = i / sr;
    const rate = 160 * Math.exp(-t / 0.22) + 8;
    if (rnd() < rate / sr) {
      const f = 450 * Math.pow(13, rnd()), q = 2.5 + 6 * rnd(), dur = Math.floor(sr * (0.008 + 0.045 * rnd())), amp = 0.25 + 0.75 * rnd();
      bp.set('bp', f, q, sr); bp.reset();
      for (let k = 0; k < dur && i + k < crunch.length; k++) {
        const e = Math.min(1, k / (sr * 0.0015)) * Math.exp(-k / (dur * 0.35));
        crunch[i + k] += bp.p(rnd() * 2 - 1) * e * amp * 2.2;
      }
    }
  }
  // debris tinkle
  for (let j = 0; j < 9; j++) {
    const s0 = Math.floor(sr * (0.04 + 0.7 * rnd() * rnd())), f = 3800 + 5200 * rnd(), dec = 0.02 + 0.05 * rnd();
    addModes(crunch, sr, s0, [[f, 0.12 + 0.2 * rnd(), dec], [f * 1.51, 0.08, dec * 0.7]], 1);
  }
  fadeOut(crunch, Math.floor(sr * 0.3)); normalize(crunch, 0.95);
  return { thud, crunch };
}

/** Car-to-car contact: dull body bump, metallic bumper ring, short paint scrape. */
export function genImpactCar(sr, seed = 2) {
  const rnd = mulberry32(seed);
  const bump = new Float32Array(Math.floor(sr * 0.5));
  const nlp = new Biquad().set('lp', 380, 0.8, sr);
  let ph = 0;
  for (let i = 0; i < bump.length; i++) {
    const t = i / sr; ph += TAU * (52 + 60 * Math.exp(-t / 0.03)) / sr;
    bump[i] = (Math.sin(ph) * Math.exp(-t / 0.08) + 1.2 * nlp.p(rnd() * 2 - 1) * Math.exp(-t / 0.035)) * (1 - Math.exp(-t / 0.0008));
  }
  fadeOut(bump, Math.floor(sr * 0.12)); normalize(bump, 0.95);
  const metal = new Float32Array(Math.floor(sr * 0.9));
  addModes(metal, sr, 0, [[412, 0.5, 0.16], [690, 0.42, 0.12], [1220, 0.4, 0.10], [1980, 0.3, 0.07], [3350, 0.2, 0.05]], 1, rnd, 0.05);
  const hp = new Biquad().set('hp', 1500, 0.7, sr);
  for (let i = 0; i < sr * 0.012; i++) metal[i] += hp.p(rnd() * 2 - 1) * 0.8 * (1 - i / (sr * 0.012));
  // scrape: swept band-pass noise with grit
  const bp = new Biquad(); let rw = 0;
  for (let i = 0; i < sr * 0.45; i++) {
    const t = i / sr;
    if (i % 48 === 0) { rw += (rnd() - 0.5) * 0.3 - rw * 0.08; bp.set('bp', 2800 * Math.exp(-t * 1.3 + rw), 2.2, sr); }
    const e = Math.min(1, t / 0.006) * Math.exp(-t / 0.17);
    metal[i] += bp.p(rnd() * 2 - 1) * e * (0.7 + 0.9 * Math.abs(rnd() - 0.5)) * 0.9;
  }
  fadeOut(metal, Math.floor(sr * 0.25)); normalize(metal, 0.95);
  return { bump, metal };
}

/** Sustained metal-on-concrete grind with sparks (seamless loop). */
export function genScrapeLoop(sr, seed = 3) {
  const rnd = mulberry32(seed);
  const secs = 2.4, xf = Math.floor(sr * 0.3);
  const n = Math.floor(sr * secs) + xf, x = new Float32Array(n);
  const bp = new Biquad(), bp2 = new Biquad().set('bp', 5200, 1.0, sr), hs = new Biquad().set('hp', 3200, 0.7, sr);
  const r1 = new Res(), r2 = new Res(), r3 = new Res();
  const gl = new Biquad().set('lp', 90, 0.7, sr);
  let rw = 0, rw2 = 0, spark = 0;
  for (let i = 0; i < n; i++) {
    if (i % 64 === 0) {
      rw += (rnd() - 0.5) * 0.28 - rw * 0.05; rw2 += (rnd() - 0.5) * 0.12 - rw2 * 0.03;
      bp.set('bp', 1700 * Math.exp(rw * 1.1), 1.7, sr);
      r1.set(920 * (1 + 0.05 * rw2), 55, sr); r2.set(1480 * (1 + 0.04 * rw2), 45, sr); r3.set(2330 * (1 + 0.06 * rw2), 35, sr);
    }
    const w = rnd() * 2 - 1;
    const grit = 0.45 + 2.2 * Math.abs(gl.p(w * 6));                           // 30-80 Hz gritty AM
    let v = bp.p(w) * grit * 0.8 + bp2.p(rnd() * 2 - 1) * 0.12;
    v += (r1.p(w) * 0.55 + r2.p(w) * 0.4 + r3.p(w) * 0.25) * (0.5 + 0.8 * Math.abs(gl.y1 * 40));
    // sparks: sparse clicks
    if (rnd() < 95 / sr) spark = 0.6 + rnd();
    v += hs.p(w) * spark * 0.7; spark *= 0.9965;
    x[i] = v;
  }
  return normalize(makeLoop(x, xf), 0.9);
}

/** Gearbox clunk (short). */
export function genGear(sr, seed = 4) {
  const rnd = mulberry32(seed);
  const x = new Float32Array(Math.floor(sr * 0.28));
  const lp = new Biquad().set('lp', 900, 0.8, sr);
  let ph = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / sr; ph += TAU * (90 + 70 * Math.exp(-t / 0.02)) / sr;
    x[i] = (lp.p(rnd() * 2 - 1) * 1.4 * Math.exp(-t / 0.014) + Math.sin(ph) * Math.exp(-t / 0.045)) * (1 - Math.exp(-t / 0.0006));
  }
  addModes(x, sr, 0, [[2400, 0.35, 0.012], [3900, 0.18, 0.008], [1350, 0.25, 0.02]], 1);
  const hp = new Biquad().set('hp', 1800, 0.7, sr);
  for (let i = 0; i < sr * 0.004; i++) x[i] += hp.p(rnd() * 2 - 1) * 0.7;
  return normalize(fadeOut(x, Math.floor(sr * 0.06)), 0.95);
}

/** Air impact wrench: spin-up, ~36 Hz hammering with metallic rattle, spin-down. */
export function genPitGun(sr, seed = 5) {
  const rnd = mulberry32(seed);
  const dur = 0.95, x = new Float32Array(Math.floor(sr * dur));
  const air = new Biquad().set('bp', 4600, 0.9, sr), tick = new Biquad(), body = new Biquad().set('lp', 700, 0.8, sr);
  let ph = 0, nextHit = 0.12;
  const T1 = 0.11, T2 = 0.78;                                              // spin-up end, spin-down start
  for (let i = 0; i < x.length; i++) {
    const t = i / sr;
    const spin = t < T1 ? t / T1 : t < T2 ? 1 : Math.max(0, 1 - (t - T2) / (dur - T2));
    const env = Math.min(1, t / 0.012) * (t > T2 ? Math.max(0, 1 - (t - T2) / (dur - T2)) : 1);
    const f = 320 + 640 * spin * (1 + 0.012 * Math.sin(t * 61));
    ph += TAU * f / sr;
    let s = 0; for (let h = 1; h <= 5; h++) s += Math.sin(ph * h) / h;      // buzzy motor
    let v = (s * 0.22 + air.p(rnd() * 2 - 1) * 0.55 * (0.5 + spin * 0.5)) * env;
    x[i] = v;
    if (t >= nextHit && t < T2) {
      const k0 = i, amp = (0.7 + 0.5 * rnd()) * Math.min(1, spin + 0.2);
      tick.set('bp', 2300 + 900 * rnd(), 2.5, sr); tick.reset();
      for (let k = 0; k < sr * 0.012 && k0 + k < x.length; k++) x[k0 + k] += tick.p(rnd() * 2 - 1) * 2.2 * amp * Math.exp(-k / (sr * 0.0032)) + body.p(rnd() * 2 - 1) * 0.4 * amp * Math.exp(-k / (sr * 0.006));
      addModes(x, sr, k0, [[1480, 0.30 * amp, 0.009], [3100, 0.18 * amp, 0.006]], 1, rnd, 0.03);
      nextHit += (1 / 36) * (0.92 + 0.16 * rnd());
    }
  }
  return normalize(x, 0.95);
}

/** Flag whoosh with fabric flutter. */
export function genFlag(sr, seed = 6) {
  const rnd = mulberry32(seed);
  const dur = 1.0, x = new Float32Array(Math.floor(sr * dur));
  const bp = new Biquad(), bp2 = new Biquad();
  let rw = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / sr, u = t / dur;
    if (i % 32 === 0) {
      rw += (rnd() - 0.5) * 0.2 - rw * 0.06;
      const fc = 380 + 1500 * Math.sin(Math.PI * Math.min(1, u * 1.25)) + 200 * rw * 3;
      bp.set('bp', Math.max(150, fc), 0.9, sr); bp2.set('bp', Math.max(300, fc * 2.1), 1.2, sr);
    }
    const bell = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 2);
    const flut = 0.55 + 0.45 * Math.sin(TAU * (9 + 6 * u) * t + 3 * rw) * (1 - u * 0.5);
    const w = rnd() * 2 - 1;
    x[i] = (bp.p(w) + 0.35 * bp2.p(w)) * bell * flut;
  }
  return normalize(x, 0.9);
}

/** Pink / brown noise loop (stereo-decorrelated by calling twice with different seeds). */
export function genNoiseLoop(sr, secs, type = 'pink', seed = 7) {
  const rnd = mulberry32(seed), xf = Math.floor(sr * 0.4), n = Math.floor(sr * secs) + xf, x = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, br = 0;
  for (let i = 0; i < n; i++) {
    const w = rnd() * 2 - 1;
    if (type === 'brown') { br = (br + 0.02 * w) / 1.02; x[i] = br * 3.5; }
    else if (type === 'white') x[i] = w;
    else {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856; b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
      x[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
  }
  return normalize(makeLoop(x, xf), 0.8);
}
export { gauss };

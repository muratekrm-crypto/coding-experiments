// Transient sounds, built on demand from the shared buffers when an event happens (never per
// frame). Each shot owns a handful of nodes and disconnects them when its last source ends.
//   playTouchdown  tyre chirp (one or two wheels) + suspension thump; grass: rustle + thump
//   playClunk      gear down-and-locked clunk / up-lock thud / up-lock release clack
//   playWhump      afterburner light-off
//   playCrash      explosion boom + crunch + debris clanks + gravel; or impact + splash on water
import { clamp01 } from '../dsp.js';

function createShot(ac, dests, { ext = 1, int = 1 } = {}) {
  const out = ac.createGain();
  const nodes = [out];
  if (dests.ext && ext > 0) {
    const g = ac.createGain();
    g.gain.value = ext;
    out.connect(g).connect(dests.ext);
    nodes.push(g);
  }
  if (dests.int && int > 0) {
    const g = ac.createGain();
    g.gain.value = int;
    out.connect(g).connect(dests.int);
    nodes.push(g);
  }
  let pending = 0;
  const cleanup = () => {
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
        /* ignore */
      }
    }
  };
  const shot = {
    out,
    /** Buffer source playing [t0, t1]. */
    src(buffer, t0, t1, { rate = 1, loop = true } = {}) {
      const s = ac.createBufferSource();
      s.buffer = buffer;
      s.loop = loop;
      s.playbackRate.value = rate;
      shot.track(s, t0, t1, Math.random() * buffer.duration * 0.8);
      return s;
    },
    osc(type, t0, t1) {
      const o = ac.createOscillator();
      o.type = type;
      shot.track(o, t0, t1);
      return o;
    },
    track(s, t0, t1, offset) {
      pending++;
      nodes.push(s);
      s.onended = () => {
        if (--pending === 0) cleanup();
      };
      if (offset !== undefined) s.start(t0, offset);
      else s.start(t0);
      s.stop(t1);
    },
    filter(type, f, q = 0.707) {
      const n = ac.createBiquadFilter();
      n.type = type;
      n.frequency.value = f;
      n.Q.value = q;
      nodes.push(n);
      return n;
    },
    /** Envelope gain: 0 → peak (linear, `attack` s) → exponential decay (≈ silent after `decay` s). */
    env(t0, attack, decay, peak) {
      const g = ac.createGain();
      g.gain.value = 0;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + attack);
      g.gain.setTargetAtTime(0, t0 + attack, decay / 4);
      nodes.push(g);
      return g;
    },
  };
  return shot;
}

/** End time for a source feeding env(t0, attack, decay): long enough to be inaudible when cut. */
const endOf = (t0, attack, decay) => t0 + attack + decay * 2.2;

/**
 * Touchdown: intensity 0..1 (from sink rate / ground speed), grass surface → no tyre squeal.
 */
export function playTouchdown(ac, bank, dests, t, { intensity = 0.5, grass = false, doppler = 1 } = {}) {
  const B = bank.buffers;
  const I = clamp01(intensity);
  const shot = createShot(ac, dests, { ext: 1, int: 0.8 });
  if (!grass) {
    const wheels = I > 0.25 ? 2 : 1;
    for (let w = 0; w < wheels; w++) {
      const t0 = t + (w === 0 ? 0 : 0.035 + 0.05 * Math.random());
      const a = (w === 0 ? 1 : 0.7) * (0.25 + 0.75 * I);
      const dur = 0.08 + 0.22 * I;
      const n = shot.src(B.white, t0, endOf(t0, 0.004, dur));
      const bp = shot.filter('bandpass', 2000 * doppler, 3);
      bp.frequency.setValueAtTime(2000 * doppler, t0);
      bp.frequency.exponentialRampToValueAtTime(1350 * doppler, t0 + dur);
      n.connect(bp).connect(shot.env(t0, 0.004, dur, 0.75 * a)).connect(shot.out);
      const o = shot.osc('sine', t0, endOf(t0, 0.003, dur));
      o.frequency.setValueAtTime(2150 * doppler, t0);
      o.frequency.exponentialRampToValueAtTime(1500 * doppler, t0 + dur);
      o.connect(shot.env(t0, 0.003, dur * 0.8, 0.2 * a)).connect(shot.out);
    }
  } else {
    const n = shot.src(B.pink, t, endOf(t, 0.01, 0.3));
    n.connect(shot.filter('bandpass', 1400, 0.5)).connect(shot.env(t, 0.01, 0.3, 0.35 * (0.3 + 0.7 * I))).connect(shot.out);
  }
  const b = shot.src(B.brown, t, endOf(t, 0.003, 0.25));
  b.connect(shot.filter('lowpass', 150, 0.9))
    .connect(shot.env(t, 0.003, 0.1 + 0.15 * I, 0.25 + 1.1 * I ** 0.8))
    .connect(shot.out);
}

/**
 * Mechanical clunk. level 0..1, pitch multiplier, metal 0..1 (clank content),
 * mix {ext, int} (gear clunks are mostly heard inside).
 */
export function playClunk(ac, bank, dests, t, { level = 1, pitch = 1, metal = 1, ext = 0.45, int = 1 } = {}) {
  const B = bank.buffers;
  const shot = createShot(ac, dests, { ext, int });
  const o = shot.osc('sine', t, endOf(t, 0.002, 0.16));
  o.frequency.setValueAtTime(78 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(42 * pitch, t + 0.12);
  o.connect(shot.env(t, 0.002, 0.16, 0.55 * level)).connect(shot.out);
  const b = shot.src(B.brown, t, endOf(t, 0.002, 0.1));
  b.connect(shot.filter('lowpass', 260 * pitch, 0.8)).connect(shot.env(t, 0.002, 0.1, 0.9 * level)).connect(shot.out);
  if (metal > 0) {
    const w = shot.src(B.white, t, endOf(t, 0.001, 0.07));
    const e = shot.env(t, 0.001, 0.07, 0.45 * level * metal);
    w.connect(shot.filter('bandpass', 1300 * pitch, 6)).connect(e);
    w.connect(shot.filter('bandpass', 2900 * pitch, 8)).connect(e);
    e.connect(shot.out);
  }
}

/** Afterburner light-off "whump". */
export function playWhump(ac, bank, dests, t, { level = 1, doppler = 1 } = {}) {
  const B = bank.buffers;
  const shot = createShot(ac, dests, { ext: 1, int: 0.8 });
  const b = shot.src(B.brown, t, endOf(t, 0.012, 0.5));
  b.connect(shot.filter('lowpass', 140 * doppler, 0.9)).connect(shot.env(t, 0.012, 0.5, 1.0 * level)).connect(shot.out);
  const o = shot.osc('sine', t, endOf(t, 0.01, 0.35));
  o.frequency.setValueAtTime(52 * doppler, t);
  o.frequency.exponentialRampToValueAtTime(34 * doppler, t + 0.3);
  o.connect(shot.env(t, 0.01, 0.35, 0.45 * level)).connect(shot.out);
  const c = shot.src(B.crackle, t, endOf(t, 0.005, 0.3), { rate: 0.8 * doppler });
  c.connect(shot.filter('bandpass', 700 * doppler, 0.7)).connect(shot.env(t, 0.005, 0.3, 0.5 * level)).connect(shot.out);
}

/**
 * Crash: explosion + debris, or impact + splash when `water`. Deterministic when `rng` given.
 */
export function playCrash(ac, bank, dests, t, { water = false, level = 1, rng = Math.random } = {}) {
  const B = bank.buffers;
  const shot = createShot(ac, dests, { ext: 1, int: 0.9 });
  const L = level;
  if (water) {
    const b = shot.src(B.brown, t, endOf(t, 0.004, 0.9));
    b.connect(shot.filter('lowpass', 220, 0.8)).connect(shot.env(t, 0.004, 0.9, 1.0 * L)).connect(shot.out);
    const w = shot.src(B.white, t, endOf(t, 0.01, 1.6));
    const lp = shot.filter('lowpass', 6000, 0.6);
    lp.frequency.setValueAtTime(6000, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + 1.4);
    w.connect(lp).connect(shot.env(t, 0.01, 1.6, 0.6 * L)).connect(shot.out);
    const p = shot.src(B.pink, t + 0.15, endOf(t + 0.15, 0.2, 2.5));
    p.connect(shot.filter('bandpass', 900, 0.5)).connect(shot.env(t + 0.15, 0.2, 2.5, 0.25 * L)).connect(shot.out);
    const c = shot.src(B.crackle, t + 0.3, endOf(t + 0.3, 0.3, 2.5), { rate: 0.4 });
    c.connect(shot.filter('lowpass', 600, 0.7)).connect(shot.env(t + 0.3, 0.3, 2.5, 0.35 * L)).connect(shot.out);
    return;
  }
  const b = shot.src(B.brown, t, endOf(t, 0.004, 1.6));
  const blp = shot.filter('lowpass', 400, 0.8);
  blp.frequency.setValueAtTime(400, t);
  blp.frequency.exponentialRampToValueAtTime(90, t + 1.2);
  b.connect(blp).connect(shot.env(t, 0.004, 1.6, 1.0 * L)).connect(shot.out);
  const o = shot.osc('sine', t, endOf(t, 0.004, 0.9));
  o.frequency.setValueAtTime(62, t);
  o.frequency.exponentialRampToValueAtTime(24, t + 0.9);
  o.connect(shot.env(t, 0.004, 0.9, 0.5 * L)).connect(shot.out);
  const w = shot.src(B.white, t, t + 3.2);
  w.connect(shot.filter('bandpass', 800, 0.6)).connect(shot.env(t, 0.002, 0.45, 0.7 * L)).connect(shot.out);
  // debris: metallic clanks scattered over ~2.6 s, getting sparser and quieter
  for (let i = 0; i < 13; i++) {
    const ti = t + 0.12 + rng() ** 1.6 * 2.6;
    const f = 700 + rng() * 3500;
    const q = 5 + rng() * 9;
    const amp = 0.45 * Math.max(0.15, 1 - (ti - t) / 3) * (0.4 + 0.6 * rng());
    w.connect(shot.filter('bandpass', f, q)).connect(shot.env(ti, 0.001, 0.05 + rng() * 0.12, amp)).connect(shot.out);
  }
  const c = shot.src(B.crackle, t + 0.05, endOf(t + 0.05, 0.05, 1.8), { rate: 1.1 });
  c.connect(shot.filter('bandpass', 2000, 0.7)).connect(shot.env(t + 0.05, 0.05, 1.8, 0.35 * L)).connect(shot.out);
  const p = shot.src(B.pink, t + 0.1, endOf(t + 0.1, 0.1, 2.2));
  p.connect(shot.filter('lowpass', 1500, 0.6)).connect(shot.env(t + 0.1, 0.1, 2.2, 0.22 * L)).connect(shot.out);
}

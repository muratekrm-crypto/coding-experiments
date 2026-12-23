/**
 * The band. Eight instruments, each a handful of single notes: real ones, recorded by people who gave them away, made small, close and soft;
 * and two that are only arithmetic (the tin tines, and the small noises between the notes).
 * Every entry: { midi, x: Float32Array, sec }. A note is cut here, tuned to a few cents beside the true pitch, and dressed; build.mjs levels and packs it.
 */
import { SR, TAU, rng, rr, buf, biquad, hp, lp, add, env, noise, modes, burst, norm, scale, mix, peak, clamp, lerp, dB, hz, partials, comb, resample, cloth, eq, envelope, magnitudes, peakNear } from './dsp.mjs';

export function band(load) {
  const r = rng(1926);
  /** Cuts a recording at its beginning and tunes it. cents: how far beside the pitch it may stay. */
  function real(id, midi, { sec = 4, cents = 3, pre = .003, start = .05, at = 3000, B = true } = {}) {
    let x = load('fs:' + id); x = hp(x, Math.min(60, hz(midi) * .5)); const e = envelope(x, 4), top = Math.max(...e); let a = 0; while (e[a] < top * start) a++; x = x.slice(Math.max(0, Math.round((a / 1000 - pre) * SR)), Math.round((a / 1000 + sec * 1.12 + .6) * SR));
    const p = partials(x, hz(midi), { at }), w = p.list.slice(0, 5).map(([f, m], i) => [f / ((i + 1) * Math.sqrt(1 + p.B * (i + 1) ** 2)), m]), f = w.reduce((s, [q, m]) => s + q * m, 0) / w.reduce((s, [, m]) => s + m, 0);
    if (Math.abs(1200 * Math.log2(f / hz(midi))) > 45) throw new Error(`${id} is not note ${midi}: ${f.toFixed(1)} Hz`);
    // Once more over a long stretch, on the lowest partials alone: those the ear takes for the pitch, whatever the thing is made of.
    const m = magnitudes(x, 4000, 65536), low = hz(midi) < 200 && B ? [2, 3] : [1], g = low.reduce((s, n) => s + peakNear(m, f * n, .02)[0] / n, 0) / low.length;
    const k = hz(midi) * 2 ** (rr(r, -cents, cents) / 1200) / g; x = resample(x, k); return { x, midi, sec, freqs: (B ? p.list.map(([q]) => q) : [g]).map(q => q * k), B: p.B };
  }
  const fade = (x, sec, tail = .5) => { const n = Math.round(sec * SR), y = x.slice(0, n); for (let i = 0; i < y.length; i++) { const u = (n - i) / (tail * SR); if (u < 1) y[i] *= Math.sin(clamp(u, 0, 1) * Math.PI / 2) ** 2; } return y; };
  const softStart = (x, ms) => { const n = Math.round(ms * SR / 1000); for (let i = 0; i < n; i++) x[i] *= Math.sin(i / n * Math.PI / 2) ** 2; return x; };

  /** An old upright with a strip of felt let down between hammers and strings: the high partials start late and leave early, and one hears the wood of the hammer. */
  const piano = [[83114, 33], [83131, 42], [83127, 51], [83132, 54], [83116, 57], [83122, 60], [83133, 66], [83129, 75], [83118, 81]].map(([id, m]) => {
    const n = real(id, m, { sec: 5.6, cents: 4 }), f = hz(m); let x = comb(n.x, n.freqs, { floor: .12, open: .06, width: f < 120 ? 14 : 20 }); x = hp(x, f * .72);
    const open = clamp(f * 5, 700, 2600); x = cloth(x, t => open * (.62 + .38 * (1 - Math.exp(-t / .012))) * (.55 + .45 * Math.exp(-t / 1.4))); x = cloth(x, open * 2.6); x = eq(x, 'bell', 420, 1.5, .7); x = softStart(x, 3.5);
    const thud = buf(.14); add(thud, burst(30, 170 + m * 1.2, 1.1, r), 0, .55); add(thud, burst(12, 520, .8, r), .002, .22); add(thud, modes(.13, [[96, .5, .09], [143, .4, .07], [231, .25, .05]], r, .05), .001, .4); // key bed and felt
    const y = fade(x, 5.6, 2.2); add(y, thud, .001, peak(y) * lerp(.05, .1, clamp((m - 33) / 48, 0, 1))); return { ...n, x: y };
  });

  /** Metal bars, soft wool mallets, no motor. */
  const vibes = [53, 55, 57, 59, 62, 64, 67, 69, 71, 72, 74, 76, 79].map(m => {
    const n = real(m === 82 ? 144843 : 116295 + m, m, { sec: 4.2, cents: 3, pre: .002, B: false }), f = hz(m); let x = n.x;
    x = cloth(x, t => clamp(f * 4.5, 1300, 3400) * (1 - .35 * Math.exp(-t / .008))); x = cloth(x, 5200); x = softStart(x, 3); const y = fade(x, m > 72 ? 3.4 : 4.4, 2);
    add(y, burst(16, 330, .8, r), .001, peak(y) * .035); return { ...n, x: y }; // yarn on metal
  });

  /** Plucked steel over a flat box. The strings are those of a harpsichord, taken by the flesh of the thumb instead of the quill: less top, a slower start, a hand that lies on them sooner. */
  const zither = [[381469, 42], [381461, 45], [381479, 48], [381480, 51], [381467, 54], [381460, 57], [381476, 60], [381481, 63], [381486, 66], [381465, 69], [381477, 72], [381470, 75], [381472, 78], [381464, 81]].map(([id, m]) => {
    const sec = lerp(3.6, 2.4, clamp((m - 42) / 39, 0, 1)), n = real(id, m, { sec, cents: 5, pre: .004, start: .08 }), f = hz(m); let x = comb(n.x, n.freqs, { floor: .3, open: .09 }); x = hp(x, f * .7);
    const pluck = Math.round(SR / f * .23); { const y = x.slice(); for (let i = pluck; i < x.length; i++) y[i] = x[i] + .45 * x[i - pluck]; x = y; } // where the thumb stands on the string
    x = cloth(x, t => clamp(f * 7, 1500, 3600) * (.45 + .55 * Math.exp(-t / .5))); x = cloth(x, 4800); x = eq(x, 'bell', 260, 2.5, 1); x = eq(x, 'bell', 1150, -3, .9); softStart(x, 2.5); env(x, t => Math.exp(-t / (sec * .62)));
    const second = resample(x, 2 ** (rr(r, 4, 7) / 1200)), y = fade(x, sec, 1.1); add(y, second.slice(0, y.length - 400), .004, .28); const z = fade(y, sec, .6); // the second string of the course
    add(z, burst(9, 1500, .6, r), 0, peak(z) * .05); add(z, burst(26, 240, .9, r), .003, peak(z) * .08); return { ...n, x: z, sec };
  });

  /** Small steel bars under little hammers, with the wooden action of the keys. */
  const bars = [[373367, 79], [373364, 84], [373368, 91]].map(([id, m]) => {
    const n = real(id, m, { sec: 2.4, cents: 4, pre: .002, at: 1500, B: false }), f = hz(m); let x = hp(n.x, 420); x = cloth(x, t => 5200 * (.5 + .5 * Math.exp(-t / .25))); x = cloth(x, 6500); softStart(x, 1.5); env(x, t => Math.exp(-t / 1.1));
    const y = fade(x, 2.4, 1.2), k = load('fs:413761'), at = Math.round(.022 * SR), knock = hp(k.slice(at, at + Math.round(.09 * SR)), 480); env(knock, t => Math.exp(-t / .028)); add(y, norm(knock, 1), 0, peak(y) * .14); return { ...n, x: y };
  });

  /** A tin toy: a row of tines, one end fast, the other plucked, on a box of thin sheet. All arithmetic. */
  const tin = [79, 83, 86, 90].map(m => {
    const f = hz(m) * 2 ** (rr(r, -9, 9) / 1200), t = 1.5 * (600 / f) ** .45, x = modes(1.6, [[f, 1, t], [f * 1.0021, .3, t * .8], [f * 2.02, .09, t * .5], [f * 3.03, .05, t * .3], [f * 6.24, .34, t * .2], [f * 6.31, .14, t * .15]]);
    const box = buf(.5); add(box, modes(.4, [[412, .5, .07], [655, .7, .1], [1130, .8, .09], [1710, .6, .06], [2480, .5, .05], [3320, .3, .035]], r, .04), 0, .12); add(box, burst(4, 2600, .7, r), 0, .16); add(x, box, .0006, 1);
    const buzz = noise(x.length, r), shaken = biquad(buzz, 'bp', 2900, 1.4); for (let i = 0; i < x.length; i++) shaken[i] *= Math.max(0, Math.sin(TAU * f / 4 * i / SR)) ** 6 * Math.exp(-i / SR / .07) * .16; add(x, shaken); // the sheet rattles for a moment
    return { midi: m, sec: 1.6, x: fade(softStart(cloth(cloth(x, 6500), 9000), 1.2), 1.6, .5) };
  });

  /** Low reed. */
  const reed = [[372673, 41], [372666, 45], [372669, 48], [372675, 55], [372670, 60], [372672, 63]].map(([id, m]) => {
    const n = real(id, m, { sec: 4.2, cents: 4, pre: .012, start: m === 63 ? .3 : .1, at: 9000 }), f = hz(m); let x = comb(n.x, n.freqs, { floor: .4, open: .1 }); x = hp(x, f * .7); x = cloth(x, t => 1500 * (.55 + .45 * Math.min(1, t / .16))); x = cloth(x, 2600); x = eq(x, 'bell', 480, -1.5, 1);
    softStart(x, 22); return { ...n, x: fade(x, 4.2, .5) };
  });

  /** A band cornet, played for oneself, one room away. */
  const horn = [[374171, 65], [374173, 67], [374174, 70], [374169, 74]].map(([id, m]) => {
    const n = real(id, m, { sec: 3.6, cents: 5, pre: .012, start: .12, at: 6000 }), f = hz(m); let x = comb(n.x, n.freqs, { floor: .1, open: .05, width: 34 }); x = hp(x, f * .75); x = cloth(x, t => 1250 * (.6 + .4 * Math.min(1, t / .22))); x = cloth(x, 2300); softStart(x, 30);
    const a = biquad(noise(Math.round(3.6 * SR), r), 'bp', 1500, .7); env(a, t => .9 * Math.min(1, t / .02) * (.4 + .6 * Math.exp(-t / .06))); const y = fade(x, 3.6, .6); add(y, a, 0, peak(y) * .022); return { ...n, x: fade(y, 3.6, .5) };
  });

  /** A wooden whistle: flute notes without their sparkle and with more breath. */
  const pipe = [[373270, 69], [373278, 76], [373283, 81]].map(([id, m]) => {
    const n = real(id, m, { sec: 3.6, cents: 5, pre: .012, start: .1, at: 9000 }), f = hz(m); let x = comb(n.x, n.freqs, { floor: .35, open: .1, width: 30 }); x = hp(x, f * .75); x = cloth(x, 2600); softStart(x, 26); const y = fade(x, 3.6, .5), p = peak(y);
    const a = noise(y.length, r), b = biquad(a, 'bp', f * 1.02, 5), c = cloth(cloth(biquad(a, 'bp', 2300, .9), 2600), 3000); let w = 0; const q = rng(m); for (let i = 0; i < y.length; i++) { if (!(i & 255)) w += (q() - .5 - w) * .06; const t = i / SR, g = (Math.min(1, t / .03) * (.55 + 1.1 * Math.exp(-t / .07))) * (1 + w); y[i] = y[i] * (1 + .5 * w) + p * g * (b[i] * .1 + c[i] * .05); }
    return { ...n, x: fade(y, 3.6, .5) };
  });

  /** A fiddle without vibrato, somebody in the corner. */
  const fiddle = [[55885, 61], [55891, 63], [55907, 68], [55874, 70], [55889, 72], [55892, 75]].map(([id, m]) => {
    const n = real(id, m, { sec: 4.2, cents: 5, pre: .01, start: .04, at: 20000 }), f = hz(m); let x = comb(n.x, n.freqs, { floor: .55, open: .15 }); x = hp(x, f * .72); x = cloth(x, 1500); x = cloth(x, 3000); x = eq(x, 'bell', 2600, -3, .8); softStart(x, 70); return { ...n, x: fade(x, 4.2, .6) };
  });

  /** What is left when a finger goes: keys that come up, dampers that settle. */
  const keys = load('fs:104023'), hands = [[.53, .11], [.86, .12], [1.36, .1], [1.53, .1]].map(([a, d], i) => { let x = keys.slice(Math.round(a * SR), Math.round((a + d) * SR)); x = lp(hp(x, 190), 2600); return { midi: i, sec: d, x: fade(softStart(x, 3), d, .05) }; });

  return { piano, vibes, zither, bars, tin, reed, horn, pipe, fiddle, hands };
}
/** Which clips each instrument is made of, for the credits. */
export const CLIPS = { piano: [83114, 83131, 83127, 83132, 83116, 83122, 83133, 83129, 83118], vibes: [53, 55, 57, 59, 62, 64, 67, 69, 71, 72, 74, 76, 79].map(m => 116295 + m), zither: [381469, 381461, 381479, 381480, 381467, 381460, 381476, 381481, 381486, 381465, 381477, 381470, 381472, 381464], bars: [373367, 373364, 373368, 413761], reed: [372673, 372666, 372669, 372675, 372670, 372672], horn: [374171, 374173, 374174, 374169], pipe: [373270, 373278, 373283], fiddle: [55885, 55891, 55907, 55874, 55889, 55892], hands: [104023] };

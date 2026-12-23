// Offline foley synthesis recipes. Pure JS, no Web Audio needed: every recipe returns a mono Float32Array,
// so it runs in a Worker at load (copy into an AudioBuffer) or in Node at build time (write WAV/OGG).
// Parameters come from: Farnell "Designing Sound" companion patches [F], measured CC0 recordings [M], papers [P], own tuning [I].
// Run: node 06-synth-recipes.mjs <outDir>   -> writes one WAV per recipe.
export const SR = 44100, TAU = Math.PI * 2;
export const rng = (s = 1) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rr = (r, a, b) => a + (b - a) * r();
// RBJ biquad; type 'bp' (0 dB peak) | 'lp' | 'hp'. fc may be a function of sample index (control rate 32).
export function biquad(x, type, fc, Q = 0.707) {
  const y = new Float32Array(x.length); let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0; const dyn = typeof fc === 'function';
  const set = (f) => { const w = TAU * clamp(f, 20, SR * .45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al;
    if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; } else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * c / a0; a2 = (1 - al) / a0; };
  set(dyn ? fc(0) : fc);
  for (let i = 0; i < x.length; i++) { if (dyn && !(i & 31)) set(fc(i)); const o = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = o; y[i] = o; }
  return y;
}
export const noise = (n, r) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = r() * 2 - 1; return o; };
export const add = (dst, src, at = 0, g = 1) => { const o = Math.round(at * SR); for (let i = 0; i < src.length && i + o < dst.length; i++) if (i + o >= 0) dst[i + o] += src[i] * g; return dst; };
export const env = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; };
// exponentially decaying partials: [freq, gain, T60]
export function modes(sec, list, r = null, detune = 0) { const o = buf(sec); for (const [f0, g, t60] of list) { const f = f0 * (1 + (r ? (r() * 2 - 1) * detune : 0)), k = Math.exp(-6.908 / (t60 * SR)); let a = g, p = 0; const w = TAU * f / SR; for (let i = 0; i < o.length; i++) { o[i] += a * Math.sin(p); p += w; a *= k; } } return o; }
// short noise burst, peak 1: (1-t/ms)^2 envelope [F: sqdec / vline squared], band-passed
export function burst(ms, fc, Q, r) { const n = noise(Math.ceil((ms / 1000 + .012 + 3 / fc * Q) * SR), r), d = ms / 1000; env(n, t => t < d ? (1 - t / d) ** 2 : 0); return norm(biquad(n, 'bp', fc, Q), 1); } // peak-normalised, so gains below are real layer levels
export const norm = (x, peak = .9) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= peak / m; return x; };
export const sat = (x, k = 1.5) => { const d = Math.tanh(k); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / d; return x; };
// 6 early reflections of a small panelled office: glues dry synthesis together. Use the SAME one on everything.
export function room(x, amt = .16, tail = .12) { const o = new Float32Array(x.length + Math.ceil(tail * SR)); o.set(x); const d = [7.1, 11.3, 17.9, 23.3, 31.7, 43.1]; d.forEach((ms, i) => add(o, biquad(x, 'lp', 4200 - i * 450, .7), ms / 1000, amt * (1 - i * .13) * (i & 1 ? -1 : 1))); return o; }
const DESK = [[92, 1, .11], [148, .7, .09], [236, .45, .07], [410, .28, .05], [690, .14, .035]]; // [I] oak desk top, heavily damped
const WOODBOX = [[62.5, 1], [125, 1], [250, 2], [395, 2], [560, 3], [790, 3]]; // [F] door wood formants [fc,Q]

// 1. PAPER: friction bed (coloured noise, level follows hand speed) + power-law crackle [P: Schreck 2016, Cirio 2016]
export function paperRustle({ sec = .5, seed = 1, stiff = .5, rate = 140, bed = .22 } = {}) {
  const r = rng(seed), o = buf(sec), sp = (t) => Math.sin(Math.PI * clamp(t / sec, 0, 1)) ** .7 * (.65 + .35 * Math.sin(TAU * (3.1 + seed % 3) * t));
  const fr = biquad(biquad(noise(o.length, r), 'bp', lerp(2200, 4200, stiff), .6), 'hp', 900); env(fr, t => sp(t) * bed); add(o, fr);
  for (let t = 0; t < sec; t += -Math.log(1 - r()) / rate) { // Poisson
    const e = Math.min(1, .09 * Math.pow(1 - r(), -1 / 1.3)) * sp(t); // amplitude power law; few loud, many tiny
    const flap = r() < .05; // free-edge "flap": longer, lower. otherwise constrained "clac": a few ms
    add(o, flap ? burst(rr(r, 25, 70), rr(r, 700, 1900), 3, r) : burst(rr(r, .8, 5), rr(r, 1500, lerp(5000, 8000, stiff)), rr(r, .9, 3), r), t, e * (flap ? .5 : 1));
  } return norm(room(o, .08));
}
// 2. PAGE FLIP: finger lift 40 ms, air + sheet flutter, landing slap at ~62% [M: 0.8-1.1 s takes, centroid 2.7-5.7 kHz]
export function pageFlip({ sec = .42, seed = 1, weight = .4 } = {}) {
  const r = rng(seed), o = buf(sec + .15), land = sec * .62, fl = rr(r, 26, 42);
  const w = biquad(noise(o.length, r), 'bp', i => { const u = clamp(i / SR / land, 0, 1.4); return lerp(1700, 5200, Math.sin(Math.PI * Math.min(1, u * .8))) * (1 - weight * .3); }, .8);
  env(w, t => { const u = t / land; return u < 1 ? (Math.sin(Math.PI * u * .92) ** 2) * (.72 + .28 * Math.sin(TAU * fl * t)) * .55 : .55 * .1 * Math.exp(-(t - land) / .05); }); add(o, w);
  add(o, paperRustle({ sec: land, seed: seed + 9, rate: 70, bed: 0 }), 0, .30);
  add(o, burst(5, 3600, .7, r), land, .42); add(o, burst(38, 1300 - 500 * weight, 1.2, r), land, .30); add(o, modes(.12, DESK, r, .05), land + .002, .015 + .05 * weight);
  return norm(room(o, .1));
}
// 3. PUT DOWN: contact click + body modes + material rattle. mass 0..1 scales pitch, decay and low-end. surface: 'wood'|'felt'|'metal'
export function putDown({ seed = 1, mass = .4, hard = .5, surface = 'wood' } = {}) {
  const r = rng(seed), o = buf(.35), k = Math.pow(2, -mass * 1.1), felt = surface === 'felt';
  add(o, modes(.3, DESK.map(([f, g, d]) => [f * k * 1.35, g * (.35 + mass), d * (felt ? .5 : 1)]), r, .06), .001, .30);
  add(o, burst(lerp(9, 2.5, hard), lerp(900, 3200, hard) * (felt ? .5 : 1), .8, r), 0, felt ? .35 : .9); add(o, burst(lerp(26, 14, hard), lerp(420, 900, hard) * k, 1.6, r), .001, .55);
  add(o, burst(lerp(5, 2, hard), lerp(700, 2600, hard), 1, r), .018 + mass * .022, .28); // second contact: objects never land flat
  return norm(room(biquad(o, 'lp', felt ? 1100 : 9000), .12));
}
// 4. RUBBER STAMP: play stampDown on mousedown, stampUp when the die lifts (90-160 ms later). Down must peak within 5 ms.
export function stampDown({ seed = 1, force = 1 } = {}) {
  const r = rng(seed), o = buf(.4);
  add(o, modes(.35, [[68, 1.1, .16], [104, 1, .12], [171, .6, .08], [288, 1.6, .06], [560, 1.1, .04]], r, .03), 0, .11 * force); // desk + arm mass: felt on headphones, inaudible on laptops
  add(o, burst(2.2, 2600, .7, r), 0, .75 * force); add(o, burst(26, 430, 1.4, r), .001, .85 * force); // handle knock + 300-600 Hz 'tok' that small speakers can play
  add(o, burst(34, 1300, .6, r), .003, .40);                 // rubber + paper compress: short soft noise
  add(o, burst(3, 1700, 2, r), .021, .30);                  // mechanism bottoms out
  return norm(room(sat(o, 1.8), .14));
}
export function stampUp({ seed = 1 } = {}) { const r = rng(seed), o = buf(.18); // ink peel: dense tiny releases rising in pitch, then handle tick
  for (let t = 0; t < .045; t += rr(r, .0012, .0035)) add(o, burst(1.5, 1500 + 40000 * t * 1.2, 2, r), t, .45 * (1 - t / .06)); add(o, burst(3, 2100, 3, r), .058, .8); add(o, modes(.1, [[410, .3, .04], [830, .2, .03]]), .058, .35); return norm(room(o, .1), .35); }
// 5. BELLS. Partials MEASURED from two CC0 counter-bell recordings (FSD50K 96521, 221515) and a typewriter bell (204466). [Hz, dB, T60 s]
const dB = (d) => Math.pow(10, d / 20);
export const BELL_A = [[880, -10.7, 7], [2313, -5.3, 5.4], [3194, -32.8, 3.9], [4278, 0, 2.6], [6736, -1.7, 1.5], [9637, -16.5, 1.2], [12933, -21.7, 1]];
export const BELL_B = [[1309, -27, 9], [3620, -8.3, 5.9], [4402, -45, 1.1], [6739, 0, 1.1], [10487, -42, .5], [10541, -25.6, .38], [14933, -47, .17]];
export const BELL_TYPE = [[2669, -3, 1.6], [2225, -8, .3], [6880, 0, 1.1], [12282, -2, .33], [12830, -6, .3]];
export function bell({ set = BELL_A, seed = 1, sec = 2.6, damp = 1, hard = .7 } = {}) {
  const r = rng(seed), l = []; for (const [f, d, t] of set) { const g = dB(d) * Math.pow(lerp(.35, 1, hard), f / 4000); l.push([f, g, t * damp], [f * (1 + rr(r, .0004, .0012)), g * .35, t * damp * .9]); } // split each mode -> slow beating
  const o = modes(sec, l); add(o, burst(1.2, 5200, .7, r), 0, .45); add(o, modes(.06, [[310, 1, .05], [540, .6, .04]]), 0, .12); // clapper + base plate
  return norm(env(o, t => Math.min(1, t / .0006) * Math.min(1, (sec - t) / .15)), .6); }
// 6. LATCH / CLASP: scrape, snap, spring ring, body. [F: switch patches use 3-7 kHz clicks 20-50 ms apart, body bp 700]
export function latch({ seed = 1, open = true, size = .5 } = {}) { const r = rng(seed), o = buf(.4), k = lerp(1.25, .75, size), t1 = open ? .028 : .012;
  add(o, burst(20, 3000 * k, 6, r), 0, .10); add(o, burst(2, 4000 * k, 3, r), t1, .8); add(o, burst(2, 7000 * k, 4, r), t1 + .003, .45);
  add(o, modes(.2, [[1240, .3, .05], [2480, .5, .09], [2795, .35, .08], [4345, .4, .06], [4790, .25, .05]].map(([f, g, d]) => [f * k, g, d]), r, .02), t1, .28);
  add(o, modes(.2, [[186, 1, .07], [354, .6, .05], [656, .5, .04]].map(([f, g, d]) => [f * k, g, d]), r, .04), t1 + .001, .32); if (open) add(o, burst(3, 3300 * k, 3, r), t1 + .07, .35); // lid pops
  return norm(room(o, .12)); }
// 7. ZIPPER: one tooth = one click pair; teeth/s follows the drag speed, so drive this from the pointer. [F shaping + M: 620-1165 Hz slider body]
export function zipper({ sec = .5, seed = 1, v0 = 70, v1 = 190 } = {}) { const r = rng(seed), o = buf(sec + .1); let t = 0; while (t < sec) { const u = t / sec, v = lerp(v0, v1, Math.sin(Math.PI * u) ** .6), a = .5 + .5 * r();
    add(o, burst(1.8, 3200 + 1600 * u, 2, r), t, a * .5); add(o, burst(4, 900 + 260 * u, 5, r), t, a * .6); t += (1 / v) * rr(r, .88, 1.12); }
  add(o, burst(4, 2400, 1.5, r), sec, .9); return norm(room(o, .06)); }
// 8. COIN: inharmonic plate modes in close pairs, geometric bounces. [M: 5.5-6.4 kHz cluster + 10.7 kHz; table damps it to ~100 ms]
export function coin({ seed = 1, bounces = 5, size = 1 } = {}) { const r = rng(seed), o = buf(1.1); let t = 0, gap = .15, g = 1; for (let i = 0; i <= bounces; i++) {
    const h = modes(.35, [[5523, 1, .22], [5576, .7, .2], [6410, .6, .16], [6455, .5, .15], [10678, .8, .1], [2930, .25, .12]].map(([f, a, d]) => [f / size, a * rr(r, .6, 1.2), d]), r, .003); add(o, h, t, g * .5); add(o, burst(1, 6000, .7, r), t, g * .35); add(o, modes(.05, [[420, 1, .03]]), t, g * .15); t += gap; gap *= rr(r, .55, .68); g *= .62; }
  return norm(room(o, .1), .7); }
// 9. CREAK (leather strap, chair, box lid): stick-slip pulse train through a body. force curve f(t) 0..1 sets pulse rate. [F: door patch] [M: leather 195-726 Hz]
export function creak({ sec = .55, seed = 1, body = [[195, 9], [221, 9], [395, 10], [448, 10], [670, 9], [1150, 6]], lo = 24, hi = 95 } = {}) { const r = rng(seed), x = buf(sec), ph0 = r() * 6; let t = 0;
  while (t < sec) { const u = t / sec, f = Math.sin(Math.PI * u) * (.7 + .3 * Math.sin(ph0 + 9 * u)); const a = (.3 + f) * rr(r, .6, 1); const n = Math.round(t * SR), L = Math.round(rr(r, .0008, .0022) * SR); for (let i = 0; i < L && n + i < x.length; i++) x[n + i] += a * (1 - i / L) ** 2; t += 1 / lerp(lo, hi, f) * rr(r, .8, 1.25); }
  const o = buf(sec + .1); for (const [f, q] of body) add(o, biquad(x, 'bp', f * rr(r, .97, 1.03), q), 0, 1); add(o, biquad(x, 'hp', 1800), 0, .05); return norm(room(o, .08), .6); }
// 10. DRAWER: runner friction (rumble + grit, level = speed) into wood formants, then stop. [M: 223-465 Hz body, rail squeak 1.3 kHz]
export function drawer({ sec = .45, seed = 1, close = false } = {}) { const r = rng(seed), o = buf(sec + .35), n = o.length, v = t => t < sec ? (close ? Math.min(1, t / sec * 1.5) : Math.sin(Math.PI * Math.min(1, t / sec)) ** .5) : 0;
  const x = noise(n, r); for (let i = 0; i < n; i++) x[i] = x[i] * .25 * v(i / SR) + (r() < .006 * v(i / SR) ? (r() * 2 - 1) * 2.2 : 0);
  for (const [f, q] of WOODBOX) add(o, biquad(x, 'bp', f * 1.1, q), 0, 1.3); add(o, biquad(x, 'bp', 1300, 2), 0, 3.2);
  add(o, modes(.3, [[118, .5, .13], [231, .8, .1], [350, .8, .07], [445, .8, .06], [660, .6, .05]], r, .04), sec, close ? .2 : .09); add(o, burst(5, 1700, .8, r), sec, close ? .9 : .4); add(o, burst(30, 520, 1.3, r), sec, close ? .8 : .35); return norm(room(o, .15)); }
// 11. TYPEWRITER KEY: lever tick, typebar strike on platen ~22 ms later, bar falls back. Vary seed and +-1.5 dB per key.
export function typeKey({ seed = 1 } = {}) { const r = rng(seed), o = buf(.28), s = .022; add(o, burst(2, 2300, 2, r), 0, .18); add(o, burst(2.5, 9000, .8, r), s, 1.1); add(o, burst(5, 4600, .8, r), s, .5);
  add(o, modes(.2, [[163, .7, .06], [305, .6, .05], [570, .8, .05], [697, .7, .06], [975, .5, .04], [2350, .25, .05]], r, .03), s, .10); add(o, burst(3, 1700, 2, r), s + rr(r, .055, .075), .2); return norm(room(o, .12)); }
// 12. CLOCK: escapement = 5 tiny hits in ~20 ms; body delays. tick/tock differ in filter freqs. [F: mclick 6543/3245/1356 and 7543/3988/2765 Hz, 30/20/10 ms]
export function clockTick({ seed = 1, tock = false, low = .5 } = {}) { const r = rng(seed), o = buf(.25), f = tock ? [6200, 2900, 1180] : [7543, 3245, 1356]; for (const [t, g] of [[0, 1], [.004, .45], [.0095, .8], [.0145, .3], [.019, .5]]) { add(o, burst(3, f[0], 6, r), t, g * .25); add(o, burst(4, f[1], 6, r), t, g * .5); add(o, burst(5, f[2], 5, r), t, g * .5); }
  add(o, modes(.2, [[323, .8, .05], [451, 1, .05], [830, .6, .04]], r, .01), .0005, low * .22); return norm(room(o, .22), .5); }
// 13. PNEUMATIC TUBE: air column (comb at 2L/c) swept while the carrier travels, joints tick past, soft thump + release hiss on arrival.
export function tube({ sec = 1.5, seed = 1, len = 1.1 } = {}) { const r = rng(seed), o = buf(sec + .7), n = noise(o.length, r), D = Math.round(2 * len / 343 * SR), c = new Float32Array(o.length); for (let i = 0; i < c.length; i++) c[i] = n[i] * .3 + (i > D ? c[i - D] * .82 : 0); // comb
  const a = biquad(c, 'bp', i => { const u = i / SR / sec; return u < 1 ? lerp(380, 1500, u * u) : 900; }, .9); env(a, t => t < sec ? .15 + .85 * (t / sec) ** 2 : Math.exp(-(t - sec) / .16) * .5); add(o, a);
  for (let t = .25, g = .05; t < sec; t += lerp(.26, .1, t / sec)) { add(o, burst(5, 1500, 3, r), t, g); add(o, burst(5, 1200, 3, r), t + .012, g * .7); g += .03; }
  add(o, modes(.3, [[84, 1, .14], [146, .8, .1], [262, .5, .08], [610, .25, .05]]), sec, .45); add(o, burst(6, 1500, .8, r), sec, .5); add(o, burst(40, 420, 1.2, r), sec, .6); return norm(room(o, .15)); }
// 14. RAIN ON GLASS (loop 8-12 s, equal-power crossfade ends). Bed + sparse pane drops. [F: drops are threshold spikes of band-passed noise, hp 500-2000; pane modes 2007/1994/1986/1969 Hz]
export function rainWindow({ sec = 8, seed = 1, density = 38 } = {}) { const r = rng(seed), o = buf(sec); add(o, biquad(biquad(noise(o.length, r), 'bp', 1000, .35), 'hp', 250), 0, .22); add(o, biquad(noise(o.length, r), 'lp', 420), 0, .10);
  for (let t = 0; t < sec; t += -Math.log(1 - r()) / density) { const g = Math.min(1, .05 * Math.pow(1 - r(), -1 / 1.6)), f = rr(r, 420, 2100); add(o, burst(rr(r, 2, 7), f, 3, r), t, g * .8); if (g > .25) add(o, modes(.09, [[f * .55, .5, .05], [1986, .12, .06]]), t, g * .35); } return norm(o, .5); }
// 15. TRAM PASS (outside, through glass): motor hum partials, rumble, rail-joint pairs, optional gong. [M: hum 56/83/105/138/165 Hz; lp because it is behind a window]
export function tram({ sec = 7, seed = 1, gong = true } = {}) { const r = rng(seed), o = buf(sec), pass = t => Math.exp(-(((t - sec * .5) / (sec * .2)) ** 2)); add(o, biquad(noise(o.length, r), 'lp', 170, .8), 0, 1.6);
  for (const [f, g] of [[56, .5], [83, .35], [105, .3], [138, .3], [165, .22], [290, .1]]) { let p = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, dop = 1 + .018 * Math.tanh((sec * .5 - t) * 1.5); p += TAU * f * dop / SR; o[i] += g * .22 * Math.sin(p + .4 * Math.sin(p * .5)); } }
  for (let t = sec * .2; t < sec * .82; t += .92) for (const d of [0, .13]) { add(o, modes(.25, [[72, 1, .12], [118, .7, .1], [410, .15, .05]]), t + d, .55); add(o, burst(9, 620, .8, r), t + d, .5); } add(o, biquad(noise(o.length, r), 'bp', 520, .6), 0, .55); env(o, t => .04 + .96 * pass(t)); let y = biquad(biquad(o, 'lp', 1100, .6), 'hp', 70);
  if (gong) for (const t of [sec * .3, sec * .3 + .34]) add(y, biquad(bell({ set: [[620, 0, .7], [1490, -4, .5], [2440, -8, .35], [3650, -14, .2]], sec: 1.2 }), 'lp', 2600), t, .12); return norm(y, .5); }
// 16. PEN / PENCIL: friction bursts at stroke rate 5-7 Hz, each with a hook at the end. [M: 410-1100 Hz + 4.5 kHz roll-off]
export function writing({ sec = 1.2, seed = 1, nib = .5 } = {}) { const r = rng(seed), o = buf(sec); for (let t = 0; t < sec - .12;) { const d = rr(r, .05, .14), f = rr(r, 1100, 1900) * lerp(.8, 1.5, nib), n = biquad(noise(Math.ceil(d * SR), r), 'bp', i => f * .8 * (1 + .5 * i / SR / d), 1); env(n, x => Math.sin(Math.PI * clamp(x / d, 0, 1)) ** .6 * (.8 + .2 * r())); add(o, n, t, rr(r, .5, 1)); add(o, modes(.05, [[410, 1, .03], [920, .5, .03]]), t, .08); t += d + rr(r, .015, .09); } return norm(room(o, .06), .4); }
// CLOTH [M: CC0 refs centroid 400-1180 Hz, no clicks]: brown-ish friction band whose level AND cutoff follow hand speed; 2-3 strokes, no clac grains
export function cloth({ sec = .5, seed = 1, heavy = .5 } = {}) { const r = rng(seed), o = buf(sec); for (let t = 0; t < sec - .12;) { const d = rr(r, .10, .24), n = noise(Math.ceil(d * SR), r), fc = lerp(1500, 600, heavy) * rr(r, .8, 1.2);
    const b = biquad(biquad(n, 'bp', fc, .6), 'lp', fc * 2.2); let w = 1; env(b, x => { w += (r() - .5) * .02; return Math.sin(Math.PI * Math.min(1, x / d)) ** 1.5 * (.7 + .3 * Math.min(1.5, Math.abs(w))); }); add(o, b, t, rr(r, .5, 1)); add(o, burst(rr(r, 30, 60), 260, 1, r), t + d * .4, .10 * heavy); t += d * rr(r, .6, 1); } return room(norm(o, .5), .10); }
export const ALL = { cloth,  paperRustle, pageFlip, putDown, stampDown, stampUp, bellA: (o) => bell(o), bellB: () => bell({ set: BELL_B }), typeBell: () => bell({ set: BELL_TYPE, sec: 1.4 }), latch, zipper, coin, creak, drawer, typeKey, clockTick, tube, rainWindow, tram, writing };
if (typeof process !== 'undefined' && process.argv[1]?.endsWith('06-synth-recipes.mjs') && process.argv[2]) { const fs = await import('node:fs'); for (const [k, f] of Object.entries(ALL)) { const t0 = performance.now(), x = f(), ms = performance.now() - t0; if (x.some(v => !Number.isFinite(v))) throw new Error('NaN in ' + k); const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(clamp(v, -1, 1) * 32767, 44 + i * 2)); fs.writeFileSync(`${process.argv[2]}/${k}.wav`, b); console.log(k.padEnd(12), (x.length / SR).toFixed(2) + 's', 'rendered in', ms.toFixed(0) + ' ms'); } }

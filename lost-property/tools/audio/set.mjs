// The cut sheet: which sound is made from what. Read by build.mjs, which trims, levels, packs and writes the manifest.
//
//   id: [class, level, takes, options]
//   class    decides the target loudness and the window in check.mjs (see levels.mjs)
//   level    dB relative to the class
//   takes    functions that return a mono array. f(source, from, length, {hp, lp, rate, in, out}) cuts a recording, everything else is code.
//   options  soft   begins gradually (a rustle), so it is cut at the first audible sample; without it the cut lies 1 ms before the hit
//            swell  comes from far away: only silence is cut off · max  longest length in s · loop  an endless texture
//            rise   most seconds until half height; short for what the hand touches, open for the rest
//            sheet  the file it goes into; 'strike' is uncompressed, for everything with a hard beginning
import { SR, rng, rr, buf, add, env, mix, modes, burst, noise, biquad, hp, lp, norm, sat, speed, reverse, circle, around, endless, dB, lerp, clamp, TAU } from './dsp.mjs';

export const set = (load) => {
  const f = (src, at = 0, len = 9, o = {}) => { // cut from a recording
    const x = load(src), a = Math.max(0, Math.round((at - .008) * SR)); let y = x.slice(a, Math.min(x.length, a + Math.round((len + .008) * SR)));
    if (o.hp) y = hp(y, o.hp); if (o.lp) y = lp(y, o.lp); if (o.rate) y = speed(y, o.rate);
    const i = Math.round((o.in ?? .002) * SR), z = Math.round((o.out ?? .03) * SR); for (let k = 0; k < i && k < y.length; k++) y[k] *= k / i; for (let k = 0; k < z && k < y.length; k++) y[y.length - 1 - k] *= k / z;
    return norm(y, 1);
  };
  const T = (list, o) => list.map(([s, a, l, p]) => () => f(s, a, l, { ...o, ...p })); // several takes at once
  const K = (n) => `kenney-rpg/${n}.ogg`, C = (n) => `kenney-casino/${n}.ogg`, R = (n) => `rd-100/${n}.ogg`, X = (n) => `rd-100b/sfx100v2_${n}.ogg`, W = (n) => `rd-woodmetal/${n}.ogg`, G = (n) => `rd-rpg/${n}.ogg`, A = (n) => `accessory/${n}.wav`, B = (n) => `bookflips/book_flip.${n}.ogg`;

  // ---- code: things nobody has recorded, or that must keep to the hand ----
  const DESK = [[92, 1, .11], [148, .7, .09], [236, .6, .07], [410, .42, .05], [690, .2, .035]];
  const thud = (seed, { k = 1, g = 1, tok = 430 } = {}) => { const r = rng(seed), o = buf(.24); add(o, modes(.22, DESK.map(([h, a, d]) => [h * k, a, d]), r, .05), 0, .3 * g); add(o, burst(20, tok * k, 1.4, r), .0005, .7); add(o, burst(3, 1900 * k, .8, r), 0, .35); return o; };
  const stampDown = (seed) => { // arm falls, rubber meets paper, mechanism bottoms out. All of it inside 25 ms, the peak inside 5.
    const r = rng(seed), o = buf(.34), k = rr(r, .96, 1.05);
    add(o, modes(.32, [[78 * k, .7, .3], [128 * k, .8, .28], [212 * k, .9, .27], [338 * k, 1.6, .25], [455 * k, 1.5, .22], [585 * k, 1, .14]], r, .02), 0, .36);
    add(o, burst(2.5, 2500, .7, r), 0, .4); add(o, burst(30, 440 * k, 1.1, r), .0002, 1); add(o, burst(32, 1250, .6, r), .003, .32); add(o, burst(3, 1650, 2, r), rr(r, .018, .025), .3);
    return env(sat(norm(o, 1), 4), t => 1 + .5 * Math.exp(-t / .003));
  };
  const stampUp = (seed) => { const r = rng(seed), o = buf(.17); for (let t = 0; t < .045; t += rr(r, .0012, .0035)) add(o, burst(1.5, 1500 + 48000 * t, 2, r), t, .5 * (1 - t / .06)); add(o, burst(3, 2100, 3, r), .058, .7); add(o, modes(.1, [[410, .3, .04], [830, .2, .03]]), .058, .35); return o; };
  // Partials measured from the recording 96521 (a counter bell): Hz, dB, T60.
  const BELL = [[880, -2.3, 7], [2313, -.8, 4.9], [3192, -29, 2.9], [4278, -4.3, 1.75], [6736, 0, 1.6], [9636, -9.5, 1], [12930, -15, .35]];
  const bell = (seed, { sec = 2.4, damp = 1, hard = 1 } = {}) => { const r = rng(seed), l = []; for (const [h, d, t] of BELL) { const g = dB(d) * hard ** (h / 3000) * dB(rr(r, -4, 4)); l.push([h, g, t * damp], [h * (1 + rr(r, .0004, .0011)), g * .3, t * damp * .9]); } const o = modes(sec, l, r, 0, TAU); add(o, burst(1.2, 5200, .7, r), 0, .8); add(o, modes(.06, [[310, 1, .05], [540, .6, .04]]), 0, .5); return o; };
  const bellDull = (seed) => { const r = rng(seed); return mix([bell(seed, { sec: .3, damp: .025, hard: .5 }), .003, .4], [f(K('metalLatch'), .04, .1, { rate: rr(r, .6, .7), lp: 5000 }), 0, .5], [thud(seed, { k: 1.5, tok: 520 }), .002, .5], [burst(4, 1500, 2, r), .06 + r() * .02, .22]); };
  const tubeAir = (seed, sec, from, to) => { // air in a pipe: noise through a comb as long as the pipe, brighter the faster the carrier runs
    const r = rng(seed), o = buf(sec), n = noise(o.length, r), D = Math.round(2.2 / 343 * SR), c = new Float32Array(o.length); for (let i = 0; i < c.length; i++) c[i] = n[i] * .3 + (i > D ? c[i - D] * .8 : 0);
    return add(o, biquad(c, 'bp', i => { const u = i / o.length; return lerp(from, to, u * u); }, .8)); };
  const joints = (seed, sec, away) => { const r = rng(seed), o = buf(sec); let t = .12; while (t < sec - .05) { const u = away ? 1 - t / sec : t / sec; add(o, burst(5, 1500, 3, r), t, .1 + .5 * u); add(o, burst(5, 1150, 3, r), t + .011, .08 + .35 * u); t += lerp(.24, .09, away ? t / sec : u) * rr(r, .9, 1.1); } return o; };
  const tubeSend = (seed) => { const s = 1.5, a = env(tubeAir(seed, s, 1700, 420), t => Math.min(1, t / .05) * (t < .2 ? 1 : Math.exp(-(t - .2) / .42))); return mix([f(K('metalLatch'), .04, .12, { rate: .8 }), 0, .6], [f(K('dropLeather'), .1, .2, { rate: 1.2 }), .03, .5], [a, .05, 1.4], [env(joints(seed, s, true), t => Math.exp(-t / .5)), .1, .8]); };
  const tubeCome = (seed) => { const s = 1.35, a = env(tubeAir(seed + 5, s, 420, 1700), t => (t / s) ** 1.7 + .05); return mix([a, 0, 1.2], [joints(seed, s, false), 0, .5], [f(W('metal_hit_03'), .01, .3, { rate: .9 }), s, .7], [f(K('bookPlace3'), .02, .2, { rate: .9 }), s, .9], [thud(seed, { k: 1.2 }), s, .5], [env(tubeAir(seed + 9, .5, 1500, 700), t => Math.exp(-t / .13)), s, .6], [f(K('metalClick'), .24, .15), s + .16 + .03 * (seed % 2), .35]); };
  const gong = (seed, n) => { const o = buf(1.5), r = rng(seed); for (let i = 0, t = 0; i < n; i++) { add(o, modes(1, [[610, 1, .75], [1465, .65, .5], [2420, .4, .33], [3610, .2, .2]], r, .002), t, i ? .8 : 1); add(o, burst(2, 2600, 1, r), t, .3); t += rr(r, .27, .34); } return lp(o, 3200); }; // foot gong of a tram, through a window
  const creak = (seed, { sec = .4, lo = 24, hi = 80, body = [[195, 9], [221, 9], [395, 10], [448, 10], [670, 9], [1150, 6]] } = {}) => { const r = rng(seed), x = buf(sec), p = r() * 6; let t = 0; while (t < sec) { const u = t / sec, v = Math.sin(Math.PI * u) * (.7 + .3 * Math.sin(p + 9 * u)), n = Math.round(t * SR), L = Math.round(rr(r, .0008, .0022) * SR), a = (.3 + v) * rr(r, .6, 1); for (let i = 0; i < L && n + i < x.length; i++) x[n + i] += a * (1 - i / L) ** 2; t += rr(r, .8, 1.25) / lerp(lo, hi, v); } const o = buf(sec); for (const [h, q] of body) add(o, biquad(x, 'bp', h, q)); add(o, biquad(x, 'hp', 1800), 0, .05); return norm(o); };
  const brown = (sec, seed, cut) => { const r = rng(seed), o = buf(sec); let v = 0; for (let i = 0; i < o.length; i++) { v = v * .995 + (r() * 2 - 1) * .05; o[i] = v; } return lp(o, cut); };
  const puff = (seed) => { const r = rng(seed); return env(biquad(noise(Math.round(.22 * SR), r), 'bp', i => 1500 - i * .07, .7), t => Math.min(1, t / .012) * Math.exp(-t / .055)); };

  const ticks = []; for (const t of [.21, .458]) ticks.push(f('fs:117280', t, .042, { hp: 900 })); for (let i = 0; i < 8; i++) ticks.push(f('fs:256212', i + .505, .05, { hp: 2200 }));
  const watchLoop = () => { const n = 32, o = buf(n * .2), r = rng(7); for (let i = 0; i < n; i++) { const p = ticks[i % 2]; add(o, p, i * .2 + .002 + (i % 2) * .006, i % 2 ? .8 : 1); add(o, ticks[2 + Math.floor(r() * 8)], i * .2 + .003, .25); } return o; }; // a pocket watch beats five times a second

  const ring = (at) => { // the British double ring, cut from a long ring of a real bell: 0.4 s on, 0.2 s off, 0.4 s on, then the bell runs out
    const x = load('fs:79440'), n = (s) => Math.round(s * SR), out = buf(2.6), fall = x.slice(n(at + 2.86), n(at + 4.6)); // the last beats and the ringing out
    for (const t of [0, .6]) { const p = x.slice(n(at + (t ? .9 : 0)), n(at + (t ? .9 : 0) + .4)); for (let i = 0; i < 90; i++) p[i] *= i / 90; const c = n(.02); for (let i = 0; i < c; i++) p[p.length - 1 - i] *= i / c; add(out, p, t); const q = Float32Array.from(fall); for (let i = 0; i < c; i++) q[i] *= i / c; if (!t) for (let i = n(.18); i < q.length; i++) q[i] *= Math.max(0, 1 - (i - n(.18)) / n(.06)); add(out, q, t + .38); }
    return out; };

  const paperBits = [['fs:82383', .06, .43], ['fs:82380', .07, .4], ['fs:82372', .01, .47], [R('paper_03'), .05, .45], ['fs:82370', .02, .6]].map(([s, a, l]) => f(s, a, l, { hp: 250 }));
  const clothBits = [[K('cloth1'), .03, .45], [K('cloth2'), .04, .28], [K('cloth4'), .03, .25], ['fs:13849', 1.62, .3], ['fs:13849', 2.24, .3], ['fs:14186', .3, 1.9]].map(([s, a, l]) => f(s, a, l, { hp: 160 }));
  const leatherBits = [[K('handleSmallLeather'), .02, .2], [K('handleSmallLeather2'), .05, .2], ['fs:127555', .14, 2.1], ['fs:127555', 3.79, 1.3]].map(([s, a, l]) => f(s, a, l, { hp: 120 }));
  const steps = [[.13, .3], [1.14, .3], [2.2, .25], [3.15, .3], [4.38, .3], [6.5, .28], [7.33, .3], [8.79, .34]].map(([a, l]) => ['fs:405112', a, l]);

  return {
    // ================= materials =================
    'take.paper': ['hand', -3, T([['fs:82375', .03, .2], ['fs:82383', .06, .2], [R('paper_04'), .05, .24], ['fs:82380', .07, .22], ['fs:211246', .5, .24], ['fs:82376', .1, .24]], { hp: 200 }), { soft: 1, max: .26 }],
    'put.paper': ['hand', -2, [...T([[C('card-slide-4'), .05, .14], [C('card-slide-5'), .06, .16], [C('card-place-4'), .25, .16], ['fs:319154', 5.52, .3], [C('card-slide-6'), .1, .16]], { hp: 170, rate: .92 })]],
    'slide.paper': ['hand', -5, T([['fs:82383', .16, .3], ['fs:82372', .02, .4], [R('paper_03'), .04, .42], [C('card-shove-1'), .1, .34], ['fs:211246', .3, .42]], { hp: 250, out: .08 }), { soft: 1 }],
    'tap.paper': ['hand', -5, T([['fs:319154', .52, .1], ['fs:319154', 18.27, .12], ['fs:319154', 3.78, .1], [C('card-slide-1'), .13, .09]], { hp: 220 })],
    'take.card': ['hand', -3, T([[C('card-slide-7'), .17, .2], [C('card-slide-6'), .1, .13], [C('card-slide-8'), .03, .26], ['fs:319154', .87, .15], [C('card-place-2'), .13, .12]], { hp: 180 }), { soft: 1, max: .26 }],
    'put.card': ['hand', -1, T([[C('card-place-1'), .15, .14], [C('card-place-2'), .1, .22, { lp: 6000 }], [C('card-place-3'), .4, .16], [C('card-slide-1'), .13, .14], [C('card-slide-2'), .03, .12]], { hp: 90 })],
    'slide.card': ['hand', -4, T([[C('card-shove-1'), .11, .33], [C('card-shove-2'), .19, .2], [C('card-shove-3'), .12, .22], [C('card-shove-4'), .2, .24]], { hp: 200, out: .06 }), { soft: 1 }],
    'tap.card': ['hand', -4, T([[C('card-slide-3'), .06, .08], [C('card-slide-2'), .05, .08], ['fs:319154', 2.11, .1], ['fs:319154', 9.46, .1]], { hp: 200 })],
    'take.cloth': ['hand', -5, T([[K('cloth1'), .03, .28], [K('cloth2'), .04, .28], [K('cloth4'), .03, .25], ['fs:264653', .1, .26], ['fs:389170', .08, .26]], { hp: 90, out: .06 }), { soft: 1 }],
    'put.cloth': ['hand', -4, T([[K('cloth3'), .05, .24], [K('dropLeather'), .06, .2, { lp: 2600, rate: .85 }], ['fs:389170', .1, .24, { rate: .8 }], [K('cloth2'), .08, .24, { rate: .8 }]], { hp: 70, lp: 5000, out: .06 }), { soft: 1 }],
    'slide.cloth': ['hand', -7, T([['fs:14186', .5, .4], ['fs:14186', 1.2, .4], ['fs:13849', 1.62, .32], ['fs:13849', 2.24, .32]], { hp: 180, in: .02, out: .1 }), { soft: 1 }],
    'tap.cloth': ['hand', -8, T([[K('cloth2'), .1, .1], [K('cloth3'), .1, .12], [K('cloth1'), .2, .12], ['fs:264653', .2, .12]], { hp: 80, lp: 2500, out: .05 }), { soft: 1 }],
    'take.leather': ['hand', -4, T([[K('handleSmallLeather'), .04, .18], [K('handleSmallLeather2'), .06, .19], [K('handleSmallLeather'), .02, .2, { rate: .82 }], [K('handleSmallLeather2'), .05, .2, { rate: 1.22 }], ['fs:127555', 3.52, .22, { hp: 300 }]], { hp: 110, out: .05 }), { soft: 1 }],
    'put.leather': ['hand', -1, T([[K('dropLeather'), .08, .24], [K('dropLeather'), .08, .24, { rate: 1.18 }], [K('bookPlace1'), .04, .18, { lp: 2600, rate: .85 }], [K('bookPlace2'), .04, .18, { lp: 2400, rate: .9 }]], { hp: 70, out: .05 })],
    'slide.leather': ['hand', -5, T([['fs:127555', .5, .4], ['fs:127555', 4.4, .3], ['fs:127555', 2.72, .32], [K('handleSmallLeather2'), .04, .24, { rate: .7 }]], { hp: 260, in: .015, out: .1 }), { soft: 1 }],
    'tap.leather': ['hand', -5, T([[K('handleSmallLeather'), .11, .1], [K('dropLeather'), .12, .1, { rate: 1.3 }], ['fs:127555', 3.6, .1], [K('handleSmallLeather2'), .12, .1, { rate: .85 }]], { hp: 100, lp: 4000, out: .04 })],
    'take.wood': ['hand', -4, T([[G('item_wood_02'), 0, .18], [G('item_wood_03'), 0, .24], [W('wood_misc_08'), 0, .18], [X('wood_01'), .36, .1, { rate: .8 }], [G('item_wood_01'), .03, .22, { rate: .85 }]], { hp: 100, out: .05 })],
    'put.wood': ['hand', 0, T([[W('wood_hit_05'), .05, .16], [G('wood_03'), 0, .2], [G('wood_05'), .01, .2], [X('wood_04'), .01, .14], [W('wood_hit_07'), .01, .18], [W('wood_close_02'), 0, .18]], { hp: 70, out: .05 })],
    'slide.wood': ['hand', -5, T([['fs:188204', .6, .4], ['fs:188204', 1.5, .4], ['fs:188204', 3.1, .4], ['fs:188204', 5, .4]], { hp: 150, in: .02, out: .1 }), { soft: 1 }],
    'tap.wood': ['hand', -3, T([[G('wood_02'), 0, .1], [W('wood_hit_03'), 0, .12], ['fs:380642', 0, .12], ['fs:380643', 0, .12], [W('wood_hit_04'), .01, .12]], { hp: 120, out: .04 })],
    'take.metal': ['hand', -4, T([[G('metal_01'), .04, .24], [W('tools_01'), .06, .3], [G('item_misc_05'), .03, .24], [W('tools_12'), .01, .28], [X('metal_04'), .02, .28]], { hp: 150, out: .08 }), { soft: 1 }],
    'put.metal': ['hand', 0, T([[W('metal_hit_01'), .01, .2], [W('metal_hit_04'), .02, .26], [W('metal_hit_03'), .02, .26], [X('metal_hit_01'), .02, .3, { rate: 1.1 }], [G('item_misc_04'), .02, .16]], { hp: 80, out: .08 })],
    'slide.metal': ['hand', -6, T([[K('drawKnife1'), .06, .26], [K('drawKnife2'), .02, .3], [K('drawKnife3'), .06, .24], ['fs:421154', 2.63, .28]], { hp: 250, out: .08 }), { soft: 1 }],
    'tap.metal': ['hand', -4, T([[W('metal_hit_05'), .01, .14], [X('metal_hit_02'), 0, .1], [G('item_misc_04'), .02, .1, { rate: 1.25 }], [C('chip-lay-2'), .07, .08]], { hp: 250, out: .05 })],
    'take.tin': ['hand', -4, T([[W('metal_sheet_04'), 0, .2, { rate: 1.25 }], [X('metal_02'), 0, .22], [X('metal_03'), 0, .18], [G('lock_03'), .02, .2]], { hp: 250, out: .06 }), { soft: 1 }],
    'put.tin': ['hand', 0, T([[W('metal_sheet_05'), 0, .18, { rate: 1.15 }], [W('metal_sheet_01'), 0, .22, { rate: 1.2 }], [W('metal_sheet_02'), 0, .24, { rate: 1.3 }], [W('metal_sheet_04'), 0, .2]], { hp: 160, out: .07 })],
    'slide.tin': ['hand', -6, T([['fs:421154', 1.68, .3], ['fs:421154', 3.0, .3], ['fs:421154', 6.3, .3], ['fs:421154', 6.85, .3]], { hp: 300, in: .015, out: .1 }), { soft: 1 }],
    'tap.tin': ['hand', -4, T([[W('metal_sheet_04'), 0, .1, { rate: 1.5 }], [W('metal_sheet_01'), 0, .1, { rate: 1.6 }], [R('switch_01'), .02, .07], [W('metal_hit_01'), .01, .09, { rate: 1.4 }]], { hp: 300, out: .05 })],
    'take.silver': ['hand', -5, T([['fs:406430', .02, .24], ['fs:406445', .01, .2], ['fs:198394', .11, .15], ['fs:406444', .03, .2]], { hp: 350, out: .08 }), { soft: 1 }],
    'put.silver': ['hand', -1, T([['fs:406441', .03, .3], ['fs:406443', .05, .3], ['fs:406436', .03, .3], ['fs:406437', .1, .3], ['fs:406431', .04, .28]], { hp: 220, out: .12 })],
    'slide.silver': ['hand', -7, T([[K('drawKnife1'), .06, .26, { rate: 1.2 }], [K('drawKnife2'), .02, .3, { rate: 1.25 }], ['fs:198395', .02, .3], ['fs:198396', 0, .28]], { hp: 700, out: .1 }), { soft: 1 }],
    'tap.silver': ['hand', -4, T([['fs:406428', .02, .22], ['fs:406432', .05, .2], ['fs:406433', .05, .22], ['fs:406429', .05, .22]], { hp: 400, out: .1 })],
    'take.glass': ['hand', -5, T([[A('vials-glass-rattle-02'), .04, .18], [X('glass_04'), .01, .12], ['fs:257350', 4.84, .16], [A('vials-glass-rattle-01'), .84, .18]], { hp: 300, out: .06 })],
    'put.glass': ['hand', -1, T([['fs:32912', 1.95, .2, { rate: 1.3 }], ['fs:353105', .23, .2], ['fs:427389', .09, .24], [A('vial-glass-square-empty-close-02'), .04, .14]].slice(0, 4), { hp: 120, out: .08 })],
    'slide.glass': ['hand', -7, T([['fs:353105', 1.17, .2], [K('drawKnife3'), .06, .24, { rate: 1.3 }], ['fs:418513', 2.3, .3], ['fs:418513', 2.8, .3]], { hp: 250, in: .012, out: .09 }), { soft: 1 }],
    'tap.glass': ['hand', -4, T([['fs:257350', .09, .16], ['fs:257350', 1.18, .18], ['fs:257350', 2.21, .16, { rate: .9 }], ['fs:257350', 4.06, .18]], { hp: 300, out: .08 })],
    'take.china': ['hand', -5, T([['fs:214193', .03, .16], ['fs:406722', 1.21, .12], ['fs:406716', .7, .12], ['fs:131879', .97, .16]], { hp: 250, out: .07 })],
    'put.china': ['hand', -1, T([['fs:272022', .18, .14], ['fs:214191', .03, .22], ['fs:406717', 1.28, .14], ['fs:418523', 2.36, .16], ['fs:214191', .48, .16]], { hp: 100, out: .06 })],
    'slide.china': ['hand', -7, T([['fs:418513', 2.2, .34], ['fs:418513', 2.62, .34], ['fs:418513', 3, .32], ['fs:389685', 1.07, .26]], { hp: 200, in: .015, out: .1 }), { soft: 1 }],
    'tap.china': ['hand', -4, T([['fs:406718', 1.06, .16], ['fs:406719', 1.16, .16], ['fs:406717', .43, .16], ['fs:131879', 1.55, .14]], { hp: 300, out: .08 })],
    'take.rubber': ['hand', -6, T([[K('handleSmallLeather'), .06, .16, { rate: .8 }], ['fs:271470', 2.47, .11], ['fs:271470', 3.75, .13], [K('handleSmallLeather2'), .08, .16, { rate: .75 }]], { hp: 120, lp: 3500, out: .05 }), { soft: 1 }],
    'put.rubber': ['hand', -3, [1, 2, 3, 4].map(s => () => { const r = rng(s + 40); return lp(mix([modes(.12, [[165 * (.8 + s * .09), 1, .045], [290 * (1.15 - s * .06), .8, .035], [470, .2 + s * .12, .025]], r, .08), 0, .5], [burst(9, 750, .8, r), 0, .5], [f(X('misc_08'), .02, .1, { lp: 1500, rate: rr(r, .9, 1.15) }), 0, .5]), 2600); })],
    'slide.rubber': ['hand', -6, T([['fs:271470', .66, .34], ['fs:271470', 7.99, .2], ['fs:180943', 3.05, .3], ['fs:180943', 5.1, .3]], { hp: 200, lp: 5000, in: .012, out: .08 }), { soft: 1 }],
    'tap.rubber': ['hand', -7, [1, 2, 3, 4].map(s => () => { const r = rng(s + 60); const k = [1, .88, 1.17, .78][s - 1]; return mix([modes(.09, [[240 * k, 1, .035], [430 * k, .4 + .5 * r(), .03]], r, .1), 0, .4], [burst(4 + 2 * s, 950 * k, .9, r), 0, .5], [f('fs:271470', [3.42, 3.2, 4.52, 5.62][s - 1], .06, { hp: 150, lp: 3000 }), 0, .6]); })],
    'take.keys': ['hand', -3, T([[W('keys_01'), .02, .26], [W('keys_04'), .02, .26], ['fs:319808', 0, .22], ['fs:319813', .02, .3], [W('keys_02'), .02, .3]], { hp: 300, out: .08 }), { soft: 1, max: .34 }],
    'put.keys': ['hand', 0, [...T([['fs:146335', .56, .36], ['fs:248046', .55, .4], [W('keys_03'), .05, .34], ['fs:405699', .02, .3]], { hp: 100, out: .09 })]],
    'slide.keys': ['hand', -5, T([['fs:182713', 5.95, .26], [W('keys_05'), .06, .3], ['fs:51439', .1, .34], ['fs:432913', .06, .34]], { hp: 350, lp: 11000, in: .01, out: .1 }), { soft: 1 }],
    'tap.keys': ['hand', -5, T([[A('keys-rattle-03'), .47, .1], [W('keys_07'), .02, .14], ['fs:321476', .62, .16], [G('chain_02'), .01, .13]], { hp: 400, out: .06 }), { soft: 1, max: .18 }],
    'take.wicker': ['hand', -4, [1, 2, 3, 4].map(s => () => mix([creak(s + 10, { sec: .24, lo: 40, hi: 130, body: [[620, 7], [890, 8], [1340, 8], [2100, 6]] }), 0, .5], [f(K(['creak1', 'creak2', 'creak3', 'creak1'][s - 1]), [.2, .02, .03, .32][s - 1], .2, { rate: [1.5, 1.3, 1.4, 1.35][s - 1], hp: 300 }), .01, .8])), { soft: 1 }],
    'put.wicker': ['hand', -1, [1, 2, 3, 4].map(s => () => mix([f(W(['wood_falling_02', 'wood_falling_04', 'wood_misc_04', 'wood_misc_01'][s - 1]), [.1, .06, .01, .08][s - 1], .22, { hp: 180, rate: 1.1 }), 0, .8], [creak(s + 20, { sec: .2, lo: 60, hi: 150, body: [[620, 7], [890, 8], [1340, 8]] }), .02, .3]))],
    'slide.wicker': ['hand', -5, [1, 2, 3, 4].map(s => () => mix([creak(s + 30, { sec: .36, lo: 60, hi: 190, body: [[620, 6], [890, 7], [1340, 7], [2100, 5]] }), 0, .5], [f('fs:188204', s * 1.7, .36, { hp: 500, in: .02, out: .1 }), 0, .5])), { soft: 1 }],
    'tap.wicker': ['hand', -5, T([[W('wood_cracking_01'), 0, .1], [W('wood_misc_02'), .02, .1], [G('wood_01'), 0, .12], [G('wood_04'), .05, .12]], { hp: 250, lp: 6000, out: .05 })],
    'take.feather': ['hand', -9, T([['fs:414671', .07, .22], ['fs:414671', .71, .1], ['fs:330963', .64, .22], ['fs:381954', .23, .22]], { hp: 250, lp: 6000, in: .01, out: .08 }), { soft: 1 }],
    'put.feather': ['hand', -11, T([['fs:414671', .42, .1], ['fs:381954', 4.24, .1], ['fs:414671', .1, .16, { rate: .8 }], ['fs:330966', .3, .16]], { hp: 200, lp: 3500, in: .008, out: .07 }), { soft: 1 }],
    'slide.feather': ['hand', -11, T([['fs:330964', .6, .3], ['fs:330966', .5, .3], ['fs:381954', .95, .3], ['fs:330965', .7, .3]], { hp: 400, lp: 7000, in: .02, out: .12 }), { soft: 1 }],
    'tap.feather': ['hand', -12, T([['fs:414671', 1.04, .06], ['fs:414671', .74, .07], ['fs:330964', .75, .08], ['fs:381954', .3, .08]], { hp: 300, lp: 4500, out: .04 }), { soft: 1 }],
    // What the surface adds under every put. Heavy things get the desk, light ones hardly any of it; the engine mixes it by material.
    'on.wood': ['hand', -5, [1, 2, 3, 4, 5].map(s => () => mix([thud(s, { k: .92 + s * .04 }), 0, .6], [f(X(['wood_hit_01', 'wood_hit_02'][s % 2]), .015, .16, { rate: .95 + s * .05 }), 0, .35]))],
    'on.paper': ['hand', -5, T([['fs:319154', 7.54, .11, { lp: 5000 }], ['fs:319154', 12.85, .1, { lp: 5000 }], [C('card-place-1'), .15, .1, { lp: 3500 }], [C('card-place-3'), .4, .12, { lp: 3500 }]], { hp: 120, out: .05 })],
    'on.cloth': ['hand', -5, T([[K('cloth3'), .16, .16], [K('dropLeather'), .12, .16, { rate: .8 }], [K('cloth2'), .1, .16, { rate: .75 }], ['fs:389170', .16, .18, { rate: .75 }]], { hp: 60, lp: 1100, out: .07 })],
    'on.metal': ['hand', -6, T([[W('metal_hit_01'), .01, .14, { rate: .8 }], [W('metal_hit_03'), .02, .2, { rate: .85 }], [X('metal_hit_01'), .02, .2]], { hp: 120, out: .08 })],

    // ================= the desk =================
    'stamp.down': ['loud', 0, [1, 2, 3, 4, 5].map(s => () => mix([stampDown(s), 0, 1], [f(W('wood_hit_07'), .01, .16, { rate: .9 + s * .03 }), 0, .28], [f(K(['bookPlace1', 'bookPlace2', 'bookPlace3', 'bookPlace1', 'bookPlace2'][s - 1]), [.06, .08, .03, .06, .08][s - 1], .13, { hp: 500, rate: 1.05 }), .001, .25])), { sheet: 'strike', max: .3 }],
    'stamp.up': ['hand', -5, [1, 2, 3].map(s => () => mix([stampUp(s), 0, 1], [f(G('item_wood_02'), 0, .1, { hp: 300, rate: 1 + s * .05 }), .058, .25])), { sheet: 'strike' }],
    'stamp.ink': ['hand', -5, [1, 2, 3].map(s => () => { const r = rng(s + 70); return mix([f(K('dropLeather'), .1, .14, { lp: 1500, rate: 1.2 + s * .06 }), 0, .8], [env(biquad(noise(4000, r), 'bp', 2100, 1.2), t => Math.exp(-t / .012)), .055, .3]); })],
    'bell.dull': ['hand', 1, [1, 2, 3].map(s => () => bellDull(s)), { sheet: 'strike' }],
    'bell.clear': ['loud', -2, [() => f('fs:96521', .125, 2.8, { hp: 200, out: .5 }), () => bell(3), () => mix([f('fs:96521', .125, .16, { hp: 200, out: .1 }), 0, .5], [bell(8, { hard: .7 }), .0005, .8])], { max: 2.7 }],
    'tube.go': ['hero', 0, [1, 2].map(s => () => tubeSend(s)), { max: 1.5 }],
    'tube.come': ['hero', 1, [1, 2].map(s => () => tubeCome(s)), { max: 2.1, swell: 1 }],
    'phone.ring': ['loud', -2, [.92, 6.92, 12.93].map(t => () => biquad(ring(t), 'lp', 5200)), { max: 2.4 }],
    'phone.lift': ['hero', -2, T([['fs:269379', 2.4, .3], ['fs:269379', 5.92, .2], ['fs:269379', 10.1, .4]].slice(0, 2).concat([['fs:406244', .02, .32]]), { hp: 180, out: .08 }), { rise: .3 }],
    'phone.down': ['hero', 0, [[.8, .5], [3.82, .5], [8.36, .3]].map(([a, l], i) => () => mix([f('fs:269379', a, l, { hp: 90, out: .1 }), 0, 1], [norm(modes(.7, [[1288, .2, .35], [3363, 1, .5], [6058, .3, .35]])), [.27, .17 + .15, .11][i], .035])), { rise: .3 }], // the bell inside gives a tiny ting
    'lamp.on': ['hero', -2, [1, 2, 3].map(s => () => mix([f('fs:147589', [.3, 1.05, 3.6][s - 1], .11, { hp: 900, rate: 1.1 }), 0, .16], [f(R(['switch_01', 'switch_02', 'switch_01'][s - 1]), [.02, .03, .02][s - 1], .1, { rate: [.85, .8, .78][s - 1] }), .055, .9], [f(X('switch_01'), 0, .1, { rate: .8 }), .056, .4], [f('fs:147589', [.42, 1.12, 3.7][s - 1], .12, { hp: 900 }), .15, .09]))],
    'lamp.off': ['hero', -3, [1, 2, 3].map(s => () => mix([f('fs:147589', [1.85, 2.76, 4.5][s - 1], .1, { hp: 900, rate: 1.05 }), 0, .14], [f(R(['switch_02', 'switch_01', 'switch_02'][s - 1]), [.03, .02, .03][s - 1], .1, { rate: [.95, 1, .9][s - 1] }), .05, .9], [f('fs:147589', [1.95, 2.85, 4.55][s - 1], .11, { hp: 900 }), .14, .08]))],
    'lamp.put': ['hero', -2, [1, 2, 3].map(s => () => mix([thud(s + 20, { k: .85, g: 1.2 }), 0, .7], [f(W(['metal_hit_03', 'metal_hit_04', 'metal_hit_01'][s - 1]), .02, .25, { rate: .8 }), 0, .4]))],
    'drawer.open': ['hero', -1, [() => f('fs:364106', .02, .98, { hp: 80, rate: 1.35, out: .06 }), () => f('fs:413026', 1.42, .9, { hp: 90, rate: 1.25, out: .1 }), () => f('fs:413024', .78, .75, { hp: 90, out: .1 })], { soft: 1 }],
    'drawer.close': ['hero', 1, [() => f('fs:364106', 3.35, .8, { hp: 60, rate: 1.1, out: .08 }), () => f('fs:237936', .95, .7, { hp: 70, out: .12 }), () => f('fs:413025', 2.72, .62, { hp: 70, out: .08 })], { soft: 1 }],
    'tin.open': ['hero', -2, [1, 2, 3].map(s => () => mix([f(G('lock_02'), .05, .09, { hp: 400, rate: .95 + s * .05 }), 0, .6], [f(W(['metal_sheet_04', 'metal_sheet_01', 'metal_sheet_02'][s - 1]), 0, .26, { rate: 1.25, hp: 200 }), .012, .8]))],
    'tin.close': ['hero', -2, [1, 2, 3].map(s => () => mix([f(W(['metal_sheet_05', 'metal_sheet_02', 'metal_sheet_05'][s - 1]), 0, .2, { rate: [1.2, 1.35, 1.35][s - 1], hp: 160 }), 0, .9], [f(R('metal_02'), .01, .12, { rate: 1.1 + s * .06 }), .045, .4]))],
    'clasp.open': ['hero', -2, T([[K('metalLatch'), .03, .18], [K('metalClick'), .03, .16], [G('lock_01'), .02, .12]], { hp: 200, out: .05 })],
    'clasp.close': ['hero', -2, T([[K('metalClick'), .24, .15], [G('lock_02'), .03, .12], [K('metalLatch'), .03, .16, { rate: .88 }], [W('metal_close_01'), .05, .2, { rate: 1.2 }]], { hp: 200, out: .05 })],
    'buckle': ['hero', -4, T([[K('beltHandle1'), .02, .22], [K('beltHandle2'), .08, .3], [K('clothBelt'), .5, .18], [K('clothBelt2'), .02, .4]], { hp: 150, lp: 10000, out: .06 }), { soft: 1, rise: .07 }],
    'zip.open': ['hero', -4, T([['fs:393454', .55, .78], ['fs:393455', .3, .9, { rate: 1.3 }], ['fs:79208', .64, .52]], { hp: 320, out: .06 }), { soft: 1 }],
    'zip.close': ['hero', -4, T([['fs:393454', 2.4, .7], ['fs:393456', .1, .84, { rate: 1.2 }], ['fs:79208', 2.61, .5]], { hp: 320, out: .06 }), { soft: 1 }],
    'watch.open': ['hero', -5, [1, 2, 3].map(s => () => mix([f(G('lock_01'), .03, .08, { hp: 1200, rate: 1.2 + s * .08 }), 0, .7], [f('fs:406428', .02, .2, { hp: 1500, rate: 1.1 + s * .1 }), .004, .22]))],
    'watch.close': ['hero', -5, [1, 2, 3].map(s => () => mix([f(K('metalClick'), .25, .1, { hp: 900, rate: 1.25 + s * .07 }), 0, .8], [f('fs:406432', .05, .14, { hp: 1500, rate: 1.1 + s * .06 }), .001, .2]))],
    'watch.wind': ['hero', -7, T([['fs:353108', 1.55, .66], ['fs:353108', 5.2, .7], ['fs:353108', 2.9, .62], ['fs:353108', 13.9, .5]], { hp: 700, rate: .85, out: .05 }), { soft: 1 }],
    'keys.ring': ['hero', -2, T([['fs:51439', .02, .62], [W('keys_06'), .02, .48], ['fs:433669', .5, .7], ['fs:167876', 1.03, .5]], { hp: 250, lp: 11000, out: .1 }), { soft: 1 }],
    'key.turn': ['hero', -2, T([[A('keyhole-lockbox-turn-01'), .37, .28], [A('keyhole-lockbox-unlock-01'), .06, .34], [A('keyhole-lockbox-turn-05'), .1, .4]], { hp: 120, out: .06 }), { soft: 1 }],
    'coin.wood': ['hero', -2, T([['fs:423340', .01, .62], ['fs:423339', .02, .9], ['fs:423343', .02, .36], ['fs:423342', .02, .62], ['fs:334938', 1.02, .9]], { hp: 200, out: .15 }), { max: 1 }],
    'coins': ['hero', -2, T([[K('handleCoins2'), .02, .28], [K('handleCoins'), .05, .32], [G('item_coins_02'), 0, .5], ['fs:235466', 1.74, .2]].slice(0, 3), { hp: 250, out: .08 }), { soft: 1 }],
    'paper.unfold': ['hero', -4, T([['map/snd_use_map.wav', .05, .5], ['fs:341805', .28, .48], ['fs:341805', 1.62, .46], ['fs:332112', .4, .5]], { hp: 170, out: .08 }), { soft: 1 }],
    'paper.fold': ['hero', -4, T([['map/snd_close_map.wav', .15, .32], ['map/snd_close_map.wav', .74, .18], ['fs:341805', .83, .37], ['fs:211246', .45, .5]], { hp: 170, out: .08 }), { soft: 1 }],
    'page.turn': ['hero', -4, T([[B(10), .15, .52], [B(5), .15, .45], [B(6), .1, .46], [B(4), .1, .3], [B(8), .05, .35], [K('bookFlip2'), 0, .36], [B(1), .3, .3]], { hp: 170, out: .07 }), { soft: 1 }],
    'book.open': ['hero', -3, [() => mix([f(K('bookOpen'), .01, .1), 0, .5], [f(B(6), .25, .3, { lp: 7000 }), .06, .5]), () => mix([f(K('bookOpen'), .01, .1, { rate: .85 }), 0, .5], [f(B(5), .25, .35, { lp: 7000 }), .06, .5])], { soft: 1 }],
    'book.close': ['hero', 0, T([[K('bookClose'), .06, .16], [K('bookPlace2'), .04, .18], [K('bookPlace3'), .02, .16]], { hp: 60, out: .05 })],
    'calendar.tear': ['hero', -1, T([['fs:406400', .08, .36], ['fs:211001', .74, .3], ['fs:390876', .84, .3], ['fs:397449', .3, .56, { rate: 1.3 }]], { hp: 200, out: .07 }), { soft: 1 }],
    'paper.tear': ['hero', -2, T([['fs:406399', .06, .34], ['fs:397448', .1, .8], ['fs:397450', .4, .8]], { hp: 200, out: .1 }), { soft: 1 }],
    'paper.crumple': ['hero', -3, T([['fs:398898', .1, .8], ['fs:405320', .3, .8], ['fs:398897', .3, .8]], { hp: 170, out: .12 }), { soft: 1 }],
    'tag.tie': ['hero', -6, [1, 2, 3].map(s => () => mix([f('fs:82383', .16, .14, { hp: 900, rate: .8 + s * .08, in: .01 }), 0, .4], [f('fs:211246', .5 + s * .08, .16, { hp: 700, rate: 1.2, in: .01 }), .2, .4], [f(K('handleSmallLeather'), .08, .1, { hp: 200, rate: 1.4 + s * .1 }), .4, .7], [f('fs:319154', .52, .08, { hp: 300 }), .47, .25])), { soft: 1 }],
    'pencil.stroke': ['soft', -2, T([['fs:335509', .09, .17], ['fs:335509', .41, .19], ['fs:335509', 1.71, .22], ['fs:335509', 2.04, .14], ['fs:335513', .8, .16], ['fs:335513', 1.3, .15], ['fs:335509', 3.0, .12], ['fs:335509', 3.25, .14], ['fs:335513', 2.7, .13], ['fs:335513', 3.05, .16], ['fs:335513', 4.1, .15], ['fs:335509', 4.3, .16]], { hp: 480, lp: 9000, in: .006, out: .03 }), { soft: 1 }],
    'pencil.dot': ['soft', -3, [[.65, .06], [4.0, .05], [2.05, .05], [.8, .05]].map(([a, l], i) => () => mix([f('fs:335513', a, l, { hp: 500 }), 0, .5], [f(G('wood_02'), 0, .05, { hp: 500, rate: 1.4 + i * .1 }), 0, .3]))],
    'pencil.line': ['soft', 0, [() => f('fs:428338', .24, .2, { hp: 400, out: .04 }), () => f('fs:428338', 1.4, .36, { hp: 400, out: .05 }), () => f('fs:335519', .1, .38, { hp: 480, out: .05 })], { soft: 1 }],
    'pencil.put': ['hand', -6, T([[W('wood_hit_06'), .01, .1, { rate: 1.3 }], [G('wood_02'), 0, .09, { rate: 1.35 }], [G('wood_04'), .04, .16]], { hp: 300, out: .05 })],
    'rubber.rub': ['hero', -6, T([['fs:271470', .66, .36], ['fs:180943', 3, .6], ['fs:180943', 4.4, .6]], { hp: 180, lp: 6000, out: .08 }), { soft: 1 }],
    'water.dip': ['hero', -3, T([['fs:50623', .1, .24], ['fs:50623', 8.69, .3], ['fs:50623', 13.97, .4], ['fs:391948', .05, .5]], { hp: 200, out: .1 }), { soft: 1 }],
    'water.drip': ['hero', -7, T([['fs:386440', .67, .1], ['fs:386440', 2.08, .1], ['fs:386440', 5.58, .12], ['fs:386440', 3.24, .12], ['fs:50623', 4.3, .1]], { hp: 300, out: .05 })],
    'match.strike': ['hero', -2, T([['fs:423811', .03, .85], ['fs:423809', .14, .72], ['fs:423810', .3, .3]].slice(0, 2).concat([['fs:248236', 2.21, 1.1]]), { hp: 250, out: .3 }), { max: 1.1, soft: 1 }],
    'match.box': ['hero', -4, T([['fs:189299', .3, .5], ['fs:189299', 1.48, .38], ['fs:382653', 3.09, .22]], { hp: 250, out: .07 }), { soft: 1 }],
    'match.out': ['soft', -1, [1, 2, 3].map(s => () => puff(s)), { soft: 1 }],
    'bag.rustle': ['hero', -4, T([['fs:199418', 1.2, .55], ['fs:199418', 2.95, .5], ['fs:377636', 2.85, .6], ['fs:377636', 4.9, .6]], { hp: 300, out: .1 }), { soft: 1 }],
    'bag.sweet': ['hero', -6, [1, 2, 3].map(s => () => mix([f('fs:199418', [.95, 3.1, 4.8][s - 1], .22, { hp: 400 }), 0, .4], [f(A(`bottle-pills-shake-0${s}`), .03, .16, { rate: .7, hp: 300 }), .05, .3])), { soft: 1 }],
    'peg': ['hero', -3, T([[W('wood_hit_01'), .01, .13, { rate: .9 }], [W('wood_misc_08'), 0, .16], [X('wood_02'), .01, .14, { rate: .85 }]], { hp: 100, out: .05 })],
    'no': ['hand', -7, [1, 2, 3].map(s => () => mix([thud(s + 50, { k: .8, tok: 300 }), 0, .8], [thud(s + 53, { k: .75, tok: 280 }), .12, .55]))],
    'hover': ['tiny', 0, T([[C('chip-lay-1'), .04, .04], [G('wood_02'), 0, .03, { rate: 1.6 }], [R('switch_01'), .02, .03, { rate: 1.5 }], [W('wood_hit_06'), .01, .04, { rate: 1.6 }]], { hp: 600, lp: 5500, out: .015 })],

    // ================= people, door, cat =================
    'door.open': ['hero', 1, [() => f('fs:237403', .08, 1, { hp: 60, out: .15 }), () => mix([f('fs:72676', .09, .6, { hp: 70 }), 0, .8], [f(K('creak2'), .3, .4, { rate: .8, out: .2 }), .35, .12])], { soft: 1, max: 1.1 }],
    'door.close': ['hero', 3, [() => f('fs:237403', 3.92, .62, { hp: 50, out: .15 }), () => f('fs:72676', 4.12, .42, { hp: 50, out: .15 }), () => f('fs:164524', 5.25, .6, { hp: 50, out: .1 })], { soft: 1 }],
    'step': ['hero', -4, steps.map(([s, a, l]) => () => f(s, a, l, { hp: 60, out: .06 }))],
    'chair.move': ['hero', -2, T([['fs:188204', 1, .5], ['fs:188204', 16.2, .42], ['fs:188204', 20, .5]], { hp: 120, in: .015, out: .1 }), { soft: 1 }],
    'chair.creak': ['hero', -6, T([['fs:159645', .6, .34], ['fs:159645', 1.28, .5], [K('creak1'), .16, .4], ['fs:159645', 4.05, .45]], { hp: 150, out: .08 }), { soft: 1 }],
    'umbrella.open': ['hero', 0, [1, 2, 3].map(s => () => { const whoomph = f(['fs:164475', 'fs:164476', 'fs:164475'][s - 1], [1.08, .92, 1.42][s - 1], .3, { hp: 80, out: .12 }); return mix([f(K(['drawKnife2', 'drawKnife1', 'drawKnife2'][s - 1]), .03, .2, { rate: .9 + s * .05, hp: 500 }), 0, .3], [whoomph, .15, 1], [f(G('lock_02'), .05, .08, { rate: .9 }), .27, .5]); }), { soft: 1 }],
    'umbrella.shut': ['hero', -3, [1, 2].map(s => () => mix([f(G('lock_02'), .05, .08, { rate: 1 + s * .05 }), 0, .4], [reverse(f(...[[K('cloth1'), .05, .4, { hp: 100 }], ['fs:14186', .9, .4, { hp: 200 }]][s - 1])), .06, .8], [f(K('drawKnife1'), .06, .24, { hp: 500 }), .1, .25], [f(K('metalClick'), .25, .1), .45, .4])), { soft: 1 }],
    'cat.meow': ['hero', -5, T([['fs:262312', .03, .5], ['fs:156643', .08, .72], ['fs:66515', .01, .44], ['fs:66512', .02, .8]], { hp: 200, out: .08 }), { soft: 1 }],

    // ================= follows the hand: endless, driven by speed =================
    'paper.slide': ['loop', 0, [() => circle(paperBits, { sec: 3.7, grain: .19, seed: 1, wobble: .3 })], { loop: 1 }],
    'cloth.handle': ['loop', -2, [() => circle(clothBits, { sec: 4.1, grain: .24, seed: 2, wobble: .35 })], { loop: 1 }],
    'turn': ['loop', -4, [() => around(circle([...leatherBits, ...clothBits], { sec: 4.3, grain: .2, seed: 3, wobble: .4 }), x => lp(x, 3000))], { loop: 1 }],
    'lamp.arm': ['loop', -4, [() => { const c = [1, 2, 3, 4, 5].map(s => creak(s, { sec: .8, lo: 30, hi: 110, body: [[640, 9], [980, 10], [1520, 11], [2350, 9], [3400, 8]] })), g = [f(K('creak1'), .2, .34, { rate: 1.25, hp: 500 }), f(K('creak2'), .34, .34, { rate: 1.2, hp: 500 })]; return circle([...c, ...g], { sec: 3.9, grain: .22, seed: 4, wobble: .5 }); }], { loop: 1 }],
    'drawer.slide': ['loop', 0, [() => circle([f('fs:364106', .1, .8, { hp: 80 }), f('fs:413026', 1.5, .7, { hp: 80 })], { sec: 3.3, grain: .25, seed: 5, wobble: .2 })], { loop: 1 }],
    'zip.pull': ['loop', 0, [() => circle([f('fs:393454', .6, .65, { hp: 300 }), f('fs:393455', .5, .9, { hp: 300 })], { sec: 3.1, grain: .2, seed: 6, wobble: .15 })], { loop: 1 }],
    'rubber.rubbing': ['loop', -3, [() => circle([f('fs:180943', 3, 2, { hp: 180, lp: 6000 })], { sec: 3.3, grain: .3, seed: 7, wobble: .3 })], { loop: 1 }],
    'water.stir': ['loop', -4, [() => circle([f('fs:391943', .3, 1, { hp: 200 }), f('fs:391943', 2, 1.1, { hp: 200 }), f('fs:391948', .05, .45, { hp: 200 })], { sec: 4.7, grain: .3, seed: 8, wobble: .5 })], { loop: 1 }],
    'watch.tick': ['loop', -9, [watchLoop], { loop: 1 }],
    'cat.purr': ['loop', -8, [() => endless(hp(load('fs:395918').slice(Math.round(9.6 * SR), Math.round(14.2 * SR)), 40), .5)], { loop: 1 }],
    'phone.line': ['loop', -16, [() => { const r = rng(9), o = buf(4.4); add(o, noise(o.length, r), 0, .1); for (let t = 0; t < 4.3; t += -Math.log(1 - r()) / 7) add(o, burst(rr(r, .5, 3), 1700, 1, r), t, r() ** 3); return endless(biquad(biquad(o, 'hp', 420), 'lp', 2400), .5); }], { loop: 1 }],

    // ================= the room and what is outside =================
    'room.tone': ['bed', -1, [() => { const o = brown(17.5, 11, 420), h = biquad(noise(o.length, rng(12)), 'bp', 900, .4), a = rng(13)() * 6; norm(o, 1); for (let i = 0; i < o.length; i++) o[i] = o[i] * (1 + .18 * Math.sin(TAU * i / SR / 7.1 + a)) + h[i] * .012; return endless(hp(o, 45), 2); }], { loop: 1, sheet: 'room', soft: 1 }],
    'rain.light': ['bed', 0, [() => endless(hp(load('fs:402549').slice(Math.round(.2 * SR), Math.round(18.7 * SR)), 180), 2)], { loop: 1, sheet: 'rain' }],
    'rain.hard': ['bed', 5, [() => { const a = hp(load('fs:202636').slice(Math.round(.5 * SR), Math.round(22.5 * SR)), 140), b = hp(load('fs:352419').slice(Math.round(.4 * SR), Math.round(12.4 * SR)), 250); norm(a, 1); norm(b, 1); const c = endless(b, 1.5), o = Float32Array.from(a); for (let i = 0; i < o.length; i++) o[i] += .3 * c[(i * 1) % c.length]; return endless(o, 2); }], { loop: 1, sheet: 'rain' }],
    'wind.low': ['bed', 0, [() => endless(hp(load('fs:180328').slice(Math.round(.4 * SR), Math.round(8.2 * SR)), 70), 1.8)], { loop: 1, sheet: 'wind' }],
    'wind.gust': ['far', -3, [[.7, 1.9], [2.4, 2.6], [7.8, 3.2], [13.2, 3.4]].map(([a, l]) => () => env(f('fs:361414', a, l, { hp: 160, in: .5, out: .9 }), () => 1)), { swell: 1, sheet: 'wind', max: 3.5 }],
    'pane.drop': ['far', -9, T([['fs:394934', .81, .1], ['fs:394934', 2.33, .2], ['fs:394936', 2.12, .16], ['fs:352419', .33, .05], ['fs:352419', 5.02, .06]], { hp: 250, out: .04 }), { sheet: 'room' }],
    'clock.tick': ['far', -7, T([['fs:426221', .765, .1], ['fs:426221', 2.8, .1], ['fs:426221', 4.86, .1]], { hp: 380, out: .05 }), { sheet: 'room' }],
    'clock.tock': ['far', -8, T([['fs:426221', 1.79, .1], ['fs:426221', 3.84, .1], ['fs:426221', 5.85, .1]], { hp: 300, lp: 4200, out: .05 }), { sheet: 'room' }],
    'room.creak': ['far', -7, T([['fs:159645', 4.62, .2], ['fs:159645', 1.28, .3, { rate: .62 }], ['fs:159645', .6, .3, { rate: .7 }]], { hp: 120, lp: 2500, out: .08 }), { soft: 1, sheet: 'room' }],
    'tram.pass': ['far', 2, [() => f('fs:340461', .1, 9.4, { hp: 55, in: 1.5, out: 3 }), () => f('fs:340457', 2, 13, { hp: 55, in: 2.5, out: 4 }), () => f('fs:340460', 8, 8.2, { hp: 55, in: 2, out: 3 })], { swell: 1, sheet: 'tram', max: 13 }],
    'tram.gong': ['far', 0, [[1, 1], [2, 2], [3, 2], [4, 3]].map(([s, n]) => () => gong(s, n)), { sheet: 'tram' }],
    'harbour.horn': ['far', 0, [() => f('fs:371290', .3, 3.4, { hp: 60, lp: 900, in: .25, out: 1 }), () => f('fs:371290', 10.7, 3, { hp: 60, lp: 700, rate: .84, in: .3, out: .9 }), () => f('fs:352374', .4, 4.7, { hp: 60, lp: 800, in: .3, out: .9 })], { swell: 1, sheet: 'room' }],
  };
};

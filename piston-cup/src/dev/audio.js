// Audio lab + verification page (dev/audio.html).
//  * window.__runAll(filter?)  - renders test clips with OfflineAudioContext through the REAL GameAudio graph (same code path as the
//    game: updateCar/update at 60 fps via ctx.suspend), analyses the PCM (FFT) and asserts numerically. Results -> window.__results.
//  * window.__wav(name) -> base64 WAV of a rendered clip ; window.__ready === true when the page is usable.
//  * below the log: a live sandbox (real AudioContext) to listen to the engine, camera modes, SFX, fly-bys.
import { GameAudio } from '../audio/GameAudio.js';
import { ENGINE_WORKLET_SOURCE } from '../audio/engineWorklet.js';
import * as AN from '../audio/analysis.js';

const SR = 48000, C = 343;
const $ = (id) => document.getElementById(id);
const results = [], clips = {}, metrics = {};
window.__results = results; window.__metrics = metrics;

function log(msg, cls) {
  const el = $('log'); const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = msg; el.appendChild(d);
  console.log(msg);
}
function check(name, pass, detail) {
  results.push({ name, pass: !!pass, detail });
  log((pass ? 'PASS  ' : 'FAIL  ') + name + '  |  ' + detail, pass ? 'pass' : 'fail');
}
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const f2 = (v) => v.toFixed(2);
const mono = (L, R) => { const m = new Float32Array(L.length); for (let i = 0; i < L.length; i++) m[i] = 0.5 * (L[i] + R[i]); return m; };

// ---------------------------------------------------------------------------------------------------- scenario renderer
/** Render `dur` seconds through GameAudio on an OfflineAudioContext. frame(t, dt, audio, k) is called at `fps` (simulating the game loop). */
async function renderScenario({ dur, fps = 60, setup, frame, opts = {} }) {
  const ctx = new OfflineAudioContext(2, Math.ceil(dur * SR), SR);
  const audio = new GameAudio(Object.assign({ context: ctx }, opts));
  const ok = await audio.start();
  await audio.loaded;
  if (setup) setup(audio, ctx);
  const dt = 1 / fps, nf = Math.floor(dur * fps) - 1;
  frame(0, dt, audio, 0);
  for (let k = 1; k < nf; k++) ctx.suspend(k * dt).then(() => { frame(k * dt, dt, audio, k); ctx.resume(); });
  const t0 = performance.now();
  const buf = await ctx.startRendering();
  return { L: buf.getChannelData(0), R: buf.getChannelData(1), wall: performance.now() - t0, audio, ok };
}
function save(name, r) { clips[name] = { L: r.L, R: r.R }; }

const LIS = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 } };
const ZERO = { x: 0, y: 0, z: 0 };
function carState(o) {
  return Object.assign({ rpm: 5000, throttle: 1, load: 1, speed: 60, pos: { x: 0, y: 0, z: -8 }, vel: ZERO, isPlayer: true, skid: 0, surface: 0 }, o);
}

// ---------------------------------------------------------------------------------------------------- analysis helpers
function trackF0(x, expectFn, { from = 0.5, to, win = 8192, hop = 4096, tol = 0.12 } = {}) {
  const out = [], end = to || x.length / SR - 0.3;
  for (let t = from; t < end; t += hop / SR) {
    const s = Math.floor(t * SR) - win / 2;
    if (s < 0 || s + win > x.length) continue;
    const m = AN.magSpectrum(x, s, win), fe = expectFn(t);
    const pk = AN.peakIn(m, SR, win, fe * (1 - tol), fe * (1 + tol));
    const fl = AN.floorIn(m, SR, win, fe * 0.4, fe * 4.5) + 1e-9;
    const h = [2, 3, 4].map((k) => AN.levelAt(m, SR, win, pk.f * k, 0.025));
    out.push({ t, fe, fm: pk.f, err: (pk.f - fe) / fe, lv: pk.mag, floor: fl, rel: h.map((v) => AN.db(v / pk.mag)), snr: h.map((v) => AN.db(v / fl)), fsnr: AN.db(pk.mag / fl) });
  }
  return out;
}

function drawSpectrogram(name, x, { fmax = 6000, win = 4096, hop = 512, dbRange = 78, W = 900, H = 260, log: logAxis = false, fmin = 40 } = {}) {
  const S = AN.stft(x, SR, win, hop);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.id = 'spec-' + name; cv.title = name;
  const g = cv.getContext('2d'), img = g.createImageData(W, H);
  let mx = 1e-9; for (const f of S.frames) for (let k = 0; k < f.length; k++) if (f[k] > mx) mx = f[k];
  const STOPS = [[0, [0, 0, 4]], [0.15, [40, 11, 84]], [0.3, [101, 21, 110]], [0.45, [159, 42, 99]], [0.6, [212, 72, 66]], [0.75, [245, 125, 21]], [0.9, [250, 193, 39]], [1, [252, 255, 164]]];
  const cmap = (t) => { t = Math.max(0, Math.min(1, t)); for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) { const a = STOPS[i - 1], b = STOPS[i], u = (t - a[0]) / (b[0] - a[0]); return [0, 1, 2].map((k) => a[1][k] + (b[1][k] - a[1][k]) * u); } return STOPS[7][1]; };
  for (let px = 0; px < W; px++) {
    const fr = S.frames[Math.min(S.frames.length - 1, Math.floor(px / W * S.frames.length))];
    for (let py = 0; py < H; py++) {
      const yy = 1 - py / (H - 1), f = logAxis ? fmin * Math.pow(fmax / fmin, yy) : yy * fmax, kk = f / S.binHz, k0 = Math.floor(kk), t = kk - k0;
      const m = fr[k0] * (1 - t) + (fr[k0 + 1] || 0) * t, c = cmap((20 * Math.log10(m / mx + 1e-9) + dbRange) / dbRange), o = (py * W + px) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = '#fff'; g.font = '11px monospace'; g.fillText(name + '  (0-' + fmax + ' Hz' + (logAxis ? ', log' : '') + ', ' + (S.frames.length * hop / SR).toFixed(1) + ' s)', 6, 12);
  $('specs').appendChild(cv);
}

function clipStats(name, L, R, from = 0, to = L.length) {
  const m = mono(L, R);
  const s = { peak: Math.max(AN.peakAbs(L, from, to), AN.peakAbs(R, from, to)), rms: Math.sqrt(0.5 * (AN.rms(L, from, to) ** 2 + AN.rms(R, from, to) ** 2)), finite: AN.allFinite(L) && AN.allFinite(R), step: AN.maxStep(m, from, to), click: AN.clickRatio(m, from, to) };
  metrics[name] = { peakDb: f1(AN.db(s.peak)), rmsDb: f1(AN.db(s.rms)), maxStep: s.step.toFixed(3), clickRatio: f1(s.click.ratio) };
  return s;
}

// ---------------------------------------------------------------------------------------------------- tests
const TESTS = {};

TESTS.sweep = async () => {
  const dur = 10, rpmAt = (t) => 1000 + 800 * t;
  const r = await renderScenario({
    dur, frame: (t, dt, a) => { a.updateCar('p', carState({ rpm: rpmAt(t), throttle: 1, load: 1 })); a.update(dt, LIS); },
  });
  save('sweep_1000_9000', r);
  const lag = 8 / C + 0.024, m = mono(r.L, r.R);
  const tr = trackF0(m, (t) => rpmAt(t - lag) / 15, { from: 0.6, to: 9.4 });
  const maxErr = Math.max(...tr.map((x) => Math.abs(x.err)));
  const worst = tr.reduce((a, b) => (Math.abs(b.err) > Math.abs(a.err) ? b : a));
  const st = clipStats('sweep', r.L, r.R);
  check('sweep: fundamental tracks rpm/15 within 2%', maxErr < 0.02, `max |err| ${(maxErr * 100).toFixed(2)}% at ${f1(worst.fe)} Hz (${tr.length} windows, ${f1(tr[0].fe)}..${f1(tr[tr.length - 1].fe)} Hz)`);
  const minRel = [0, 1, 2].map((i) => Math.min(...tr.map((x) => x.rel[i]))), minSnr = [0, 1, 2].map((i) => Math.min(...tr.map((x) => x.snr[i])));
  metrics.sweepHarm = { minRelToFundamentalDb: minRel.map(f1), minSnrDb: minSnr.map(f1), medianRel: [0, 1, 2].map((i) => f1(tr.map((x) => x.rel[i]).sort((a, b) => a - b)[tr.length >> 1])) };
  check('sweep: strong 2nd/3rd/4th harmonics (>=12 dB over floor, >= -30 dB re fundamental)', minSnr.every((v) => v >= 12) && minRel.every((v) => v >= -30),
    `min SNR over floor h2/h3/h4 = ${minSnr.map(f1).join('/')} dB ; min level re fundamental = ${minRel.map(f1).join('/')} dB ; median = ${metrics.sweepHarm.medianRel.join('/')} dB`);
  check('sweep: no NaN/Inf', st.finite, 'finite=' + st.finite);
  check('sweep: peak < 0 dBFS (soft-limited)', st.peak < 0.98, 'peak ' + f1(AN.db(st.peak)) + ' dBFS');
  check('sweep: RMS sensible (-32..-8 dBFS)', AN.db(st.rms) > -32 && AN.db(st.rms) < -8, 'rms ' + f1(AN.db(st.rms)) + ' dBFS');
  check('sweep: no clicks (max step < 0.35, local click ratio < 14)', st.step < 0.35 && st.click.ratio < 14, `maxStep ${st.step.toFixed(3)}, clickRatio ${f1(st.click.ratio)} @${st.click.at}`);
  // monotone loudness trend 1000 -> 9000 rpm
  const lv = [1.5, 4, 8].map((t) => AN.rms(m, Math.floor(t * SR), Math.floor((t + 0.5) * SR)));
  check('sweep: louder with rpm', lv[0] < lv[1] && lv[1] < lv[2] * 1.6, 'rms@1.5/4/8 s = ' + lv.map((v) => f1(AN.db(v))).join(' / ') + ' dB');
  drawSpectrogram('sweep 1000-9000 rpm', m, { fmax: 6000 });
};

TESTS.cruise = async () => {
  const rpm = 7000, f0 = rpm / 15;
  const r = await renderScenario({ dur: 3.5, frame: (t, dt, a) => { a.updateCar('p', carState({ rpm, throttle: 0.9, load: 0.85 })); a.update(dt, LIS); } });
  save('cruise_7000', r);
  const m = mono(r.L, r.R), win = 32768, s = Math.floor(1.2 * SR);
  const mag = AN.magSpectrum(m, s, win);
  const pk = AN.peakIn(mag, SR, win, f0 * 0.9, f0 * 1.1);
  const harm = []; for (let k = 1; k <= 12; k++) harm.push(AN.db(AN.levelAt(mag, SR, win, pk.f * k, 0.01)));
  const st = clipStats('cruise', r.L, r.R, Math.floor(0.5 * SR));
  const half = [0.5, 1, 1.5, 2].map((o) => AN.db(AN.levelAt(mag, SR, win, rpm / 60 * o, 0.01)));
  metrics.cruise = { f0Measured: f2(pk.f), f0Expected: f2(f0), harmonicsDb: harm.map(f1), ordersDb_halfFirst: half.map(f1) };
  check('cruise 7000 rpm: fundamental = rpm/15 (466.7 Hz) within 1%', Math.abs(pk.f - f0) / f0 < 0.01, `measured ${f2(pk.f)} Hz vs ${f2(f0)} Hz (${((pk.f / f0 - 1) * 100).toFixed(3)}%)`);
  const floor = AN.floorIn(mag, SR, win, 200, 2500);
  check('cruise: harmonics 2-4 present', [1, 2, 3].every((i) => AN.db(AN.levelAt(mag, SR, win, pk.f * (i + 1), 0.01)) > AN.db(floor) + 15), 'harmonics dB (1..12): ' + harm.map(f1).join(' '));
  check('cruise: level sensible and clean', st.finite && st.peak < 0.98 && AN.db(st.rms) > -30, `rms ${f1(AN.db(st.rms))} dBFS, peak ${f1(AN.db(st.peak))} dBFS`);
  drawSpectrogram('cruise 7000 rpm', m, { fmax: 6000, win: 8192, hop: 1024 });
};

function dopplerExpected(tObs, v, x0, zoff, fsrc) {
  let te = tObs - 0.3;
  for (let i = 0; i < 80; i++) te = tObs - Math.hypot(x0 + v * te, zoff) / C;
  const x = x0 + v * te, rr = Math.hypot(x, zoff), vsd = v * (-x) / rr;
  return fsrc * C / (C - vsd);
}

TESTS.doppler = async () => {
  const v = 85, x0 = -170, zoff = 10, rpm = 7500, dur = 4.2;
  const r = await renderScenario({
    dur, frame: (t, dt, a) => { a.updateCar('fly', carState({ rpm, throttle: 1, load: 1, speed: v, pos: { x: x0 + v * t, y: 0, z: -zoff }, vel: { x: v, y: 0, z: 0 }, isPlayer: false })); a.update(dt, LIS); },
  });
  save('doppler_flyby_85ms', r);
  const detune = r.audio.cars.get('fly').detune, fsrc = rpm / 15 * (1 + detune);
  const m = mono(r.L, r.R);
  const tr = trackF0(m, (t) => dopplerExpected(t, v, x0, zoff, fsrc), { from: 0.3, to: 3.9, win: 4096, hop: 2048, tol: 0.2 });
  const far = tr.filter((x) => Math.abs(x0 + v * (x.t - 0.3) /* approx car position */) > 40);
  const maxErr = Math.max(...far.map((x) => Math.abs(x.err)));
  const approach = tr.find((x) => x.t > 0.45), recede = [...tr].reverse().find((x) => x.t < 3.75);
  const ratio = approach.fm / recede.fm, expRatio = approach.fe / recede.fe, theory = (C + v) / (C - v);
  metrics.doppler = { fsrc: f2(fsrc), approachHz: f1(approach.fm), recedeHz: f1(recede.fm), measuredRatio: f2(ratio), expectedRatioAtThoseTimes: f2(expRatio), theoryRatio: f2(theory), maxErrPct: f2(maxErr * 100) };
  check('doppler: tracks exact retarded-time shift (|err| < 1.5% away from passby)', maxErr < 0.015, `max err ${f2(maxErr * 100)}% over ${far.length} windows ; approach ${f1(approach.fm)} Hz, recede ${f1(recede.fm)} Hz (source ${f1(fsrc)} Hz)`);
  check('doppler: approach/recede ratio ~ (c+v)/(c-v)', Math.abs(ratio / expRatio - 1) < 0.02 && ratio > 1.5 && ratio < theory * 1.01, `measured ${f2(ratio)} vs geometric expectation ${f2(expRatio)} (theory limit ${f2(theory)})`);
  // level peaks at closest approach (observer time ~ 2.03 s) and stereo moves left -> right
  const win = Math.floor(0.1 * SR), lvl = (t) => AN.rms(m, Math.floor(t * SR) - win / 2, Math.floor(t * SR) + win / 2);
  const tl = []; for (let t = 0.2; t < 4.0; t += 0.05) tl.push([t, lvl(t)]);
  const peakT = tl.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const lrDb = (t) => AN.db(AN.rms(r.L, Math.floor(t * SR) - win / 2, Math.floor(t * SR) + win / 2) / (AN.rms(r.R, Math.floor(t * SR) - win / 2, Math.floor(t * SR) + win / 2) + 1e-9));
  metrics.dopplerLevel = { peakTime: f2(peakT), lvAtPeakDb: f1(AN.db(lvl(peakT))), lvAt0_8sDb: f1(AN.db(lvl(0.8))), lvAt3_5sDb: f1(AN.db(lvl(3.5))), L_over_R_early_dB: f1(lrDb(0.8)), L_over_R_late_dB: f1(lrDb(3.4)) };
  check('doppler: loudest at closest approach, >12 dB louder than at ~85 m', Math.abs(peakT - 2.03) < 0.25 && AN.db(lvl(peakT)) - AN.db(lvl(0.8)) > 12, `peak at ${f2(peakT)} s (expected ~2.03), ${f1(AN.db(lvl(peakT)) - AN.db(lvl(0.8)))} dB above approach level`);
  check('doppler: pans left -> right', lrDb(0.8) > 3 && lrDb(3.4) < -3, `L/R early ${f1(lrDb(0.8))} dB, late ${f1(lrDb(3.4))} dB`);
  const st = clipStats('doppler', r.L, r.R);
  check('doppler: clean (finite, no clipping, no clicks)', st.finite && st.peak < 0.98 && st.click.ratio < 14, `peak ${f1(AN.db(st.peak))} dBFS, clickRatio ${f1(st.click.ratio)} maxStep ${st.step.toFixed(3)}`);
  drawSpectrogram('doppler fly-by 85 m/s (7500 rpm)', m, { fmax: 4000, win: 2048, hop: 256 });
  // TV mode: Doppler emphasised (c/1.35)
  const r2 = await renderScenario({
    dur, setup: (a) => a.setCameraMode('tv'),
    frame: (t, dt, a) => { a.updateCar('fly', carState({ rpm, speed: v, pos: { x: x0 + v * t, y: 0, z: -30 }, vel: { x: v, y: 0, z: 0 }, isPlayer: false })); a.update(dt, LIS); },
  });
  save('doppler_flyby_tv', r2);
  const m2 = mono(r2.L, r2.R), fs2 = rpm / 15 * (1 + r2.audio.cars.get('fly').detune);
  const t2 = trackF0(m2, () => fs2, { from: 0.5, to: 3.6, win: 4096, hop: 2048, tol: 0.45 });
  const ap2 = t2.find((x) => x.t > 0.6), re2 = [...t2].reverse().find((x) => x.t < 3.5);
  check('tv mode: Doppler emphasised vs chase mode', ap2.fm / re2.fm > ratio * 1.12, `tv approach/recede ratio ${f2(ap2.fm / re2.fm)} vs chase ${f2(ratio)}`);
};

TESTS.impacts = async () => {
  const names = ['impact-wall', 'impact-car', 'scrape', 'gear', 'pit-gun', 'horn', 'flag', 'ui-click', 'ui-confirm', 'countdown-beep', 'countdown-go', 'crowd-cheer', 'crowd-gasp'];
  // wall impact in detail (full intensity), plus a soft one
  const wall = await renderScenario({ dur: 2.2, frame: (t, dt, a, k) => { if (k === 6) a.playSfx('impact-wall', { intensity: 1 }); a.update(dt, LIS); } });
  save('impact_wall', wall);
  const m = mono(wall.L, wall.R), i0 = Math.floor(0.09 * SR), st = clipStats('impact-wall', wall.L, wall.R);
  const mag = AN.magSpectrum(m, i0, 8192);
  const lo = AN.bandRms(mag, SR, 8192, 25, 150), mid = AN.bandRms(mag, SR, 8192, 1000, 6000);
  let pk = 0, pki = 0; for (let i = i0; i < m.length; i++) if (Math.abs(m[i]) > pk) { pk = Math.abs(m[i]); pki = i; }
  let tDecay = 0; for (let i = pki; i < m.length - 480; i += 480) { if (AN.rms(m, i, i + 480) < pk * 0.01) { tDecay = (i - pki) / SR; break; } }
  metrics.wall = { peakDb: f1(AN.db(pk)), lowBandDb: f1(AN.db(lo)), crunchBandDb: f1(AN.db(mid)), decayTo40dB_s: f2(tDecay), peakAt_s: f2(pki / SR) };
  check('impact-wall: thud + crunch (energy <150 Hz and 1-6 kHz both present)', lo > 0.01 && mid > 0.002 && AN.db(lo) - AN.db(mid) < 40, `low ${f1(AN.db(lo))} dB, crunch band ${f1(AN.db(mid))} dB`);
  check('impact-wall: transient, decays naturally (0.2-1.8 s to -40 dB)', tDecay > 0.2 && tDecay < 1.8, `peak ${f1(AN.db(pk))} dBFS, decay to -40 dB in ${f2(tDecay)} s`);
  check('impact-wall: no clipping/NaN', st.finite && st.peak < 0.98, `peak ${f1(AN.db(st.peak))} dBFS`);
  drawSpectrogram('wall impact', m, { fmax: 12000, win: 1024, hop: 64, log: true, fmin: 40, H: 220 });
  // everything else: smoke metrics
  const rows = [];
  for (const n of names) {
    const r = await renderScenario({ dur: n === 'crowd-cheer' ? 5.2 : 3.0, frame: (t, dt, a, k) => { if (k === 6) a.playSfx(n, { intensity: 0.9 }); if (n === 'scrape' && k > 6 && k < 80) a.playSfx(n, { intensity: 0.9 }); a.update(dt, LIS); } });
    save('sfx_' + n, r);
    const s = clipStats('sfx:' + n, r.L, r.R);
    rows.push([n, s]);
    check('sfx ' + n + ': audible, finite, < 0 dBFS', s.finite && s.peak < 0.98 && AN.db(s.rms) > -62 && s.peak > 0.02, `peak ${f1(AN.db(s.peak))} dBFS, rms ${f1(AN.db(s.rms))} dBFS`);
  }
};

TESTS.tyres = async () => {
  const dur = 5, skidAt = (t) => Math.min(1, t / 4);
  const r = await renderScenario({ dur, frame: (t, dt, a) => { a.updateCar('p', carState({ rpm: 3500, throttle: 0.25, load: 0.25, speed: 60, skid: skidAt(t) })); a.update(dt, LIS); } });
  save('tyre_squeal_ramp', r);
  const m = mono(r.L, r.R), band = [];
  for (let t = 0.5; t <= 4.5; t += 0.5) { const mag = AN.magSpectrum(m, Math.floor(t * SR) - 4096, 8192); band.push({ t, db: AN.db(AN.bandRms(mag, SR, 8192, 700, 3500)), tonal: AN.peakIn(mag, SR, 8192, 600, 3000).mag / (AN.floorIn(mag, SR, 8192, 600, 3000) + 1e-9) }); }
  const rise = band[band.length - 1].db - band[0].db;
  let mono_ = 0; for (let i = 1; i < band.length; i++) if (band[i].db >= band[i - 1].db - 1.5) mono_++;
  metrics.tyres = { bandDb: band.map((b) => f1(b.db)), tonalRatioAtEnd: f1(band[band.length - 1].tonal), riseDb: f1(rise) };
  check('tyre squeal: band energy rises with skid (>= 12 dB, monotone)', rise >= 12 && mono_ === band.length - 1, `700-3500 Hz band: ${band.map((b) => f1(b.db)).join(' ')} dB (rise ${f1(rise)} dB)`);
  check('tyre squeal: tonal (peak/median > 8 in 600-3000 Hz)', band[band.length - 1].tonal > 8, 'peak/median ratio ' + f1(band[band.length - 1].tonal));
  const st = clipStats('tyres', r.L, r.R);
  check('tyre squeal: clean', st.finite && st.peak < 0.98 && st.click.ratio < 14, `peak ${f1(AN.db(st.peak))} dBFS, clickRatio ${f1(st.click.ratio)}`);
  drawSpectrogram('tyre squeal ramp (asphalt)', m, { fmax: 5000, win: 4096, hop: 512 });
  // dirt: same skid on grass -> low-frequency rumble character, no tonal squeal
  const mk = (surface) => renderScenario({ dur: 3, frame: (t, dt, a) => { a.updateCar('p', carState({ rpm: 3500, throttle: 0.25, load: 0.25, speed: 60, skid: 0.8, surface })); a.update(dt, LIS); } });
  const asph = await mk(0), grass = await mk(3), sand = await mk(4);
  save('tyre_grass', grass); save('tyre_sand', sand);
  const feat = (x) => { const mm = mono(x.L, x.R), mag = AN.magSpectrum(mm, Math.floor(1.2 * SR), 32768); return { tonal: AN.peakIn(mag, SR, 32768, 600, 3000).mag / (AN.floorIn(mag, SR, 32768, 600, 3000) + 1e-9), hi: AN.db(AN.bandRms(mag, SR, 32768, 900, 3000)), lo: AN.db(AN.bandRms(mag, SR, 32768, 40, 400)) }; };
  const fa = feat(asph), fg = feat(grass), fs = feat(sand);
  metrics.dirt = { asphaltTonal: f1(fa.tonal), grassTonal: f1(fg.tonal), sandTonal: f1(fs.tonal), asphaltHiMinusLo: f1(fa.hi - fa.lo), grassHiMinusLo: f1(fg.hi - fg.lo) };
  check('surface: grass/sand are rumbly (less tonal, less top end than asphalt squeal)', fg.tonal < fa.tonal * 0.7 && (fg.hi - fg.lo) < (fa.hi - fa.lo) - 3, `tonal asphalt/grass/sand = ${f1(fa.tonal)}/${f1(fg.tonal)}/${f1(fs.tonal)}; hi-lo dB asphalt ${f1(fa.hi - fa.lo)} grass ${f1(fg.hi - fg.lo)}`);
};

TESTS.limiter = async () => {
  const r = await renderScenario({ dur: 3.2, frame: (t, dt, a) => { a.updateCar('p', carState({ rpm: 9000, throttle: 1, load: 1, spec: { cylinders: 8, idleRpm: 1000, maxRpm: 9000 } })); a.update(dt, LIS); } });
  save('limiter_9000', r);
  const m = mono(r.L, r.R), hop = Math.floor(0.005 * SR), env = [];
  for (let i = Math.floor(0.8 * SR); i + hop < m.length - SR * 0.2; i += hop) env.push(AN.rms(m, i, i + hop));
  const mean = env.reduce((a, b) => a + b, 0) / env.length, n = 1 << Math.floor(Math.log2(env.length)), re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = env[i] - mean;
  AN.fft(re, im);
  let bi = 3, bm = 0; const binHz = (1 / 0.005) / n;
  for (let k = Math.ceil(4 / binHz); k < Math.floor(40 / binHz); k++) { const a = Math.hypot(re[k], im[k]); if (a > bm) { bm = a; bi = k; } }
  const sorted = [...env].sort((a, b) => a - b), depth = AN.db(sorted[Math.floor(sorted.length * 0.95)] / (sorted[Math.floor(sorted.length * 0.1)] + 1e-9));
  const mag = AN.magSpectrum(m, Math.floor(1.0 * SR), 16384), pk = AN.peakIn(mag, SR, 16384, 500, 700);
  metrics.limiter = { modulationHz: f1(bi * binHz), depthDb: f1(depth), f0: f1(pk.f) };
  check('rev limiter: ignition-cut stutter 8-20 Hz with >= 6 dB depth', bi * binHz > 8 && bi * binHz < 20 && depth > 6, `envelope modulation ${f1(bi * binHz)} Hz, depth ${f1(depth)} dB`);
  check('rev limiter: pitch stays at limit (600 Hz +-3%)', Math.abs(pk.f - 600) / 600 < 0.03, `peak ${f1(pk.f)} Hz`);
  drawSpectrogram('rev limiter 9000 rpm', m, { fmax: 3000, win: 2048, hop: 256 });
};

TESTS.throttle = async () => {
  // on/off-throttle tonal difference + lift-off crackle
  const ctlAt = (t) => (t < 1.5 ? { thr: 1, ld: 1 } : { thr: 0, ld: 0 });
  const r = await renderScenario({ dur: 4.5, frame: (t, dt, a) => { const c = ctlAt(t); a.updateCar('p', carState({ rpm: t < 1.5 ? 7000 : 7000 - (t - 1.5) * 1100, throttle: c.thr, load: c.ld })); a.update(dt, LIS); } });
  save('throttle_lift', r);
  const m = mono(r.L, r.R);
  const seg = (a, b) => ({ rms: AN.rms(m, Math.floor(a * SR), Math.floor(b * SR)), cen: AN.spectralCentroid(AN.magSpectrum(m, Math.floor(a * SR), 16384), SR, 16384, 60, 8000) });
  const on = seg(0.8, 1.4), off = seg(2.2, 3.4);
  // crackle: count short transients during overrun
  const hop = Math.floor(0.002 * SR), env = [];
  for (let i = Math.floor(1.9 * SR); i + hop < Math.floor(4.2 * SR); i += hop) env.push(AN.rms(m, i, i + hop));
  const med = env.slice().sort((a, b) => a - b)[env.length >> 1]; let pops = 0, last = -99;
  for (let i = 1; i < env.length - 1; i++) if (env[i] > med * 3.2 && env[i] >= env[i - 1] && env[i] > env[i + 1] && i - last > 6) { pops++; last = i; }
  metrics.throttle = { onRmsDb: f1(AN.db(on.rms)), offRmsDb: f1(AN.db(off.rms)), onCentroid: f1(on.cen), offCentroid: f1(off.cen), popsInOverrun: pops };
  check('throttle: lift-off is quieter (>= 6 dB) and darker', AN.db(on.rms) - AN.db(off.rms) > 6 && off.cen < on.cen, `on ${f1(AN.db(on.rms))} dB / centroid ${f1(on.cen)} Hz ; off ${f1(AN.db(off.rms))} dB / ${f1(off.cen)} Hz`);
  check('throttle: overrun crackle/pops present (>= 3 in 2.3 s)', pops >= 3, pops + ' pops detected');
  const st = clipStats('throttle', r.L, r.R);
  check('throttle: clean', st.finite && st.peak < 0.98 && st.click.ratio < 16, `peak ${f1(AN.db(st.peak))} dBFS clickRatio ${f1(st.click.ratio)}`);
  drawSpectrogram('throttle lift-off at 1.5 s', m, { fmax: 5000, win: 2048, hop: 256 });
};

TESTS.shift = async () => {
  // simulated upshift: rpm drops 7500 -> 5300 over 0.12 s at t=1.0 (no gear field -> inferred)
  const rpmAt = (t) => (t < 1.0 ? 7500 : t < 1.12 ? 7500 - (t - 1.0) / 0.12 * 2200 : 5300 + (t - 1.12) * 1500);
  const r = await renderScenario({ dur: 2.2, frame: (t, dt, a) => { a.updateCar('p', carState({ rpm: rpmAt(t), throttle: 1, load: 1 })); a.update(dt, LIS); } });
  save('upshift', r);
  const m = mono(r.L, r.R), win = Math.floor(0.02 * SR);
  const rm = (t) => AN.rms(m, Math.floor(t * SR), Math.floor(t * SR) + win);
  const before = rm(0.9), dip = Math.min(...[1.02, 1.04, 1.06, 1.08, 1.1, 1.12, 1.14].map(rm)), after = rm(1.4);
  metrics.shift = { beforeDb: f1(AN.db(before)), dipDb: f1(AN.db(dip)), afterDb: f1(AN.db(after)) };
  check('upshift: brief torque cut (dip >= 4 dB) then recovery', AN.db(before) - AN.db(dip) > 4 && AN.db(after) - AN.db(dip) > 3, `before ${f1(AN.db(before))}, dip ${f1(AN.db(dip))}, after ${f1(AN.db(after))} dB`);
  const st = clipStats('shift', r.L, r.R);
  check('upshift: no clicks', st.click.ratio < 16 && st.step < 0.4, `clickRatio ${f1(st.click.ratio)} maxStep ${st.step.toFixed(3)}`);
};

TESTS.modes = async () => {
  const feats = {};
  for (const mode of ['chase', 'hood', 'bumper', 'tv']) {
    const tvz = mode === 'tv' ? -60 : -8;
    const r = await renderScenario({
      dur: 2.4, setup: (a) => a.setCameraMode(mode),
      frame: (t, dt, a) => { a.updateCar('p', carState({ rpm: 6500, throttle: 1, load: 1, pos: { x: 0, y: 0, z: tvz } })); a.updateCar('o', carState({ rpm: 7000, throttle: 1, load: 1, isPlayer: false, pos: { x: 14, y: 0, z: -40 } })); a.update(dt, LIS); },
    });
    save('mode_' + mode, r);
    const m = mono(r.L, r.R), mag = AN.magSpectrum(m, Math.floor(1.0 * SR), 32768);
    feats[mode] = { rms: AN.rms(m, Math.floor(0.8 * SR)), cen: AN.spectralCentroid(mag, SR, 32768, 40, 12000), lo: AN.bandRms(mag, SR, 32768, 60, 250), hi: AN.bandRms(mag, SR, 32768, 2000, 8000) };
  }
  metrics.modes = Object.fromEntries(Object.entries(feats).map(([k, v]) => [k, { rmsDb: f1(AN.db(v.rms)), centroidHz: f1(v.cen), lowMinusHighDb: f1(AN.db(v.lo) - AN.db(v.hi)) }]));
  const F = feats;
  check('camera: hood louder than chase', F.hood.rms > F.chase.rms * 1.15, `hood ${f1(AN.db(F.hood.rms))} dB vs chase ${f1(AN.db(F.chase.rms))} dB`);
  check('camera: hood boomy (darker, more low-end vs highs than chase)', F.hood.cen < F.chase.cen * 0.8 && AN.db(F.hood.lo) - AN.db(F.hood.hi) > AN.db(F.chase.lo) - AN.db(F.chase.hi) + 5, `centroid hood ${f1(F.hood.cen)} vs chase ${f1(F.chase.cen)} Hz`);
  check('camera: bumper raw & bright (centroid >= chase, louder than chase)', F.bumper.cen >= F.chase.cen * 0.97 && F.bumper.rms > F.chase.rms, `bumper ${f1(F.bumper.cen)} Hz / ${f1(AN.db(F.bumper.rms))} dB`);
  check('camera: tv distant (quieter than hood/bumper, band-limited vs bumper)', F.tv.rms < F.hood.rms && F.tv.rms < F.bumper.rms && F.tv.cen < F.bumper.cen, `tv ${f1(AN.db(F.tv.rms))} dB / ${f1(F.tv.cen)} Hz`);
};

TESTS.many = async () => {
  const N = 40, R = 300, om = 80 / R;
  const pos = (i, t) => { const th = i / N * 2 * Math.PI + om * t; return { x: R * Math.cos(th), y: 0, z: R * Math.sin(th) }; };
  const vel = (i, t) => { const th = i / N * 2 * Math.PI + om * t; return { x: -80 * Math.sin(th), y: 0, z: 80 * Math.cos(th) }; };
  let maxVoiced = 0;
  const lis = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 } };
  const t0 = performance.now();
  const r = await renderScenario({
    dur: 9, setup: (a) => a.setCameraMode('tv'),
    frame: (t, dt, a) => {
      for (let i = 0; i < N; i++) a.updateCar('car' + i, carState({ rpm: 6000 + 40 * i, throttle: 1, load: 0.9, speed: 80, pos: pos(i, t), vel: vel(i, t), isPlayer: i === 0, skid: i % 7 === 0 ? 0.3 : 0 }));
      lis.pos.x = 250 * Math.cos(t * 0.3); lis.pos.z = 250 * Math.sin(t * 0.3); lis.forward.x = -Math.cos(t * 0.3); lis.forward.z = -Math.sin(t * 0.3);
      a.update(dt, lis); maxVoiced = Math.max(maxVoiced, a.getStats().voiced);
    },
  });
  save('many_cars_40', r);
  const st = clipStats('many', r.L, r.R, Math.floor(0.3 * SR));
  check('40 cars: voices capped at 8', maxVoiced <= 8 && maxVoiced >= 5, 'max voiced ' + maxVoiced);
  check('40 cars: finite, no clipping, no voice-swap clicks', st.finite && st.peak < 0.98 && st.click.ratio < 16 && st.step < 0.45, `peak ${f1(AN.db(st.peak))} dBFS, clickRatio ${f1(st.click.ratio)} maxStep ${st.step.toFixed(3)} rms ${f1(AN.db(st.rms))} dBFS`);
  drawSpectrogram('40 cars (tv mode, orbiting)', mono(r.L, r.R), { fmax: 4000, win: 4096, hop: 1024 });
  metrics.manyWallMs = f1(performance.now() - t0);
};

TESTS.fallback = async () => {
  const rpmAt = (t) => 1500 + 1000 * t;
  const r = await renderScenario({ dur: 6, opts: { forceFallback: true }, frame: (t, dt, a) => { a.updateCar('p', carState({ rpm: rpmAt(t), throttle: 1, load: 1, pos: { x: 0, y: 0, z: -1 } })); a.update(dt, LIS); } });
  save('fallback_sweep', r);
  const m = mono(r.L, r.R), tr = trackF0(m, (t) => rpmAt(t - 0.05) / 15, { from: 0.8, to: 5.4 });
  const maxErr = Math.max(...tr.map((x) => Math.abs(x.err))), st = clipStats('fallback', r.L, r.R);
  check('fallback engine (no worklet): fundamental within 3%', maxErr < 0.03 && st.finite && r.audio.getStats().fallback, `max err ${f2(maxErr * 100)}%, rms ${f1(AN.db(st.rms))} dBFS, fallback=${r.audio.getStats().fallback}`);
};

TESTS.robust = async () => {
  // 1. no AudioContext at all -> silent no-op, never throws
  const savedAC = window.AudioContext, savedW = window.webkitAudioContext;
  let threw = null;
  try {
    window.AudioContext = undefined; window.webkitAudioContext = undefined;
    const g = new GameAudio();
    const ok = await g.start();
    g.updateCar('a', carState({})); g.update(0.016, LIS); g.playSfx('impact-wall'); g.setCameraMode('hood'); g.setMuted(true); g.setVolumes({ master: 0.5 }); g.removeCar('a'); g.setZone('stands');
    if (ok) threw = 'start() should be false without AudioContext';
  } catch (e) { threw = 'threw: ' + e.message; } finally { window.AudioContext = savedAC; window.webkitAudioContext = savedW; }
  check('robust: no AudioContext -> silent no-op, never throws', threw === null, threw || 'ok');
  // 2. garbage input + idempotent start + before-start calls
  threw = null;
  try {
    const ctx = new OfflineAudioContext(2, SR, SR), g = new GameAudio({ context: ctx });
    g.updateCar('x', { rpm: NaN, throttle: Infinity, load: undefined, pos: { x: NaN, y: 0, z: 1e30 }, vel: null, skid: -5, surface: 99 }); g.update(NaN, null); g.playSfx('nope'); g.playSfx('impact-wall');
    const p1 = g.start(), p2 = g.start(); await Promise.all([p1, p2]);
    if (p1 !== p2) threw = 'start() not idempotent';
    await g.loaded;
    for (let i = 0; i < 20; i++) { g.updateCar('x', { rpm: i % 2 ? NaN : 1e9, throttle: NaN, pos: { x: NaN }, vel: { x: Infinity }, skid: NaN, surface: -1 }); g.updateCar('y', { rpm: 3000, pos: { x: 1, y: 2, z: 3 } }); g.update(i % 3 ? 0.016 : -1, { pos: { x: NaN }, forward: { x: 0, y: 0, z: 0 } }); }
    g.playSfx('impact-wall', { intensity: NaN, pos: { x: NaN } }); g.playSfx(undefined); g.setCameraMode('bogus'); g.setVolumes({ master: NaN, engine: 'x' }); g.removeCar('nonexistent');
    const buf = await ctx.startRendering();
    if (!AN.allFinite(buf.getChannelData(0))) threw = 'NaN in output after garbage input';
  } catch (e) { threw = 'threw: ' + e.message; }
  check('robust: garbage input / calls before start / double start -> finite output, no throw', threw === null, threw || 'ok');
  // 3. mute -> silence
  const rm = await renderScenario({ dur: 1.5, setup: (a) => a.setMuted(true), frame: (t, dt, a, k) => { a.updateCar('p', carState({})); if (k === 5) a.playSfx('impact-wall'); a.update(dt, LIS); } });
  const pm = Math.max(AN.peakAbs(rm.L, Math.floor(0.3 * SR)), AN.peakAbs(rm.R, Math.floor(0.3 * SR)));
  check('robust: setMuted(true) silences everything', pm < 1e-3, 'peak after mute ' + f1(AN.db(pm)) + ' dBFS');
};

// ---------------------------------------------------------------------------------------------------- CPU
function benchProcessor(nVoices, seconds = 10, reps = 4) {
  let Cls = null; const g = class { constructor() { this.port = { postMessage() {} }; } };
  new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', ENGINE_WORKLET_SOURCE)(g, (n, c) => { Cls = c; }, SR);
  const voices = [], P = [];
  const names = { rpm: 7000, throttle: 1, load: 1, skid: 0.2, dirt: 0, speed: 80, gain: 0.5, delay: 0.05, drate: -0.1, pan: 0.3, front: 1, lp: 12000, active: 1, reset: 1, shift: 0, lod: 1, seed: 1, maxRpm: 9000, idleRpm: 1000, cyl: 8 };
  for (let v = 0; v < nVoices; v++) { voices.push(new Cls()); const p = {}; for (const k in names) p[k] = new Float32Array([names[k]]); p.seed[0] = v + 1; p.lod[0] = v < 4 ? 1 : 0; P.push(p); }
  const bl = new Float32Array(128), br = new Float32Array(128), out = [[bl, br]], blocks = Math.floor(seconds * SR / 128);
  let best = 1e9;
  for (let r = 0; r < reps; r++) {
    const t0 = performance.now();
    for (let b = 0; b < blocks; b++) for (let v = 0; v < nVoices; v++) { P[v].rpm[0] = 7000 + 800 * Math.sin(b * 0.01 + v); P[v].delay[0] = 0.05 + 0.0001 * (b % 100); voices[v].process([], out, P[v]); }
    best = Math.min(best, performance.now() - t0);
  }
  return best / (seconds * 1000) * 100;
}
TESTS.cpu = async () => {
  const one = benchProcessor(1), eight = benchProcessor(8), twelve = benchProcessor(12);
  metrics.cpu = { worklet1VoicePctCore: f2(one), worklet8VoicesPctCore: f2(eight), worklet12VoicesPctCore: f2(twelve) };
  check('CPU: 8 voices < 3% of one core (DSP in Chromium V8, steady state)', eight < 3, `1 voice ${f2(one)}%, 8 voices (4 full + 4 lite) ${f2(eight)}%, 12 voices ${f2(twelve)}%`);
  // whole graph offline (includes ambience, EQ, compressor, per-frame JS)
  const mk = (n) => renderScenario({ dur: 8, frame: (t, dt, a) => { for (let i = 0; i < n; i++) a.updateCar('c' + i, carState({ rpm: 6000 + 100 * i, isPlayer: i === 0, pos: { x: 6 * i - 20, y: 0, z: -12 - 3 * i }, vel: { x: 30, y: 0, z: 0 } })); a.update(dt, LIS); } });
  await mk(8); const base = await mk(0), full = await mk(8), full40 = await mk(40);
  metrics.cpu.graphOffline8CarsPctCore = f1((full.wall - base.wall) / 8000 * 100); metrics.cpu.graphOffline40CarsPctCore = f1((full40.wall - base.wall) / 8000 * 100); metrics.cpu.baseGraphPctCore = f1(base.wall / 8000 * 100);
  log(`   whole offline graph: ambience-only ${f1(base.wall / 8000 * 100)}% core, +8 cars ${f1((full.wall - base.wall) / 8000 * 100)}%, +40 cars (8 voiced) ${f1((full40.wall - base.wall) / 8000 * 100)}% (includes suspend/resume overhead of the harness)`);
};

// ---------------------------------------------------------------------------------------------------- runner
window.__runAll = async (filter) => {
  const names = Object.keys(TESTS).filter((n) => !filter || filter.split(',').includes(n));
  for (const n of names) {
    log('--- ' + n);
    const t0 = performance.now();
    try { await TESTS[n](); } catch (e) { check(n + ': test crashed', false, (e && e.stack) || String(e)); }
    log('    (' + f1(performance.now() - t0) + ' ms)');
  }
  const fails = results.filter((r) => !r.pass).length;
  log(`=== ${results.length - fails}/${results.length} checks passed`, fails ? 'fail' : 'pass');
  window.__summary = { total: results.length, fails };
  return { total: results.length, fails, results, metrics };
};
window.__clipNames = () => Object.keys(clips);
window.__wav = (name) => {
  const c = clips[name]; if (!c) return null;
  const u8 = AN.wavEncode16([c.L, c.R], SR); let s = ''; const CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  return btoa(s);
};
window.__specIds = () => Array.from(document.querySelectorAll('#specs canvas')).map((c) => c.id);
window.__png = (id) => $(id).toDataURL('image/png');

// ---------------------------------------------------------------------------------------------------- live sandbox
let live = null, liveT = 0, raf = 0, flyT = -1, pack = false;
function startLive() {
  if (live) return;
  live = new GameAudio();
  live.start().then((ok) => { log(ok ? 'live audio started: worklet=' + live.workletOk + ' state=' + live.ctx.state : 'live audio unavailable'); });
  let last = performance.now();
  const loop = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; liveT += dt;
    const rpm = +$('s-rpm').value, thr = +$('s-thr').value / 100, skid = +$('s-skid').value / 100;
    live.updateCar('me', carState({ rpm, throttle: thr, load: thr, skid, speed: rpm / 100 }));
    if (flyT >= 0) { flyT += dt; const x = -170 + 85 * flyT; live.updateCar('fly', carState({ rpm: 7500, speed: 85, isPlayer: false, pos: { x, y: 0, z: -10 }, vel: { x: 85, y: 0, z: 0 } })); if (flyT > 4) { live.removeCar('fly'); flyT = -1; } }
    if (pack) for (let i = 0; i < 12; i++) { const s = 3 + i * 0.4, x = ((liveT * (60 + i * 3) + i * 70) % 400) - 200; live.updateCar('ai' + i, carState({ rpm: 6500 + i * 120, speed: 60 + i * 3, isPlayer: false, pos: { x, y: 0, z: -14 - (i % 3) * 5 }, vel: { x: 60 + i * 3, y: 0, z: 0 } })); }
    live.update(dt, LIS);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}
function buildUI() {
  $('b-start').onclick = startLive;
  $('b-mute').onclick = () => { if (live) { live.setMuted(!live.muted); $('b-mute').textContent = live.muted ? 'unmute' : 'mute'; } };
  $('s-rpm').oninput = () => { $('v-rpm').textContent = $('s-rpm').value; };
  for (const m of ['chase', 'hood', 'bumper', 'tv']) { const b = document.createElement('button'); b.textContent = 'cam: ' + m; b.onclick = () => live && live.setCameraMode(m); $('modes').appendChild(b); }
  for (const n of ['impact-wall', 'impact-car', 'scrape', 'gear', 'pit-gun', 'horn', 'flag', 'ui-click', 'ui-confirm', 'countdown-beep', 'countdown-go', 'crowd-cheer', 'crowd-gasp']) {
    const b = document.createElement('button'); b.textContent = n; b.onclick = () => live && live.playSfx(n, { intensity: 0.9 }); $('sfx').appendChild(b);
  }
  $('b-fly').onclick = () => { flyT = 0; };
  $('b-pack').onclick = () => { pack = !pack; if (!pack && live) for (let i = 0; i < 12; i++) live.removeCar('ai' + i); };
}
buildUI();
window.__ready = true;

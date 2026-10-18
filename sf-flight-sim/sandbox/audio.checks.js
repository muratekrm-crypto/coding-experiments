// Offline audio checks: every scripted flight (audio.scripts.js) is rendered through the REAL
// audio system inside an OfflineAudioContext, then measured — levels, clipping, NaN, clicks,
// dominant/physical frequencies, band-energy changes, doppler — and drawn as a spectrogram.
// Speech goes to a recording fake synth so callouts/ATC can be checked too.
import { AudioSystem } from '../src/audio/index.js';
import { renderOffline, mono } from '../src/audio/offline.js';
import {
  rms, peak, countNonFinite, toDb, powerSpectrum, bandPower, toneProminence, harmonicity, spectralCentroid, stft, localClickScore, hfSpikeDb, maxDropDb, maxRiseDb,
} from '../src/audio/analysis.js';
import { pistonFiringHz, fanBladePassHz, fanShaftHz, JET_PROFILES, travelDelay } from '../src/audio/curves.js';
import { SCRIPTS, createRun, createAudioTestContext, loadConfigs, loadRunways } from './audio.scripts.js';
import { rng } from '../src/audio/buffers.js';

const SR = 44100;

/** Speech engine stand-in: records utterances (sim time), "speaks" them instantly. */
function createRecordingSynth(clock) {
  const log = [];
  return {
    log,
    paused: false,
    getVoices: () => [],
    addEventListener() {},
    cancel() {},
    resume() {},
    speak(u) {
      log.push({ t: Math.round(clock() * 100) / 100, text: u.text });
      queueMicrotask(() => u.onend?.());
    },
  };
}
class FakeUtterance {
  constructor(text) {
    this.text = text;
  }
}

/** Renders one script; returns { script, buffer, x (mono), log (per-frame state), speech, perf }. */
export async function renderScript(script, { configs, runways, fps = 60 } = {}) {
  configs ??= await loadConfigs();
  runways ??= await loadRunways();
  const ctx = createAudioTestContext({ runways });
  const synth = createRecordingSynth(() => ctx.time.elapsed);
  const log = [];
  let sys = null;
  let run = null;
  const res = await renderOffline({
    seconds: script.seconds,
    sampleRate: SR,
    fps,
    setup(ac) {
      run = createRun(script, ctx, configs, runways);
      // seeded: every random variation (loop offsets, bumps, debris, radio gaps, ATC) repeats exactly
      sys = new AudioSystem(ctx, { audioContext: ac, listen: false, synth, Utterance: FakeUtterance, now: () => ctx.time.elapsed, random: rng(script.seed ?? 1234), seed: 77 });
      return null;
    },
    tick(_, t, dt) {
      run.step(t, dt);
      sys.update(ctx.paused ? 0 : dt);
      const st = ctx.aircraft.state;
      const v = sys.view;
      const entry = { t, rpm: st.engineRpm, thrust: st.thrust, ab: st.afterburner, gs: st.groundSpeed, agl: st.altitudeAGL, onGround: st.onGround, crashed: st.crashed, paused: ctx.paused, delay: sys.engine?.delayTarget ?? (v.interior > 0.5 ? 0 : travelDelay(v.distance)), events: sys.engine?.counters.events ?? 0 };
      // a script may log more (e.g. a fly-by voice's doppler next to the exact value)
      if (script.log) Object.assign(entry, script.log(run, sys));
      log.push(entry);
    },
  });
  const stats = sys.stats();
  sys.dispose();
  return {
    script,
    buffer: res.buffer,
    x: mono(res.buffer),
    log,
    run,
    speech: synth.log,
    perf: { renderMs: Math.round(res.renderMs), realtimeX: Math.round((script.seconds * 1000) / res.renderMs * 10) / 10, tickMsPerFrame: Math.round((res.tickMs / res.frames) * 1000) / 1000, frames: res.frames },
    stats,
  };
}

/** Measurement helpers bound to one render. Every check returns {name, pass, value, expect}. */
export function analyzer(r) {
  const x = r.x;
  const s = (t) => Math.max(0, Math.min(x.length, Math.round(t * SR)));
  const spec = (t0, t1, n = 8192) => powerSpectrum(x, SR, { n, start: s(t0), end: s(t1) });
  // a window that is (nearly) empty — past the end of the render, or reversed — measures nothing:
  // NaN makes every comparison false, so such a check FAILS instead of passing on digital silence
  const levelDb = (t0, t1) => (s(t1) - s(t0) < 0.02 * SR ? NaN : toDb(rms(x, s(t0), s(t1))));
  const bandDb = (t0, t1, f1, f2, n) => {
    const sp = spec(t0, t1, n);
    return sp.segments ? 10 * Math.log10(bandPower(sp, f1, f2) + 1e-30) : NaN;
  };
  const at = (t) => r.log.reduce((best, e) => (Math.abs(e.t - t) < Math.abs(best.t - t) ? e : best), r.log[0]);
  // sound travels: what is HEARD at t was emitted at t - delay; an event at t arrives at t + delay
  const heard = (t) => {
    let e = at(t);
    for (let i = 0; i < 3; i++) e = at(t - e.delay);
    return e;
  };
  const arrive = (t) => t + at(t).delay;
  const checks = [];
  const add = (name, pass, value, expect) => {
    checks.push({ name, pass: !!pass, value: typeof value === 'number' ? Math.round(value * 100) / 100 : value, expect });
    return value;
  };
  const A = {
    checks,
    at,
    heard,
    arrive,
    levelDb,
    bandDb,
    spec,
    /** first time a predicate on the state log holds */
    when: (pred) => r.log.find(pred)?.t ?? null,
    level(name, t0, t1, lo, hi) {
      const v = levelDb(t0, t1);
      return add(`${name}: level dBFS`, v >= lo && v <= hi, v, `${lo}..${hi}`);
    },
    silent(name, t0, t1, maxDb = -70) {
      const v = toDb(peak(x, s(t0), s(t1)));
      return add(`${name}: peak dBFS`, v <= maxDb, v, `≤ ${maxDb}`);
    },
    /** f0 comb clearly stronger than slightly detuned combs (a periodic source at the right rate) */
    harmonic(name, t0, t1, f0, minRatio = 1.4, opts = {}) {
      const sp = spec(t0, t1, 32768);
      const o = { fLo: f0 * 0.75, fHi: f0 * 10, tol: 0.035, ...opts };
      const h = harmonicity(sp, f0, o);
      const off = Math.max(harmonicity(sp, f0 * 0.91, o), harmonicity(sp, f0 * 1.1, o));
      return add(`${name}: comb @${f0.toFixed(1)} Hz vs detuned`, h / off >= minRatio, h / off, `≥ ${minRatio} (h=${h.toFixed(2)})`);
    },
    tone(name, t0, t1, f, minDb = 8, tolHz) {
      const v = toneProminence(spec(t0, t1, 16384), f, { tolHz: tolHz ?? Math.max(6, f * 0.012), spanHz: Math.max(120, f * 0.15) });
      return add(`${name}: tone @${Math.round(f)} Hz prominence dB`, v >= minDb, v, `≥ ${minDb}`);
    },
    /** frequency of the strongest narrow peak in [fLo, fHi] */
    peakHz(t0, t1, fLo, fHi) {
      const sp = spec(t0, t1, 16384);
      let best = 0;
      let bk = 0;
      for (let k = Math.ceil(fLo / sp.binHz); k <= Math.floor(fHi / sp.binHz); k++) {
        // peak relative to the local median-ish floor (ignore broadband slope)
        const lo = sp.power[Math.max(1, k - 40)];
        const hi = sp.power[Math.min(sp.power.length - 1, k + 40)];
        const v = sp.power[k] / (Math.sqrt(lo * hi) + 1e-30);
        if (v > best) {
          best = v;
          bk = k;
        }
      }
      return bk * sp.binHz;
    },
    /** doppler/pitch scale k in [kMin, kMax] at which the harmonic comb of f0·k is strongest */
    combScale(t0, t1, f0, kMin, kMax, opts = {}) {
      const sp = spec(t0, t1, 32768);
      let best = 0;
      let bk = 1;
      for (let k = kMin; k <= kMax; k += 0.0025) {
        const h = harmonicity(sp, f0 * k, { fLo: opts.fLo ?? f0 * k * 2.5, fHi: opts.fHi ?? f0 * k * 20, tol: 0.02 });
        if (h > best) {
          best = h;
          bk = k;
        }
      }
      return { k: bk, h: best };
    },
    rise(name, tA0, tA1, tB0, tB1, f1, f2, minDb) {
      const v = bandDb(tB0, tB1, f1, f2) - bandDb(tA0, tA1, f1, f2);
      return add(`${name}: ${f1}-${f2} Hz change dB`, v >= minDb, v, `≥ ${minDb}`);
    },
    centroid(t0, t1) {
      return spectralCentroid(spec(t0, t1), 30, 16000);
    },
    /** LPC-residual click score in a window without intended transients */
    clicks(name, t0, t1, max = 12) {
      const c = localClickScore(x, s(t0), s(t1));
      return add(`${name}: LPC click score`, c.score <= max, c.score, `≤ ${max} (worst at ${(c.at / SR).toFixed(2)} s)`);
    },
    /**
     * transition (cut, pause, resume): no >10 kHz burst above the steady state around it, no hard
     * cut (steepest drop) and no hard onset (steepest rise to near the steady level — e.g. sound
     * switched back on at full level after a pause)
     */
    noClick(name, t0, t1, refs, maxDb = 3, maxDrop = 15, maxRise = 18) {
      const v = hfSpikeDb(x, SR, t0, t1, refs);
      add(`${name}: >10 kHz burst vs steady (dB)`, v <= maxDb, v, `≤ ${maxDb}`);
      const d = maxDropDb(x, SR, t0, t1, refs);
      add(`${name}: steepest level drop per 4 ms (dB)`, d <= maxDrop, d, `≤ ${maxDrop} (no hard cut)`);
      const u = maxRiseDb(x, SR, t0, t1, refs);
      return add(`${name}: steepest level rise per 4 ms (dB)`, u <= maxRise, u, `≤ ${maxRise} (no step onset)`);
    },
    expect(name, pass, value, expect) {
      return add(name, pass, value, expect);
    },
  };
  // global checks for every render
  let nonFinite = 0;
  let pk = 0;
  for (let c = 0; c < r.buffer.numberOfChannels; c++) {
    const d = r.buffer.getChannelData(c);
    nonFinite += countNonFinite(d);
    pk = Math.max(pk, peak(d));
  }
  add('no NaN/Inf samples', nonFinite === 0, nonFinite, '0');
  add('no clipping: peak', pk <= 0.995, pk, '≤ 0.995');
  return A;
}

const TRAFFIC_EXPECT = /retard/i;

/** Per-script expectations. */
export const EXPECT = {
  'c172-takeoff'(A) {
    A.rise('full power: rasp + prop buzz (0.8-5 kHz)', 0.4, 2.4, 6, 8, 800, 5000, 12);
    // (ATC keys the radio at 2.5 s: idle windows end before it)
    const fIdle = pistonFiringHz(A.heard(1.5).rpm);
    A.level('idle', 0.4, 2.4, -42, -14);
    A.harmonic('idle firing', 0.4, 2.4, fIdle, 1.3);
    const tFull = 7;
    const fFull = pistonFiringHz(A.heard(tFull).rpm);
    A.level('full power', 6, 8, -32, -8);
    A.harmonic('full power firing', 6, 8, fFull, 1.3);
    A.expect('full power louder than idle (dB)', A.levelDb(6, 8) - A.levelDb(0.4, 2.4) >= 10, A.levelDb(6, 8) - A.levelDb(0.4, 2.4), '≥ 10');
    const lo = A.when((e) => !e.onGround);
    A.expect('lift-off happened', lo != null && lo < 24, lo, '< 24 s');
    A.rise('flap motor', 21, 23.5, 24.3, 26.3, 700, 3000, 0.5);
    A.level('climb', 27, 31, -34, -8);
    A.clicks('idle (engine pops)', 0.3, 2.3, 16);
    A.clicks('throttle-up', 3.5, 5.5, 16);
    A.clicks('full power steady', 6.5, 8, 12);
    A.clicks('climb steady', 27, 31, 12);
  },
  'c172-stall'(A) {
    A.level('cockpit cruise', 1, 4, -32, -8);
    A.rise('stall horn', 8, 10, 14.6, 16.4, 1700, 3200, 6);
    A.rise('buffet', 8, 10, 16.8, 18.4, 20, 90, 3);
    A.level('recovery full power', 21, 23.5, -32, -8);
    A.clicks('cockpit cruise steady', 4, 6, 12);
    A.clicks('stall horn onset', 12.5, 14.5, 16);
  },
  'b737-approach'(A, r) {
    const td = r.run.td;
    A.expect('touchdown happened', td != null, td, 'not null');
    if (td == null) return;
    const n1 = A.heard(27).rpm;
    A.tone('fan blade-pass (approach N1)', 25, 30, fanBladePassHz(n1, JET_PROFILES.turbofan), 6);
    A.rise('gear extension', 0.05, 0.45, 2, 6, 150, 900, 1);
    const ta = A.arrive(td);
    A.rise('touchdown thump', ta - 1.2, ta - 0.3, ta, ta + 0.25, 30, 120, 6);
    A.rise('tyre chirp', ta - 1.2, ta - 0.3, ta, ta + 0.2, 1800, 3500, 6);
    A.rise('reverse spool-up', ta + 0.6, ta + 1.8, ta + 5, ta + 9, 200, 4000, 2);
    // a distinct event: louder than the second of rollout after it (before the reversers spool up)
    A.expect('touchdown stands out from the rollout (dB)', A.levelDb(ta, ta + 0.15) > A.levelDb(ta + 0.5, ta + 1.5) + 3, A.levelDb(ta, ta + 0.15) - A.levelDb(ta + 0.5, ta + 1.5), '≥ 3');
    const say = r.speech.map((e) => e.text);
    const want = ['One thousand', 'Five hundred', 'Minimums', 'One hundred', 'Fifty', 'Forty', 'Thirty', 'Twenty', 'Ten'];
    const got = want.filter((w) => say.includes(w));
    A.expect('GPWS callouts spoken in order', got.length === want.length && got.every((w, i) => say.indexOf(w) >= (i ? say.indexOf(got[i - 1]) : 0)), got.join(','), want.join(','));
    A.expect('no "retard" callout (737)', !say.some((t) => TRAFFIC_EXPECT.test(t)), say.filter((t) => TRAFFIC_EXPECT.test(t)).length, '0');
    A.expect('ATC landing clearance', say.some((t) => /cleared to land/i.test(t)), say.find((t) => /cleared to land/i.test(t)) ?? 'none', 'cleared to land');
    A.clicks('approach steady', 20, 30, 10);
  },
  'b737-takeoff'(A) {
    const f0 = fanBladePassHz(A.heard(1.5).rpm, JET_PROFILES.turbofan);
    A.level('idle (from 700 m)', 0.5, 2.5, -60, -24);
    A.tone('idle fan whine', 0.5, 2.5, f0, 6);
    const n1 = A.heard(10.4).rpm;
    A.expect('N1 above buzzsaw onset (brakes held)', n1 > 0.85, n1, '> 0.85');
    A.harmonic('buzzsaw (shaft orders)', 10, 10.9, fanShaftHz(n1, JET_PROFILES.turbofan), 1.4, { fLo: 250, fHi: 1600, tol: 0.03 });
    A.expect('take-off power louder than idle (dB)', A.levelDb(9, 10.9) - A.levelDb(0.5, 2.5) >= 10, A.levelDb(9, 10.9) - A.levelDb(0.5, 2.5), '≥ 10');
    A.clicks('spool-up', 4.5, 8.5, 10);
  },
  'fa18-flyby'(A) {
    // the inlet tones (buzzsaw comb at shaft orders) radiate forward: while the jet approaches
    // they must arrive doppler-shifted UP. Expected factor from the geometry ≈ 1.3–1.6 here.
    const shaft = fanShaftHz(A.heard(9).rpm, JET_PROFILES.fighter);
    const c = A.combScale(8.6, 9.6, shaft, 0.9, 2.2);
    const h1 = A.combScale(8.6, 9.6, shaft, 1, 1).h; // the same comb without doppler
    A.expect('doppler up while approaching (comb scale)', c.k > 1.25 && c.h > 2 * h1, c.k, `> 1.25, comb ${c.h.toFixed(2)} vs unshifted ${h1.toFixed(2)}`);
    // behind it, exhaust roar dominates and shifts down: darker sound
    A.expect('receding sound darker (centroid ratio)', A.centroid(15.5, 17) < 0.75 * A.centroid(8.2, 9.8), A.centroid(15.5, 17) / A.centroid(8.2, 9.8), '< 0.75');
    // far window: after the first sound has arrived (the delay line starts empty at render start)
    const first = A.at(0).delay;
    A.expect('far-approach window is after the first arrival (s)', first < 4.4, first, '< 4.4 (window starts 4.5 s)');
    A.level('far approach (≈2 km, audible)', 4.5, 6, -60, -20);
    const gain = A.levelDb(12, 13.5) - A.levelDb(4.5, 6);
    A.expect('pass louder than far approach (dB)', gain >= 12 && gain <= 40, gain, '12..40');
    A.clicks('approach', 8, 11, 10);
  },
  'fa18-cockpit'(A) {
    A.rise('afterburner rumble', 1, 3, 5.5, 8, 20, 160, 3);
    A.level('afterburner (cockpit)', 5.5, 8, -30, -6);
    A.expect('idle quieter than AB (dB)', A.levelDb(11.5, 13.8) < A.levelDb(5.5, 8) - 6, A.levelDb(5.5, 8) - A.levelDb(11.5, 13.8), '≥ 6');
    A.clicks('military power steady', 0.5, 2.3, 10);
    A.clicks('afterburner light-off', 3.3, 5, 16);
  },
  'jet-warnings'(A) {
    A.rise('stick shaker', 0.5, 1.8, 2.4, 4.8, 60, 260, 6);
    A.rise('overspeed clacker', 10.2, 11.6, 6.4, 9.3, 1500, 4000, 6);

  },
  'c172-taxi-grass'(A) {
    A.rise('grass rumble/rattle vs taxiway (cockpit)', 1, 4, 5.5, 9, 20, 1000, 6);
    A.level('taxi', 1, 4, -45, -12);
  },
  'b737-belly'(A) {
    A.rise('scrape vs standstill', 9, 9.9, 1, 4, 1500, 6000, 10);
    A.level('scrape', 1, 4, -36, -6);
  },
  'c172-crash'(A, r) {
    const t0 = A.when((e) => e.crashed);
    A.expect('crash happened', t0 != null, t0, 'not null');
    if (t0 == null) return;
    const tc = A.arrive(t0 - 0.02);
    A.rise('crash boom', tc - 1, tc - 0.1, tc, tc + 0.6, 25, 300, 8);
    // the state stays frozen at ~50 m/s, AoA 19°, stalled, scraping (like the flight model):
    // nothing may keep blowing / buffeting / scraping once the debris has settled (≤ ~5 s)
    const end = r.script.seconds - 0.1;
    A.expect('engine/airflow dead after the crash (dB drop)', A.levelDb(tc + 6, end) < A.levelDb(tc - 1, tc - 0.1) - 40, A.levelDb(tc - 1, tc - 0.1) - A.levelDb(tc + 6, end), '≥ 40');
    A.level('silence after the debris settles (frozen state)', tc + 6, end, -200, -60);
    A.clicks('airflow/buffet ramp-out under the debris', tc + 2.5, tc + 6, 16);
  },
  'c172-ditch'(A, r) {
    const t0 = A.when((e) => e.crashed);
    A.expect('ditching happened', t0 != null, t0, 'not null');
    if (t0 == null) return;
    const tc = A.arrive(t0 - 0.02);
    A.rise('splash spray', tc - 1, tc - 0.1, tc, tc + 0.6, 1500, 6000, 6);
    const end = r.script.seconds - 0.1;
    A.expect('engine/airflow dead after ditching (dB drop)', A.levelDb(tc + 5, end) < A.levelDb(tc - 1, tc - 0.1) - 40, A.levelDb(tc - 1, tc - 0.1) - A.levelDb(tc + 5, end), '≥ 40');
    A.level('silence after the splash (frozen state)', tc + 5, end, -200, -60);
  },
  'bridge-crash'(A) {
    const t0 = A.when((e) => e.crashed);
    A.expect('collision happened', t0 != null, t0, 'not null');
    if (t0 == null) return;
    const tc = A.arrive(t0 - 0.02);
    // a boom (sub-bass impact), not a splash: low band rises far more than the spray band
    const low = A.bandDb(tc, tc + 0.5, 25, 200) - A.bandDb(tc - 0.8, tc - 0.1, 25, 200);
    const spray = A.bandDb(tc + 0.35, tc + 1.4, 2500, 6000) - A.bandDb(tc - 0.8, tc - 0.1, 2500, 6000);
    A.expect('impact boom (25-200 Hz rise, dB)', low >= 8, low, '≥ 8');
    A.expect('boom, not splash: low rise exceeds spray/droplet rise (dB)', low > spray + 4, `${low.toFixed(1)} vs ${spray.toFixed(1)}`, 'low > spray + 4');
  },
  'traffic-flyover'(A) {
    A.rise('airliner overhead vs far', 0.5, 1.5, 6.5, 8, 60, 3000, 6);
    A.level('airliner overhead', 6.5, 8, -24, -8);

  },
  'traffic-release'(A) {
    // 0–4 s airliner 120 m away; 4 s: it despawns (its pooled entry now holds the helicopter 900 m
    // away); 7 s: a departure 200 m away fades in with its visual alpha over 3 s
    const before = A.levelDb(3, 3.9);
    A.level('airliner 120 m away', 3, 3.9, -30, -8);
    A.noClick('despawn release', 3.95, 4.6, [[3, 3.9]]);
    A.clicks('despawn release', 3.9, 6, 12);
    A.expect('release is a fade, not a cut (first 0.15 s, dB)', A.levelDb(4.0, 4.15) > before - 6, A.levelDb(4.0, 4.15) - before, '> -6');
    A.expect('released within ~1 s (dB)', A.levelDb(5.2, 6.8) < before - 15, A.levelDb(5.2, 6.8) - before, '< -15');
    A.expect('no jump to the pooled entry\'s next aircraft (4.0–4.5 s ≤ before)', A.levelDb(4.0, 4.5) <= before + 0.5, A.levelDb(4.0, 4.5) - before, '≤ +0.5');
    A.clicks('departure fade-in', 6.9, 9, 12);
    const early = A.levelDb(7.05, 7.5);
    const late = A.levelDb(10.5, 12.5);
    A.expect('departure fades in with the visuals (dB, early vs full)', early < late - 8, early - late, '< -8');
  },
  'c172-grass-landing'(A, r, P) {
    const td = r.run.td;
    A.expect('touchdown happened', td != null, td, 'not null');
    if (td == null || !P) return;
    const ta = A.arrive(td);
    A.rise('touchdown thud', ta - 1, ta - 0.2, ta, ta + 0.25, 30, 160, 4);
    // P = the identical landing on pavement: the upper squeal band (2.8–4 kHz, above the turf
    // swish/rattle that starts rolling on grass) jumps on pavement only
    const sq = (X) => X.bandDb(ta, ta + 0.2, 2800, 4000) - X.bandDb(ta - 1, ta - 0.2, 2800, 4000);
    A.expect('pavement twin: tyre squeal (2.8–4 kHz rise, dB)', sq(P) >= 3, sq(P), '≥ 3');
    A.expect('grass: no tyre squeal (rise vs pavement twin, dB)', sq(A) < sq(P) - 5, `${sq(A).toFixed(1)} vs ${sq(P).toFixed(1)}`, 'grass < pavement − 5');
    A.expect('grass: thud as strong as on pavement (30–160 Hz, dB)', A.bandDb(ta, ta + 0.25, 30, 160) > P.bandDb(ta, ta + 0.25, 30, 160) - 3, A.bandDb(ta, ta + 0.25, 30, 160) - P.bandDb(ta, ta + 0.25, 30, 160), '> −3');
  },
  replay(A) {
    // recorded: 0–4 s near idle (ATC keys the radio at 2.5 s), 4–8.5 s full power. The replay starts
    // at 8.5 s from recorded t = 0.5: recorded 0.5–2.3 s plays at 8.5–10.3 s, 5.5–8 s at 13.5–16 s.
    const live = A.levelDb(5.5, 8) - A.levelDb(0.6, 2.3);
    const rep = A.levelDb(13.5, 16) - A.levelDb(8.8, 10.3);
    A.expect('recorded run: full power louder than idle (dB)', live > 6, live, '> 6');
    A.expect('replay reproduces the same throttle change (dB)', rep > 6 && Math.abs(rep - live) < 4, rep, `> 6 and ≈ ${live.toFixed(1)}`);
    A.level('replay audible while the sim is paused', 13, 16, -30, -6);
  },
  'pause-cuts'(A, r, P) {
    A.silent('paused', 2.7, 3.95, -70);
    A.clicks('pause fade-out', 1.8, 2.7, 10);
    A.expect('pause fade-out: steepest drop per 4 ms (dB)', maxDropDb(r.x, SR, 1.95, 2.6, [[1, 1.9]]) <= 15, maxDropDb(r.x, SR, 1.95, 2.6, [[1, 1.9]]), '≤ 15');
    A.noClick('resume', 3.95, 4.5, [[4.5, 5.5]]);
    A.clicks('cockpit steady (quiet, HF muffled)', 6.5, 7.8, 10);
    A.noClick('cut chase→cockpit', 5.95, 6.4, [[5, 5.9], [6.5, 7.5]]);
    A.noClick('cut cockpit→flyby', 7.95, 8.4, [[6.5, 7.9], [8.5, 9.5]]);
    A.noClick('cut flyby→chase', 9.95, 10.4, [[8.5, 9.9], [10.5, 11.5]]);
    A.expect('cockpit darker than chase (centroid)', A.centroid(6.3, 7.8) < A.centroid(4.6, 5.8), Math.round(A.centroid(6.3, 7.8)) + ' vs ' + Math.round(A.centroid(4.6, 5.8)), 'cockpit < chase');
    // cockpit → flyby (≈ 400 m: the delay line jumps to ~1.2 s): what plays out of the delay lines
    // for the next second was emitted while the camera was inside — but every cockpit effect (hull
    // muffling, cabin balance, tone/roar weights, cabin-only rumble) is a listener effect after the
    // delay lines, so it must be exactly what the twin flight (chase camera instead of the cockpit
    // from 6 to 8 s) plays there. (A stale/fresh comparison inside one render can't tell: the two
    // engines' fan tones beat ~0.6 Hz apart, so the tone band breathes by several dB anyway.)
    if (P) {
      const tones = (X) => X.bandDb(8.1, 8.9, 1000, 3000) - X.bandDb(8.1, 8.9, 100, 600);
      A.expect('cut to a distant view: no cockpit mix out of the delay line (level vs twin, dB)', Math.abs(A.levelDb(8.1, 8.9) - P.levelDb(8.1, 8.9)) < 0.5, A.levelDb(8.1, 8.9) - P.levelDb(8.1, 8.9), '|x| < 0.5');
      A.expect('… same tone/roar balance as the twin (dB)', Math.abs(tones(A) - tones(P)) < 0.5, tones(A) - tones(P), '|x| < 0.5');
      A.expect('… same timbre as the twin (centroid ratio)', Math.abs(A.centroid(8.1, 8.9) / P.centroid(8.1, 8.9) - 1) < 0.02, (A.centroid(8.1, 8.9) / P.centroid(8.1, 8.9)).toFixed(3), '1 ± 0.02');
    }
  },
  'resume-far'(A, r) {
    A.silent('paused', 2.75, 7.95, -70);
    // the voices slept 4.5 s into the pause: what the delay lines hold from then is silence — after
    // the resume the sound needs its ~1.2 s travel time from 400 m, then fades in (never a step)
    const arrive = 8 + A.at(8.5).delay;
    A.expect('the restarted sound arrives after its travel time (s)', arrive > 9 && arrive < 9.4, arrive, '9..9.4');
    A.noClick('resume', 7.95, 10.2, [[10.6, 12.6]]);
    A.level('audible again', 10.6, 12.6, -40, -10);
    A.clicks('after the onset', 9.3, 10.4, 10);
    void r;
  },
  'resume-near'(A) {
    // the QA case: 58 m behind a 737, every voice asleep during the pause — the restarted voices
    // ramp in at the source (never at the full level they slept with) after the 0.17 s travel time
    A.silent('paused', 2.75, 7.95, -70);
    const arrive = 8 + A.at(8.5).delay;
    A.expect('the restarted sound arrives after its travel time (s)', arrive > 8.12 && arrive < 8.25, arrive, '8.12..8.25');
    A.noClick('resume', 7.95, 9, [[9.5, 10.8]]);
    A.level('audible again', 9.5, 10.8, -40, -6);
    A.clicks('after the onset', 8.4, 9.5, 10);
  },
  'resume-short-far'(A) {
    A.silent('paused', 2.9, 3.65, -70);
    // a pause shorter than the delay lines: the muted voices kept feeding them, so after the resume
    // the sound simply goes on (as if time had stood still) — no hole while the travel time passes
    const before = A.levelDb(1.2, 2.4);
    let worst = 0;
    for (let t = 3.9; t < 6.4; t += 0.1) worst = Math.min(worst, A.levelDb(t, t + 0.1) - before);
    A.expect('no hole after the resume (quietest 0.1 s vs before the pause, dB)', worst > -6, worst, '> −6');
    A.noClick('resume', 3.65, 4.3, [[4.5, 6]]);
    A.clicks('after the resume', 3.9, 6, 10);
  },
  'traffic-cut-swap'(A, r) {
    // each cut hands the fly-by voice from one aircraft to the other: while the voice is still
    // audible (the traffic fade only starts closing) nothing may step — the new aircraft's levels
    // arrive with the jump under the shut fade (a snap there was a +22 dB step onset)
    for (const tc of [3, 6, 9]) {
      const before = A.at(tc - 0.3).cs;
      const after = A.at(tc + 0.3).cs;
      A.expect(`cut at ${tc} s: the voice changes aircraft (precondition)`, before && after && before !== after, `${before} → ${after}`, 'two different callsigns');
      const win = r.log.filter((e) => e.t >= tc + 0.1 && e.t <= Math.min(tc + 2, r.script.seconds) && e.dop != null);
      const err = win.length ? Math.max(...win.map((e) => Math.abs(e.dop / e.truth - 1))) : NaN;
      A.expect(`cut at ${tc} s: doppler of the new aircraft within 3 % from +0.1 s`, win.length > 60 && err <= 0.03, err, '≤ 0.03');
      A.noClick(`cut at ${tc} s`, tc - 0.05, tc + 0.45, [[tc - 1.2, tc - 0.1], [tc + 0.6, tc + 1.6]]);
    }
    const near = A.levelDb(4, 5.5) - A.levelDb(1, 2.5);
    A.expect('the near aircraft is much louder than the far one (dB)', near > 12, near, '> 12');
  },
  'traffic-cut'(A, r) {
    // camera cuts at 3 s (chase → tower), 6 s (tower → chase), 9 s (chase → tower): the fly-by
    // voice's doppler must be right ≤ 0.1 s after each cut (it was pegged at its limit for ~2 s)
    let worst = 0;
    for (const tc of [3, 6, 9]) {
      const after = r.log.filter((e) => e.t >= tc + 0.1 && e.t <= tc + 2.5 && e.dop != null);
      const err = Math.max(...after.map((e) => Math.abs(e.dop / e.truth - 1)));
      worst = Math.max(worst, err);
      A.expect(`cut at ${tc} s: doppler within 3 % of the exact value from +0.1 s (worst error)`, after.length > 100 && err <= 0.03, err, '≤ 0.03');
      // and heard: the whine (1340 Hz × doppler at approach power) sits at the shifted pitch
      const mid = A.at(tc + 0.8);
      const want = 1340 * mid.truth;
      const got = A.peakHz(tc + 0.3, tc + 1.3, 1100, 2100);
      A.expect(`cut at ${tc} s: whine heard at ${Math.round(want)} Hz (measured Hz)`, Math.abs(got / want - 1) <= 0.03, got, `${Math.round(want * 0.97)}..${Math.round(want * 1.03)}`);
      A.noClick(`cut at ${tc} s`, tc - 0.05, tc + 0.45, [[tc - 1.2, tc - 0.1], [tc + 0.6, tc + 1.6]]);
    }
    const views = [r.log.find((e) => e.t > 2 && e.t < 2.9), r.log.find((e) => e.t > 4 && e.t < 5)];
    A.expect('the two views really differ (doppler chase vs tower)', views[0].truth > 1.15 && views[1].truth < 0.9, `${views[0].truth.toFixed(3)} / ${views[1].truth.toFixed(3)}`, '> 1.15 / < 0.9');
    void worst;
  },
};

// --- spectrogram -------------------------------------------------------------------------------

function magma(t) {
  // compact magma-like ramp: black → purple → orange → pale yellow
  const stops = [[0, 0, 4], [40, 15, 90], [120, 30, 120], [200, 60, 90], [245, 130, 50], [252, 210, 120], [252, 253, 191]];
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  return stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
}

/** Draws a log-frequency spectrogram (30 Hz – 16 kHz, -100..-10 dBFS) with axes and markers. */
export function drawSpectrogram(canvas, x, { title = '', seconds, markers = [] } = {}) {
  const W = canvas.width;
  const H = canvas.height;
  const g = canvas.getContext('2d');
  const L = 44;
  const T = 18;
  const B = 16;
  const pw = W - L - 6;
  const ph = H - T - B;
  g.fillStyle = '#0b0f14';
  g.fillRect(0, 0, W, H);
  const sp = stft(x, SR, { n: 4096, cols: pw });
  const fMin = 30;
  const fMax = 16000;
  const img = g.createImageData(sp.cols, ph);
  for (let row = 0; row < ph; row++) {
    const f = fMin * Math.pow(fMax / fMin, 1 - row / (ph - 1));
    const b = f / sp.binHz;
    const b0 = Math.floor(b);
    const fr = b - b0;
    for (let c = 0; c < sp.cols; c++) {
      const v = sp.db[c * sp.bins + b0] * (1 - fr) + sp.db[c * sp.bins + Math.min(sp.bins - 1, b0 + 1)] * fr;
      const [r, gg, bb] = magma((v + 100) / 90);
      const o = (row * sp.cols + c) * 4;
      img.data[o] = r;
      img.data[o + 1] = gg;
      img.data[o + 2] = bb;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, L, T);
  g.font = '10px system-ui, sans-serif';
  g.fillStyle = '#9fb3c8';
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
    const y = T + (1 - Math.log(f / fMin) / Math.log(fMax / fMin)) * (ph - 1);
    g.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, 6, y + 3);
    g.beginPath();
    g.moveTo(L, y);
    g.lineTo(L + 6, y);
    g.stroke();
  }
  const secs = seconds ?? x.length / SR;
  const step = secs > 40 ? 10 : secs > 15 ? 5 : 2;
  for (let s = 0; s <= secs; s += step) {
    const xx = L + (s / secs) * sp.cols;
    g.fillText(`${s}s`, xx - 6, H - 4);
  }
  g.strokeStyle = 'rgba(120,220,255,0.7)';
  for (const m of markers) {
    const xx = L + (m.t / secs) * sp.cols;
    g.beginPath();
    g.moveTo(xx, T);
    g.lineTo(xx, T + ph);
    g.stroke();
    g.fillStyle = '#bfefff';
    g.fillText(m.label, xx + 3, T + 11);
  }
  g.fillStyle = '#e6edf3';
  g.font = '12px system-ui, sans-serif';
  g.fillText(title, L, 13);
}

/**
 * Renders + checks scripts. Returns [{id, label, pass, checks, perf, speech, spectrogram (data URL)}].
 * @param {string[]} [ids] subset of SCRIPTS ids (default: all)
 */
export async function runChecks(ids, { spectrograms = true, onProgress } = {}) {
  const configs = await loadConfigs();
  const runways = await loadRunways();
  const out = [];
  for (const script of SCRIPTS) {
    if (ids && !ids.includes(script.id)) continue;
    onProgress?.(script);
    const r = await renderScript(script, { configs, runways });
    const A = analyzer(r);
    // comparison variant (same script with a few fields overridden), e.g. pavement vs grass
    const twin = script.twin ? analyzer(await renderScript({ ...script, ...script.twin }, { configs, runways })) : null;
    try {
      EXPECT[script.id]?.(A, r, twin);
    } catch (err) {
      A.checks.push({ name: 'check code', pass: false, value: String(err), expect: 'no exception' });
    }
    let spectrogram = null;
    if (spectrograms && typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 900;
      c.height = 260;
      const markers = [];
      const td = r.run.td;
      if (td != null) markers.push({ t: td, label: 'touchdown' });
      const lo = r.run.liftoff;
      if (lo != null) markers.push({ t: lo, label: 'lift-off' });
      const tc = r.log.find((e) => e.crashed)?.t;
      if (tc != null) markers.push({ t: tc, label: 'impact' });
      drawSpectrogram(c, r.x, { title: `${script.label}  —  ${script.seconds} s, ${r.perf.realtimeX}× realtime`, markers });
      spectrogram = c.toDataURL('image/png');
    }
    out.push({
      id: script.id,
      label: script.label,
      pass: A.checks.every((c) => c.pass),
      checks: A.checks,
      perf: r.perf,
      speech: r.speech,
      awake: r.stats.engine?.awake ?? [],
      spectrogram,
    });
  }
  return out;
}

export { SCRIPTS };

// Offline render checks: the real AudioEngine + mapping rendered in headless Chromium's
// OfflineAudioContext (served straight from disk, no dev server), analysed for levels, spectra,
// clipping, NaN and click-free parameter changes. ~10 s. Skipped when Playwright's Chromium is
// unavailable; set AUDIO_TEST_CHROME to point at another Chromium binary.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const KT = 0.514444;
let h = null;
let skipReason = null;

beforeAll(async () => {
  try {
    const { openHarness } = await import('./testing/browser.js');
    h = await openHarness();
  } catch (err) {
    skipReason = String(err?.message ?? err).split('\n')[0];
    console.warn(`[audio render tests] skipped: ${skipReason}`);
  }
}, 60000);

afterAll(async () => {
  await h?.close();
});

const run = (spec, analysis = {}) => h.run({ seconds: 2, ...spec }, analysis);
const T = 30000;

describe('offline renders (headless Chromium)', () => {
  it('C172 exhaust: dominant line at the firing frequency rpm/60 × 2 (4-cylinder), uneven sub-orders present', async (c) => {
    if (!h) return c.skip();
    for (const rpm of [700, 1200, 2400, 2700]) {
      const firing = (rpm / 60) * 2;
      const r = await run(
        { aircraft: 'c172', state: { engineRpm: rpm / 2700, throttle: rpm > 2000 ? 0.8 : 0.1 }, tap: { voice: 'engine', out: 'ext' }, seconds: 3 },
        { fftSize: 65536, peaks: [['low', 15, 400]], at: [firing / 2, firing] },
      );
      expect(r.nonFinite).toBe(0);
      // the strongest line is the firing frequency at cruise / full power; at low rpm the
      // fundamental (23–40 Hz) is shelved for small speakers, so a low firing harmonic may lead
      const k = r.peaks.low.hz / firing;
      if (rpm >= 2000) expect(Math.abs(k - 1)).toBeLessThan(0.02);
      else expect(Math.abs(k - Math.round(k))).toBeLessThan(0.03 * Math.round(k));
      const [half, fire] = r.at;
      expect(fire - half).toBeGreaterThan(10); // firing dominates …
      expect(fire - half).toBeLessThan(45); // … but the lope (uneven cylinders) is there
    }
  }, T);

  it('C172 cockpit: louder with throttle (≈12–18 dB(A) idle → cruise), no clipping', async (c) => {
    if (!h) return c.skip();
    const idle = await run({ aircraft: 'c172', state: { engineRpm: 0.26, throttle: 0, onGround: true, altitudeAGL: 0 } });
    const cruise = await run({ aircraft: 'c172', state: { engineRpm: 0.89, throttle: 0.75, ias: 110 * KT } });
    const full = await run({ aircraft: 'c172', state: { engineRpm: 0.95, throttle: 1, ias: 75 * KT } });
    expect(cruise.dbA - idle.dbA).toBeGreaterThan(10);
    expect(cruise.dbA - idle.dbA).toBeLessThan(20);
    expect(full.dbA).toBeGreaterThan(cruise.dbA - 1);
    for (const r of [idle, cruise, full]) {
      expect(r.peak).toBeLessThan(0.9);
      expect(r.nonFinite).toBe(0);
    }
    expect(cruise.dbA).toBeGreaterThan(-34);
    expect(cruise.dbA).toBeLessThan(-20);
  }, T);

  it('737: fan blade-pass tone at 24 × N1 shaft rate; buzzsaw tones appear above ~80 % N1', async (c) => {
    if (!h) return c.skip();
    for (const n1 of [0.3, 0.6, 0.95]) {
      const bpf = (24 * n1 * 5175) / 60;
      const r = await run({ aircraft: 'b737', state: { engineRpm: n1 }, tap: { voice: 'engine', out: 'ext' }, view: { mode: 'tower', distance: 60 } }, { peaks: [['fan', bpf * 0.8, bpf * 1.2]] });
      expect(Math.abs(r.peaks.fan.hz - bpf) / bpf).toBeLessThan(0.015);
    }
    const mid = await run({ aircraft: 'b737', state: { engineRpm: 0.6 }, tap: { voice: 'engine', out: 'ext' } }, { tonality: [350, 1100], fftSize: 32768 });
    const high = await run({ aircraft: 'b737', state: { engineRpm: 0.97 }, tap: { voice: 'engine', out: 'ext' } }, { tonality: [350, 1100], fftSize: 32768 });
    expect(high.tonality - mid.tonality).toBeGreaterThan(8);
    expect(high.dbA - mid.dbA).toBeGreaterThan(6);
  }, T);

  it('F/A-18: afterburner adds low-frequency rumble; idle < military < afterburner', async (c) => {
    if (!h) return c.skip();
    const bands = [['low', 20, 150]];
    const idle = await run({ aircraft: 'fa18', state: { engineRpm: 0.25 }, tap: { voice: 'engine', out: 'ext' } }, { bands });
    const mil = await run({ aircraft: 'fa18', state: { engineRpm: 1 }, tap: { voice: 'engine', out: 'ext' } }, { bands });
    const ab = await run({ aircraft: 'fa18', state: { engineRpm: 1, afterburner: 1 }, tap: { voice: 'engine', out: 'ext' } }, { bands });
    expect(mil.dbA - idle.dbA).toBeGreaterThan(8);
    expect(ab.dbA).toBeGreaterThan(mil.dbA);
    expect(ab.bands.low - mil.bands.low).toBeGreaterThan(6);
    for (const r of [idle, mil, ab]) expect(r.nonFinite).toBe(0);
  }, T);

  it('wind: louder and brighter with airspeed; rolling only on the ground, rougher on grass', async (c) => {
    if (!h) return c.skip();
    const slow = await run({ aircraft: 'b737', state: { engineRpm: 0, ias: 60 * KT }, tap: { voice: 'airframe', out: 'ext' } }, { centroid: [20, 16000] });
    const fast = await run({ aircraft: 'b737', state: { engineRpm: 0, ias: 250 * KT }, tap: { voice: 'airframe', out: 'ext' } }, { centroid: [20, 16000] });
    expect(fast.dbA - slow.dbA).toBeGreaterThan(15);
    expect(fast.centroid).toBeGreaterThan(slow.centroid * 1.5);
    const g = { engineRpm: 0, onGround: true, groundSpeed: 25, ias: 0, altitudeAGL: 0 };
    const rw = await run({ aircraft: 'c172', state: { ...g, groundType: 'runway' }, tap: { voice: 'airframe', out: 'ext' } }, { envelope: 0.02 });
    const gr = await run({ aircraft: 'c172', state: { ...g, groundType: 'ground' }, tap: { voice: 'airframe', out: 'ext' } }, { envelope: 0.02 });
    const air = await run({ aircraft: 'c172', state: { ...g, onGround: false }, tap: { voice: 'airframe', out: 'ext' } });
    expect(gr.dbA).toBeGreaterThan(rw.dbA);
    expect(air.dbA).toBeLessThan(rw.dbA - 20);
    const spread = (e) => {
      const s = e.slice(20).sort((a, b) => a - b);
      return 20 * Math.log10(s[Math.floor(s.length * 0.95)] / s[Math.floor(s.length * 0.05)]);
    };
    expect(spread(gr.envelope)).toBeGreaterThan(spread(rw.envelope)); // bumpier
  }, T);

  it('warnings: stall horn tone, stick shaker rattle, overspeed clacker at ~8.5 clacks/s', async (c) => {
    if (!h) return c.skip();
    const horn = await run({ aircraft: 'c172', state: { engineRpm: 0, stallWarning: true }, tap: { voice: 'warn', out: 'ext' } }, { peaks: [['f', 500, 4000]] });
    expect(Math.abs(horn.peaks.f.hz - 1250)).toBeLessThan(40);
    expect(horn.dbA).toBeGreaterThan(-32);
    const shaker = await run({ aircraft: 'b737', state: { engineRpm: 0, stallWarning: true }, tap: { voice: 'warn', out: 'ext' } });
    expect(shaker.dbA).toBeGreaterThan(-40);
    const quiet = await run({ aircraft: 'b737', state: { engineRpm: 0, stallWarning: false }, tap: { voice: 'warn', out: 'ext' } });
    expect(quiet.rms).toBeLessThan(1e-4);
    const clk = await run({ aircraft: 'b737', state: { engineRpm: 0, ias: 355 * KT }, tap: { voice: 'warn', out: 'ext' }, seconds: 2.5 }, { envelope: 0.005, from: 0.5 });
    const env = clk.envelope.slice(100);
    const max = Math.max(...env);
    let clacks = 0;
    for (let i = 1; i < env.length; i++) if (env[i] > max * 0.5 && env[i - 1] <= max * 0.5) clacks++;
    const rate = clacks / (env.length * 0.005);
    expect(rate).toBeGreaterThan(7.5);
    expect(rate).toBeLessThan(9.5);
    for (const r of [horn, shaker, clk]) expect(r.peak).toBeLessThan(0.95);
  }, T);

  it('one-shots (touchdown, gear clunks, afterburner light, crash, ditching) are audible, finite and unclipped', async (c) => {
    if (!h) return c.skip();
    for (const [name, opts] of [
      ['touchdown', { intensity: 0.3 }],
      ['touchdown', { intensity: 1 }],
      ['touchdown', { intensity: 0.6, grass: true }],
      ['gearDownLock', {}],
      ['gearUpLock', {}],
      ['gearRelease', {}],
      ['abLight', {}],
      ['crash', { water: false }],
      ['crash', { water: true }],
    ]) {
      const r = await run({ aircraft: 'b737', state: { engineRpm: 0 }, view: { mode: 'cockpit' }, events: [{ at: 0.2, name, opts }], seconds: 3.5 }, { from: 0.2 });
      expect(r.nonFinite).toBe(0);
      expect(r.peak).toBeGreaterThan(0.08);
      expect(r.peak).toBeLessThan(0.98);
    }
  }, T);

  it('AI traffic voices: distant jet roar + whine, propeller / rotor drone, panned', async (c) => {
    if (!h) return c.skip();
    const quiet = { engineRpm: 0 };
    const jet = await run({ aircraft: 'c172', state: quiet, view: { mode: 'chase' }, traffic: [{ level: 0.2, cutoffHz: 6000, toneHz: 1150, toneLevel: 0.05, pan: 0.8, prop: 0 }] }, { peaks: [['tone', 900, 1500]] });
    expect(jet.nonFinite).toBe(0);
    expect(Math.abs(jet.peaks.tone.hz - 1150)).toBeLessThan(15);
    const heli = await run({ aircraft: 'c172', state: quiet, view: { mode: 'chase' }, traffic: [{ level: 0.2, cutoffHz: 3000, toneHz: 1150, toneLevel: 0.05, pan: -0.5, prop: 1, propHz: 22 }] }, { peaks: [['rotor', 15, 200]], fftSize: 65536 });
    expect(heli.peaks.rotor.hz % 22 < 1 || 22 - (heli.peaks.rotor.hz % 22) < 1).toBe(true); // rotor harmonics
    const none = await run({ aircraft: 'c172', state: quiet, view: { mode: 'chase' }, traffic: [{ level: 0, cutoffHz: 3000, toneHz: 1000, toneLevel: 0, pan: 0, prop: 0 }] });
    expect(none.rms).toBeLessThan(1e-4);
    expect(jet.dbA).toBeGreaterThan(20 * Math.log10(none.rms + 1e-9) + 40); // clearly audible
    const close = await run({ aircraft: 'c172', state: quiet, view: { mode: 'chase' }, traffic: [{ level: 0.5, cutoffHz: 6000, toneHz: 1150, toneLevel: 0.05, pan: 0, prop: 0 }] });
    expect(close.dbA).toBeGreaterThan(-45); // a jet ~300 m away holds its own against a cockpit (≈ −28 dB(A))
    expect(close.peak).toBeLessThan(0.9);
  }, T);

  it('mission sounds: ring chime climbs the scale, complete / fail stings, tasteful level, audible while paused', async (c) => {
    if (!h) return c.skip();
    const quiet = { engineRpm: 0 };
    const rings = await run(
      { aircraft: 'c172', state: quiet, view: { mode: 'cockpit' }, events: [{ at: 0.2, name: 'ring' }, { at: 1.0, name: 'ring' }], seconds: 2 },
      { from: 0.2, segments: [[0.2, 0.7, 500, 900], [1.0, 1.5, 500, 900]] },
    );
    expect(rings.nonFinite).toBe(0);
    expect(Math.abs(rings.segments[0].hz - 659.25)).toBeLessThan(6);
    expect(Math.abs(rings.segments[1].hz - 659.25 * 2 ** (2 / 12))).toBeLessThan(6); // next pentatonic step
    expect(rings.peak).toBeGreaterThan(0.04);
    expect(rings.peak).toBeLessThan(0.3); // a chime, not a klaxon (default volume)
    const win = await run({ aircraft: 'c172', state: quiet, view: { mode: 'chase' }, events: [{ at: 0.2, name: 'missionComplete' }], seconds: 3 }, { from: 0.2, envelope: 0.1, peaks: [['f', 400, 1200]] });
    expect(win.peak).toBeGreaterThan(0.04);
    expect(win.peak).toBeLessThan(0.35);
    expect([523.25, 659.25, 783.99, 1046.5].some((f) => Math.abs(win.peaks.f.hz - f) < 8)).toBe(true);
    expect(win.envelope[20]).toBeGreaterThan(win.envelope[2] * 0.02); // still ringing at ~2 s
    const fail = await run({ aircraft: 'c172', state: quiet, view: { mode: 'chase' }, events: [{ at: 0.2, name: 'missionFail' }], seconds: 2.5 }, { from: 0.2, peaks: [['f', 200, 450]] });
    expect([392, 311.13, 261.63].some((f) => Math.abs(fail.peaks.f.hz - f) < 6)).toBe(true);
    expect(fail.peak).toBeLessThan(0.35);
    // paused (master muted at 0.05 s, engine running): the sting still plays, the engine does not
    const loud = { engineRpm: 0.9, throttle: 0.8 };
    const paused = await run({ aircraft: 'c172', state: loud, view: { mode: 'cockpit' }, muteAt: 0.05, events: [{ at: 0.6, name: 'missionComplete' }], seconds: 2 }, { from: 0.6, to: 1.6 });
    const silent = await run({ aircraft: 'c172', state: loud, view: { mode: 'cockpit' }, muteAt: 0.05, seconds: 2 }, { from: 0.6, to: 1.6 });
    expect(silent.rms).toBeLessThan(1e-3);
    expect(paused.rms).toBeGreaterThan(silent.rms * 20);
  }, T);

  it('worst case (afterburner, 500 kt, scrape, shaker, crash + touchdown at full volume) never clips', async (c) => {
    if (!h) return c.skip();
    const r = await run(
      {
        aircraft: 'fa18',
        volume: 1,
        state: { engineRpm: 1.05, throttle: 1, afterburner: 1, ias: 500 * KT, scraping: true, groundSpeed: 250, stallWarning: true, onGround: true, gearPosition: 0, gearDown: false },
        view: { mode: 'chase', distance: 8 },
        events: [
          { at: 0.5, name: 'crash' },
          { at: 0.6, name: 'touchdown', opts: { intensity: 1 } },
          { at: 0.7, name: 'abLight' },
        ],
        seconds: 3,
      },
      {},
    );
    expect(r.nonFinite).toBe(0);
    expect(r.peak).toBeLessThan(0.985);
  }, T);

  it('parameter ramps are click-free (Param smoothing, pause mute)', async (c) => {
    if (!h) return c.skip();
    for (const kind of ['param', 'mute']) {
      const r = await h.page.evaluate((k) => window.__H.rampProbe(k), kind);
      // a hard gain step on a full-scale sine would jump by up to 1.0; smoothed ramps stay
      // within ~1.3× the sine's own maximum slope
      expect(r.maxStep).toBeLessThan(r.naturalStep * 1.35);
      expect(r.peak).toBeGreaterThan(0.3);
      const env = r.envelope;
      expect(Math.min(...env.slice(10))).toBeLessThan(0.05); // it really did go (near) silent
    }
  }, T);

  it('throttle / N1 sweeps and camera switches stay bounded (no pops, no NaN)', async (c) => {
    if (!h) return c.skip();
    const steady = async (ac, s, view = { mode: 'cockpit' }) => (await run({ aircraft: ac, state: s, view })).maxStep;
    for (const [ac, a, b] of [
      ['c172', { engineRpm: 0.26, throttle: 0, ias: 30 }, { engineRpm: 1, throttle: 1, ias: 30 }],
      ['b737', { engineRpm: 0.21, throttle: 0, ias: 60 }, { engineRpm: 1, throttle: 1, ias: 60 }],
      ['fa18', { engineRpm: 0.25, throttle: 0, afterburner: 0, ias: 100 }, { engineRpm: 1, throttle: 1, afterburner: 1, ias: 100 }],
    ]) {
      const ref = Math.max(await steady(ac, a), await steady(ac, b));
      const sweep = await run({ aircraft: ac, timeline: [{ at: 0.3, state: a }, { at: 1.6, state: b }], seconds: 2 }, { from: 0.05 });
      expect(sweep.nonFinite).toBe(0);
      expect(sweep.maxStep).toBeLessThan(ref * 1.3 + 0.01);
    }
    const s = { engineRpm: 0.9, throttle: 0.9, ias: 150 * KT };
    const ref = Math.max(await steady('b737', s, { mode: 'cockpit' }), await steady('b737', s, { mode: 'chase', distance: 45 }));
    const sw = await run({
      aircraft: 'b737',
      state: s,
      view: { mode: 'cockpit', distance: 45 },
      viewAt: [
        { at: 0.7, mode: 'chase' },
        { at: 1.4, mode: 'cockpit' },
      ],
      seconds: 2,
    });
    expect(sw.maxStep).toBeLessThan(ref * 1.3 + 0.01);
    expect(sw.peak).toBeLessThan(0.95);
  }, T);

  it('cockpit view is muffled relative to outside; pause mutes smoothly', async (c) => {
    if (!h) return c.skip();
    const s = { engineRpm: 0.95, throttle: 1, ias: 140 * KT, onGround: true, groundSpeed: 140 * KT, altitudeAGL: 0 };
    const bands = [
      ['lo', 50, 400],
      ['hi', 2000, 8000],
    ];
    const inside = await run({ aircraft: 'b737', state: s, view: { mode: 'cockpit' } }, { bands });
    const outside = await run({ aircraft: 'b737', state: s, view: { mode: 'chase', distance: 45 } }, { bands });
    expect(inside.bands.hi - inside.bands.lo).toBeLessThan(outside.bands.hi - outside.bands.lo - 10);
    const paused = await run({ aircraft: 'c172', state: { engineRpm: 0.9, throttle: 0.8 }, muteAt: 1.0, seconds: 2 }, { envelope: 0.02 });
    const env = paused.envelope;
    expect(env[40]).toBeGreaterThan(0.01); // 0.8 s: playing
    expect(Math.max(...env.slice(70))).toBeLessThan(env[40] * 0.02); // 1.4 s+: silent (< −34 dB)
  }, T);

  it('fly-by past a tower camera: doppler drop and level peak at the pass', async (c) => {
    if (!h) return c.skip();
    const v = 150;
    const r = await run(
      { aircraft: 'fa18', state: { engineRpm: 0.85, throttle: 0.85, ias: v }, view: { mode: 'flyby', path: { camX: 40, camY: 100, camZ: 0, alt: 100, startZ: 450 } }, seconds: 6 },
      {
        from: 0.2,
        segments: [
          [0.3, 1.8, 1500, 9000],
          [4.2, 5.8, 700, 5000],
        ],
        envelope: 0.1,
      },
    );
    const [before, after] = r.segments;
    expect(before.hz / after.hz).toBeGreaterThan(1.6); // ≈ (c+v)/(c−v) for a straight pass
    const env = r.envelope;
    const peakAt = env.indexOf(Math.max(...env)) * 0.1;
    expect(peakAt).toBeGreaterThan(2.3); // loudest around the pass (t = 3 s) …
    expect(peakAt).toBeLessThan(4.2); // … (jet roar radiates aft, so slightly after)
    expect(r.nonFinite).toBe(0);
  }, T);
});

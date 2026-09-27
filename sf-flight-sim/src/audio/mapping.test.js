import { describe, it, expect } from 'vitest';
import {
  readState,
  createFrameState,
  createFrame,
  computeView,
  computeFrame,
  pistonParams,
  turbofanParams,
  fighterParams,
  airframeParams,
  mechParams,
  warnParams,
  mixParams,
  distanceGain,
  airAbsorptionHz,
  dopplerFactor,
  listenerMode,
  directivityWeights,
  touchdownIntensity,
} from './mapping.js';
import { PROFILES, profileFor } from './profiles.js';

const KT = 0.514444;
const W1 = { front: 1, rear: 1, side: 1 };

function snap(state, profile = PROFILES.c172) {
  return readState(state, profile, createFrameState(), 1 / 60, {});
}

describe('readState', () => {
  it('fills sensible defaults for a bare / placeholder state', () => {
    const s = snap({});
    expect(s.running).toBe(true);
    expect(s.ias).toBe(0);
    expect(s.gearPosition).toBe(1);
    expect(s.groundType).toBe('runway');
    expect(Number.isFinite(s.rpm01)).toBe(true);
  });

  it('spools toward throttle when engineRpm is missing (jet lag)', () => {
    const fs = createFrameState();
    const p = PROFILES.b737;
    const st = { throttle: 0 };
    const o = {};
    readState(st, p, fs, 1 / 60, o);
    const idle = o.rpm01;
    st.throttle = 1;
    for (let i = 0; i < 60; i++) readState(st, p, fs, 1 / 60, o);
    expect(o.rpm01).toBeGreaterThan(idle);
    expect(o.rpm01).toBeLessThan(0.6); // still spooling after 1 s
    for (let i = 0; i < 60 * 15; i++) readState(st, p, fs, 1 / 60, o);
    expect(o.rpm01).toBeCloseTo(1, 2);
  });

  it('crash stops the engine; scraping accepts boolean or number', () => {
    expect(snap({ crashed: true }).running).toBe(false);
    expect(snap({ scraping: true }).scraping).toBe(1);
    expect(snap({ scraping: 0.4 }).scraping).toBeCloseTo(0.4);
    expect(snap({ scraping: 'wingtip' }).scraping).toBe(1);
    expect(snap({ scraping: null }).scraping).toBe(0);
    expect(snap({ engineRpm: NaN, throttle: 0 }).rpm01).toBeGreaterThan(0);
  });
});

describe('engine parameter curves', () => {
  it('C172: firing frequency = rpm/60 × 2 (4-cylinder four-stroke), blade pass = rpm/60 × 2', () => {
    for (const rpm of [700, 1200, 2400, 2700]) {
      const p = pistonParams(snap({ engineRpm: rpm / 2700, throttle: 0.5 }), PROFILES.c172, W1);
      expect(p.firingHz).toBeCloseTo((rpm / 60) * 2, 6);
      expect(p.bladePassHz).toBeCloseTo((rpm / 60) * 2, 6);
      expect(p.cycleHz * 4).toBeCloseTo(p.firingHz, 6);
    }
  });

  it('C172: louder, raspier and brighter with throttle; idle is lumpier (more jitter)', () => {
    const idle = pistonParams(snap({ engineRpm: 0.26, throttle: 0 }), PROFILES.c172, W1);
    const cruise = pistonParams(snap({ engineRpm: 0.85, throttle: 0.7 }), PROFILES.c172, W1);
    const full = pistonParams(snap({ engineRpm: 1, throttle: 1 }), PROFILES.c172, W1);
    expect(idle.exhaustGain).toBeLessThan(cruise.exhaustGain);
    expect(cruise.exhaustGain).toBeLessThan(full.exhaustGain);
    expect(idle.raspGain).toBeLessThan(full.raspGain);
    expect(idle.lowpassHz).toBeLessThan(full.lowpassHz);
    expect(idle.idleMix).toBeGreaterThan(idle.powerMix);
    expect(full.powerMix).toBeGreaterThan(full.idleMix);
    expect(idle.idleMix ** 2 + idle.powerMix ** 2).toBeCloseTo(1, 6); // equal-power crossfade
    expect(idle.jitterHz / idle.cycleHz).toBeGreaterThan(full.jitterHz / full.cycleHz);
    const dead = pistonParams(snap({ engineRpm: 0.9, crashed: true }), PROFILES.c172, W1);
    expect(dead.exhaustGain + dead.propGain + dead.raspGain).toBe(0);
  });

  it('737: fan blade-pass = 24 × N1 shaft rate; buzzsaw only above ~80 % N1', () => {
    const p = PROFILES.b737;
    const idle = turbofanParams(snap({ engineRpm: 0.21 }, p), p, W1);
    const to = turbofanParams(snap({ engineRpm: 0.95 }, p), p, W1);
    expect(idle.bpfHz).toBeCloseTo((24 * 0.21 * 5175) / 60, 6);
    expect(to.bpfHz).toBeCloseTo((24 * 0.95 * 5175) / 60, 6);
    expect(idle.buzzGain).toBe(0);
    expect(to.buzzGain).toBeGreaterThan(0.1);
    expect(to.roarGain).toBeGreaterThan(idle.roarGain * 5);
    expect(to.roarHz).toBeGreaterThan(idle.roarHz);
    expect(Math.abs(to.detune)).toBeLessThan(0.003);
  });

  it('737 directivity: whine forward, roar aft', () => {
    const p = PROFILES.b737;
    const s = snap({ engineRpm: 0.9 }, p);
    const front = turbofanParams(s, p, directivityWeights({ mode: 'spectator', dir: 1 }));
    const back = turbofanParams(s, p, directivityWeights({ mode: 'spectator', dir: -1 }));
    expect(front.fanGain).toBeGreaterThan(back.fanGain * 2);
    expect(back.roarGain).toBeGreaterThan(front.roarGain * 2);
  });

  it('F/A-18: afterburner adds rumble, crackle and roar', () => {
    const p = PROFILES.fa18;
    const mil = fighterParams(snap({ engineRpm: 1, afterburner: 0 }, p), p, W1);
    const ab = fighterParams(snap({ engineRpm: 1, afterburner: 1 }, p), p, W1);
    expect(mil.abRumbleGain).toBe(0);
    expect(ab.abRumbleGain).toBeGreaterThan(0.3);
    expect(ab.abCrackleGain).toBeGreaterThan(0.1);
    expect(ab.roarGain).toBeGreaterThan(mil.roarGain);
    const idle = fighterParams(snap({ engineRpm: 0.25 }, p), p, W1);
    expect(idle.whineHz).toBeLessThan(mil.whineHz);
  });
});

describe('airframe / mechanics / warnings', () => {
  it('wind rises with airspeed and brightens; buffet near the stall only', () => {
    const p = PROFILES.c172;
    const slow = airframeParams(snap({ ias: 30 }), p);
    const fast = airframeParams(snap({ ias: 70 }), p);
    expect(fast.windGain).toBeGreaterThan(slow.windGain * 4);
    expect(fast.windHz).toBeGreaterThan(slow.windHz);
    expect(airframeParams(snap({ ias: 30, aoa: 5 }), p).buffetGain).toBe(0);
    expect(airframeParams(snap({ ias: 30, aoa: 16 }), p).buffetGain).toBeGreaterThan(0.2);
    expect(airframeParams(snap({ ias: 30, aoa: 16, onGround: true }), p).buffetGain).toBe(0);
  });

  it('rolling: asphalt has centre-line thumps, grass is louder and rougher with swish', () => {
    const p = PROFILES.b737;
    const rw = airframeParams(snap({ onGround: true, groundSpeed: 40, groundType: 'runway' }, p), p);
    const gr = airframeParams(snap({ onGround: true, groundSpeed: 40, groundType: 'ground' }, p), p);
    expect(rw.thumpHz).toBeCloseTo(40 / 15.24, 6);
    expect(rw.thumpGain).toBeGreaterThan(0);
    expect(gr.thumpGain).toBe(0);
    expect(gr.rollGain).toBeGreaterThan(rw.rollGain);
    expect(gr.roughness).toBeGreaterThan(rw.roughness);
    expect(gr.swishGain).toBeGreaterThan(0);
    expect(airframeParams(snap({ onGround: false, groundSpeed: 40 }, p), p).rollGain).toBe(0);
    expect(airframeParams(snap({ onGround: true, groundSpeed: 0 }, p), p).rollGain).toBe(0);
  });

  it('scrape noise follows state.scraping', () => {
    const p = PROFILES.fa18;
    expect(airframeParams(snap({ scraping: false, groundSpeed: 50 }, p), p).scrapeGain).toBe(0);
    expect(airframeParams(snap({ scraping: true, groundSpeed: 50 }, p), p).scrapeGain).toBeGreaterThan(0.3);
  });

  it('gear motor runs while the gear travels and clunks at the locks', () => {
    const p = PROFILES.b737;
    const fs = createFrameState();
    const o = {};
    const ev = [];
    const step = (g) => {
      ev.length = 0;
      mechParams(snap({ gearPosition: g }, p), p, fs, 1 / 60, o, ev);
      return [...ev];
    };
    step(1);
    expect(o.hydraulicLevel).toBe(0);
    step(0.9);
    expect(o.hydraulicLevel).toBe(1);
    let events = [];
    for (let g = 0.9; g >= 0; g -= 0.05) events = events.concat(step(Math.max(0, g)));
    events = events.concat(step(0));
    expect(events).toEqual(['gearUpLock']);
    for (let i = 0; i < 60; i++) step(0);
    expect(o.hydraulicLevel).toBe(0);
    const down = [];
    for (let g = 0.05; g <= 1.001; g += 0.05) down.push(...step(Math.min(1, g)));
    expect(down).toEqual(['gearDownLock']);
    // fixed gear: never a gear motor
    const c = PROFILES.c172;
    const fs2 = createFrameState();
    mechParams(snap({ gearPosition: 1 }), c, fs2, 1 / 60, o, []);
    mechParams(snap({ gearPosition: 0.5 }), c, fs2, 1 / 60, o, []);
    expect(o.hydraulicLevel).toBe(0);
  });

  it('flap motor: electric on the C172, hydraulic on jets', () => {
    for (const [p, key] of [
      [PROFILES.c172, 'electricLevel'],
      [PROFILES.b737, 'hydraulicLevel'],
    ]) {
      const fs = createFrameState();
      const o = {};
      mechParams(snap({ flaps: 0 }, p), p, fs, 1 / 60, o, []);
      mechParams(snap({ flaps: 0.02 }, p), p, fs, 1 / 60, o, []);
      expect(o[key]).toBeGreaterThan(0);
      for (let i = 0; i < 30; i++) mechParams(snap({ flaps: 0.02 }, p), p, fs, 1 / 60, o, []);
      expect(o[key]).toBe(0);
    }
  });

  it('stall warning: horn on the C172, shaker on jets; overspeed clacker with hysteresis', () => {
    const fs = createFrameState();
    expect(warnParams(snap({ stallWarning: true }), PROFILES.c172, fs)).toMatchObject({ horn: 1, shaker: 0 });
    expect(warnParams(snap({ stallWarning: true }, PROFILES.b737), PROFILES.b737, fs)).toMatchObject({ horn: 0, shaker: 1 });
    const p = PROFILES.b737;
    const at = (kt) => warnParams(snap({ ias: kt * KT }, p), p, fs).clacker;
    expect(at(330)).toBe(0);
    expect(at(345)).toBe(1);
    expect(at(339)).toBe(1); // hysteresis
    expect(at(335)).toBe(0);
    expect(warnParams(snap({ ias: 200 * KT }), PROFILES.c172, createFrameState()).clacker).toBe(0);
  });
});

describe('listener geometry and mix', () => {
  it('distance gain / air absorption fall off monotonically', () => {
    let g = Infinity;
    let f = Infinity;
    for (const d of [5, 30, 100, 300, 1000, 3000]) {
      expect(distanceGain(d, 30)).toBeLessThanOrEqual(g);
      expect(airAbsorptionHz(d)).toBeLessThanOrEqual(f);
      g = distanceGain(d, 30);
      f = airAbsorptionHz(d);
    }
    expect(distanceGain(1, 30)).toBe(2);
    expect(airAbsorptionHz(1000)).toBeLessThan(3000);
    expect(airAbsorptionHz(10)).toBeGreaterThan(15000);
  });

  it('doppler: approaching raises pitch, receding lowers it', () => {
    expect(dopplerFactor(0, -100)).toBeCloseTo(343 / 243, 6);
    expect(dopplerFactor(0, 100)).toBeCloseTo(343 / 443, 6);
    expect(dopplerFactor(50, 0)).toBeCloseTo(393 / 343, 6);
    expect(dopplerFactor(0, -1000)).toBe(2);
  });

  it('camera modes map to listening situations', () => {
    expect(listenerMode('cockpit', 50)).toBe('interior');
    expect(listenerMode('chase', 20)).toBe('near');
    expect(listenerMode('tower', 800)).toBe('spectator');
    expect(listenerMode('flyby', 40)).toBe('spectator');
    expect(listenerMode(undefined, 30)).toBe('near');
    expect(listenerMode(undefined, 1)).toBe('interior');
  });

  it('fly-by: doppler > 1 approaching, < 1 after passing; pan follows the side', () => {
    const fs = createFrameState();
    const o = {};
    const cam = { x: 30, y: 100, z: 0, rx: 1, ry: 0, rz: 0 };
    const src = (z) => ({ x: 0, y: 100, z, vx: 0, vy: 0, vz: -150, fx: 0, fy: 0, fz: -1 });
    computeView(cam, src(600), 'flyby', fs, 1 / 60, o);
    for (let z = 600; z > 200; z -= 2.5) computeView(cam, src(z), 'flyby', fs, 1 / 60, o);
    expect(o.doppler).toBeGreaterThan(1.5);
    expect(o.pan).toBeLessThan(-0.05); // aircraft on the camera's left (−X)
    expect(o.dir).toBeGreaterThan(0.9); // nose pointing at us
    for (let z = 200; z > -400; z -= 2.5) computeView(cam, src(z), 'flyby', fs, 1 / 60, o);
    expect(o.doppler).toBeLessThan(0.75);
    expect(o.dir).toBeLessThan(-0.9);
  });

  it('chase / cockpit cameras never apply doppler; cockpit mutes the exterior bus', () => {
    const fs = createFrameState();
    const o = {};
    const cam = { x: 0, y: 105, z: 20, rx: 1, ry: 0, rz: 0 };
    computeView(cam, { x: 0, y: 100, z: 0, vx: 0, vy: 0, vz: -200, fx: 0, fy: 0, fz: -1 }, 'chase', fs, 1 / 60, o);
    expect(o.doppler).toBe(1);
    const m = mixParams({ mode: 'interior', distance: 0, pan: 0 }, PROFILES.c172);
    expect(m.extGain).toBe(0);
    expect(m.intGain).toBe(1);
    expect(m.worldHz).toBeLessThan(1000);
    const far = mixParams({ mode: 'spectator', distance: 2000, pan: 0.5 }, PROFILES.b737);
    expect(far.extGain).toBeLessThan(0.1);
    expect(far.intGain).toBe(0);
    expect(far.warnGain).toBeLessThan(0.5);
  });

  it('camera cuts snap the doppler factor instead of gliding', () => {
    const fs = createFrameState();
    const o = {};
    const src = { x: 0, y: 100, z: 300, vx: 0, vy: 0, vz: -150, fx: 0, fy: 0, fz: -1 };
    computeView({ x: 0, y: 100, z: -2000, rx: 1, ry: 0, rz: 0 }, src, 'flyby', fs, 1 / 60, o);
    computeView({ x: 0, y: 100, z: -2000, rx: 1, ry: 0, rz: 0 }, src, 'flyby', fs, 1 / 60, o);
    const approaching = o.doppler;
    // flyby camera re-positions behind the aircraft: a teleport
    computeView({ x: 0, y: 100, z: 2000, rx: 1, ry: 0, rz: 0 }, src, 'flyby', fs, 1 / 60, o);
    expect(approaching).toBeGreaterThan(1.5);
    expect(o.cut).toBe(true);
    expect(o.doppler).toBeLessThan(0.75);
  });
});

describe('frame + profiles', () => {
  it('computeFrame emits the afterburner light-off once', () => {
    const p = PROFILES.fa18;
    const fs = createFrameState();
    const frame = createFrame();
    const view = { mode: 'near', distance: 20, pan: 0, dir: -1, doppler: 1 };
    const run = (ab) => {
      computeFrame(snap({ engineRpm: 1, afterburner: ab }, p), p, view, fs, 1 / 60, frame);
      return [...frame.events];
    };
    expect(run(0)).toEqual([]);
    expect(run(0.5)).toEqual(['abLight']);
    expect(run(1)).toEqual([]);
    run(0);
    expect(run(1)).toEqual(['abLight']);
  });

  it('profileFor falls back by engine type and honours config overrides', () => {
    expect(profileFor(null).id).toBe('c172');
    expect(profileFor({ id: 'x', config: { engine: 'jet', wingspan: 35, engineCount: 2 } }).id).toBe('b737');
    expect(profileFor({ id: 'x', config: { engine: 'jet', wingspan: 12, engineCount: 2 } }).id).toBe('fa18');
    expect(profileFor({ id: 'c172', config: { retractableGear: true, vSpeeds: { vne: 150 } } })).toMatchObject({ retractableGear: true, vne: 150 });
  });

  it('touchdown intensity grows with sink rate', () => {
    expect(touchdownIntensity(-0.3, 30)).toBeLessThan(touchdownIntensity(-2.5, 30));
    expect(touchdownIntensity(-10, 80)).toBe(1);
    expect(touchdownIntensity(undefined, undefined)).toBeGreaterThan(0);
  });
});

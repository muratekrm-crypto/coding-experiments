import { describe, it, expect } from 'vitest';
import { engineType, maxThrustOf, createFrame, fillFrame, createTouchdownDetector, createHistory, noseWheelIndex } from './frame.js';
import { KT } from './curves.js';

const C172 = { id: 'c172', name: 'Cessna 172S Skyhawk', engine: 'piston', engineCount: 1, vSpeeds: { vne: 163, stall: 40 }, engineSpec: { type: 'piston', staticThrust: 2400 }, gear: { wheels: [{ x: 0, z: -1.21 }, { x: -1.27, z: 0.43 }, { x: 1.27, z: 0.43 }] } };
const B737 = { id: 'b737', name: 'Boeing 737-800', engine: 'jet', engineCount: 2, retractableGear: true, vSpeeds: { vne: 340, mmo: 0.82, stall: 114 }, engineSpec: { type: 'jet', thrust: 121000 }, gear: { wheels: [{ x: 0, z: -14.4 }, { x: -2.86, z: 1.2 }, { x: 2.86, z: 1.2 }] } };
const FA18 = { id: 'fa18', name: 'F/A-18 Hornet', engine: 'jet', engineCount: 2, retractableGear: true, vSpeeds: { vne: 700, mmo: 1.8, stall: 112 }, engineSpec: { type: 'jet', thrust: 48900, thrustWet: 79000, afterburner: true } };

describe('audio frame', () => {
  it('engine sound type from the config', () => {
    expect(engineType(C172)).toBe('piston');
    expect(engineType(B737)).toBe('turbofan');
    expect(engineType(FA18)).toBe('fighter');
    expect(engineType(null)).toBe('piston');
  });
  it('normalises thrust by the max DRY thrust of all engines (afterburner > 1)', () => {
    expect(maxThrustOf(B737, 'turbofan')).toBe(242000);
    expect(maxThrustOf(C172, 'piston')).toBe(2400);
    const f = createFrame();
    fillFrame(f, { engineRpm: 1, thrust: 242000 }, B737, {});
    expect(f.thrust).toBeCloseTo(1, 6);
    fillFrame(f, { engineRpm: 1, thrust: 2 * 79000, afterburner: 1 }, FA18, {});
    expect(f.thrust).toBeCloseTo(79 / 48.9, 3);
    expect(f.ab).toBe(1);
    expect(f.type).toBe('fighter');
  });
  it('adapts if the flight model reports thrust in unexpected units', () => {
    const track = {};
    const f = createFrame();
    fillFrame(f, { engineRpm: 1, thrust: 242000 * 10 }, B737, track);
    expect(f.thrust).toBeLessThanOrEqual(1.6);
    expect(Number.isFinite(f.thrust)).toBe(true);
  });
  it('a crashed state is at rest: no airflow, buffet, roll or scrape from the frozen pre-crash values', () => {
    // the flight model stops integrating on a crash: airspeed/AoA/ground speed/scraping stay frozen
    const frozen = { engineRpm: 0.9, airspeed: 155.8, ias: 150, aoa: 22, sideslip: 8, groundSpeed: 40, verticalSpeed: -30, stall: true, stallWarning: true, scraping: true, onGround: true, crashed: true };
    const f = fillFrame(createFrame(), frozen, B737, {});
    for (const k of ['airspeed', 'ias', 'qNorm', 'qStall', 'aoa', 'sideslip', 'groundSpeed', 'verticalSpeed']) expect(f[k]).toBe(0);
    for (const k of ['stall', 'stallWarning', 'scraping', 'overspeed']) expect(f[k]).toBe(false);
    expect(f.crashed).toBe(true);
    // not crashed: the values pass through
    const g = fillFrame(createFrame(), { ...frozen, crashed: false }, B737, {});
    expect(g.airspeed).toBeCloseTo(155.8, 6);
    expect(g.scraping).toBe(true);
  });
  it('tolerates a sparse/placeholder state', () => {
    const f = fillFrame(createFrame(), { throttle: 0.5 }, C172, {});
    expect(f.rpm).toBe(0.5);
    expect(f.onGround).toBe(false);
    for (const k of ['rpm', 'thrust', 'power', 'airspeed', 'qNorm', 'qStall']) expect(Number.isFinite(f[k])).toBe(true);
  });
  it('overspeed clacker beyond VMO or MMO, never on the C172', () => {
    const f = createFrame();
    fillFrame(f, { ias: 350 * KT, mach: 0.6 }, B737, {});
    expect(f.overspeed).toBe(true);
    fillFrame(f, { ias: 300 * KT, mach: 0.85 }, B737, {});
    expect(f.overspeed).toBe(true);
    fillFrame(f, { ias: 300 * KT, mach: 0.6 }, B737, {});
    expect(f.overspeed).toBe(false);
    fillFrame(f, { ias: 200 * KT }, C172, {});
    expect(f.overspeed).toBe(false);
  });
  it('stall-relative dynamic pressure and nose-wheel index', () => {
    const f = fillFrame(createFrame(), { ias: 40 * KT }, C172, {});
    expect(f.qStall).toBeCloseTo(1, 6);
    expect(noseWheelIndex(B737)).toBe(0);
    expect(noseWheelIndex(FA18)).toBe(-1);
  });
});

describe('touchdown detection', () => {
  const frame = (over) => Object.assign(createFrame(), { onGround: false, groundSpeed: 70, verticalSpeed: -1.2, crashed: false, wheelCompression: [0, 0, 0] }, over);
  it('per wheel: main gear first, then the nose wheel (softer), once each', () => {
    const d = createTouchdownDetector();
    d.reset(false);
    const dt = 1 / 60;
    const events = [];
    for (let i = 0; i < 60; i++) events.push(...d.update(frame({}), dt, B737.gear.wheels).map((e) => ({ ...e, i })));
    for (let i = 60; i < 120; i++) events.push(...d.update(frame({ onGround: true, verticalSpeed: 0, wheelCompression: [0, 0.2, 0.2] }), dt, B737.gear.wheels).map((e) => ({ ...e, i })));
    for (let i = 120; i < 180; i++) events.push(...d.update(frame({ onGround: true, verticalSpeed: 0, wheelCompression: [0.15, 0.2, 0.2] }), dt, B737.gear.wheels).map((e) => ({ ...e, i })));
    expect(events.length).toBe(2);
    expect(events[0].i).toBe(60);
    expect(events[0].scale).toBe(1);
    expect(events[0].sink).toBeCloseTo(1.2, 6); // sink rate from just before contact
    expect(events[1].i).toBe(120);
    expect(events[1].scale).toBeLessThan(events[0].scale);
  });
  it('touchdowns carry the surface (no tyre squeal on grass)', () => {
    const d = createTouchdownDetector();
    d.reset(false);
    for (let i = 0; i < 60; i++) d.update(frame({ groundType: 'grass' }), 1 / 60, C172.gear.wheels);
    const ev = d.update(frame({ onGround: true, groundType: 'grass', wheelCompression: [0, 0.1, 0.1] }), 1 / 60, C172.gear.wheels);
    expect(ev.length).toBe(1);
    expect(ev[0].groundType).toBe('grass');
  });
  it('no touchdown on a bounce shorter than 0.3 s, none when crashed, none at spawn', () => {
    const d = createTouchdownDetector();
    d.reset(true);
    const dt = 1 / 60;
    let n = 0;
    for (let i = 0; i < 30; i++) n += d.update(frame({ onGround: true, wheelCompression: [0.1, 0.1, 0.1] }), dt).length; // spawned on the ground
    for (let i = 0; i < 10; i++) n += d.update(frame({}), dt).length; // 0.17 s hop
    for (let i = 0; i < 10; i++) n += d.update(frame({ onGround: true, wheelCompression: [0.1, 0.1, 0.1] }), dt).length;
    expect(n).toBe(0);
    for (let i = 0; i < 60; i++) d.update(frame({}), dt);
    expect(d.update(frame({ onGround: true, crashed: true, wheelCompression: [0.1, 0.1, 0.1] }), dt).length).toBe(0);
  });
  it('falls back to onGround transitions without per-wheel data', () => {
    const d = createTouchdownDetector();
    d.reset(false);
    let ev = [];
    for (let i = 0; i < 60; i++) ev = ev.concat(d.update(frame({ wheelCompression: null }), 1 / 60));
    ev = ev.concat(d.update(frame({ wheelCompression: null, onGround: true }), 1 / 60));
    expect(ev.length).toBe(1);
  });
});

describe('replay history', () => {
  it('records at a fixed rate, finds the sample nearest a position, replays events in order', () => {
    const h = createHistory(10, 20);
    const f = createFrame();
    const p = { x: 0, y: 100, z: 0 };
    const fwd = { x: 0, y: 0, z: -1 };
    for (let i = 0; i < 600; i++) {
      p.x = i; // 60 m/s at 60 fps
      f.rpm = i / 600;
      h.record(i / 60, f, p, fwd, 1 / 60);
      if (i === 300) h.event('touchdown', { sink: 1 });
    }
    expect(h.count).toBe(200); // ring buffer keeps 10 s at 20 Hz
    const idx = h.nearest({ x: 450, y: 100, z: 0 });
    const out = createFrame();
    const pos = {};
    h.sample(idx, out, pos);
    expect(Math.abs(pos.x - 450)).toBeLessThanOrEqual(3);
    expect(out.rpm).toBeCloseTo(pos.x / 600, 2);
    const iTd = h.nearest({ x: 300, y: 100, z: 0 });
    const ev = h.eventsBetween(iTd - 5, iTd + 5);
    expect(ev.map((e) => e.name)).toEqual(['touchdown']);
    expect(h.eventsBetween(iTd + 5, iTd + 50)).toEqual([]);
    h.clear();
    expect(h.count).toBe(0);
  });
});

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { AudioSystem, trafficPower, crashIsWater, trafficKey } from './index.js';
import { EventBus } from '../core/bus.js';

function fakeCtx() {
  return {
    THREE, bus: new EventBus(), settings: { volume: 0.7, callouts: true, traffic: true, wind: { speedKt: 8, fromDeg: 280 }, spawnId: 'sfo-28r' },
    camera: new THREE.PerspectiveCamera(), time: { elapsed: 0, dt: 0, frame: 0 }, cameraMode: 'chase', paused: false, manual: true,
    aircraft: { id: 'c172', config: { id: 'c172', engine: 'piston' }, state: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), engineRpm: 0.25, onGround: true } },
  };
}

describe('audio system (no AudioContext yet)', () => {
  it('is inert and safe before the first user gesture', () => {
    const ctx = fakeCtx();
    const sys = new AudioSystem(ctx, { listen: false });
    expect(sys.api.unlocked).toBe(false);
    expect(sys.api.play('ring')).toBe(false);
    expect(sys.api.say('hello')).toBe(false);
    for (let i = 0; i < 10; i++) expect(() => sys.update(1 / 60)).not.toThrow();
    expect(sys.api.stats().unlocked).toBe(false);
    expect(sys.api.stats().context).toBe(null);
    // bus events are handled even without an engine
    expect(() => ctx.bus.emit('aircraft:touchdown', { verticalSpeed: -1 })).not.toThrow();
    expect(() => ctx.bus.emit('aircraft:crash', { reason: 'Ditched in the Bay' })).not.toThrow();
    expect(() => ctx.bus.emit('settings:changed', { key: 'volume', value: 0.2 })).not.toThrow();
  });
  it('switching aircraft re-targets the GPWS profile', () => {
    const ctx = fakeCtx();
    const sys = new AudioSystem(ctx, { listen: false });
    sys.update(1 / 60);
    expect(sys.gpws.profile).toBe('none');
    ctx.aircraft = { id: 'b737', config: { id: 'b737', engine: 'jet' }, state: { ...ctx.aircraft.state } };
    sys.update(1 / 60);
    expect(sys.gpws.profile).toBe('airliner');
    ctx.aircraft = { id: 'fa18', config: { id: 'fa18', engine: 'jet', engineSpec: { afterburner: true } }, state: { ...ctx.aircraft.state } };
    sys.update(1 / 60);
    expect(sys.gpws.profile).toBe('fighter');
  });
});

describe('AI fly-by power from the ambient phase', () => {
  it('take-off/climb loud, taxi quiet, approach in between', () => {
    expect(trafficPower({ phase: 'takeoff' })).toBe(1);
    expect(trafficPower({ phase: 'climb' })).toBe(1);
    expect(trafficPower({ phase: 'taxi' })).toBeLessThan(0.3);
    expect(trafficPower({ phase: 'final' })).toBeGreaterThan(trafficPower({ phase: 'taxi' }));
    expect(trafficPower({ phase: 'rollout', speed: 60 })).toBeGreaterThan(trafficPower({ phase: 'rollout', speed: 10 }));
    expect(trafficPower({ y: 500 }, 5)).toBe(1); // unknown phase, climbing
  });
});

describe('crash sound: splash only for a ditching', () => {
  const waterWorld = { groundAt: (x, z, out) => Object.assign(out, { height: 0, type: 'water' }) };
  const landWorld = { groundAt: (x, z, out) => Object.assign(out, { height: 40, type: 'ground' }) };
  it('collisions are impacts even over the Bay (Bay Bridge deck, Bay ferries)', () => {
    const deck = { x: 2500, y: 60, z: -21000 };
    expect(crashIsWater('Collided with Bay Bridge', deck, waterWorld)).toBe(false);
    expect(crashIsWater('Collided with Bay Ferry — Tiburon', { x: 0, y: 4, z: -25000 }, waterWorld)).toBe(false);
    expect(crashIsWater('Collided with Golden Gate Bridge', deck, waterWorld)).toBe(false);
    expect(crashIsWater('Collided with Salesforce Tower', deck, landWorld)).toBe(false);
  });
  it('the flight model\'s ditch reasons are water', () => {
    expect(crashIsWater('Ditched in the Bay', { x: 0, y: 1, z: 0 }, landWorld)).toBe(true);
    expect(crashIsWater('Ditched in the Pacific', null, null)).toBe(true);
  });
  it('other reasons are decided by what is under the wreck', () => {
    expect(crashIsWater('Crashed into terrain', { x: 0, y: 41, z: 0 }, landWorld)).toBe(false);
    expect(crashIsWater('Hard landing', { x: 0, y: 2, z: 0 }, waterWorld)).toBe(true);
    expect(crashIsWater('Crashed into terrain', { x: 0, y: 200, z: 0 }, waterWorld)).toBe(false); // e.g. a pier/hill edge high above
    expect(crashIsWater('Prop strike', null, null)).toBe(false);
  });
  it('AudioSystem plays a boom for the Bay Bridge (crash event data)', async () => {
    const ctx = fakeCtx();
    ctx.world = waterWorld;
    const sys = new AudioSystem(ctx, { listen: false });
    const events = [];
    sys.engine = { event: (n, d) => events.push([n, d]) }; // stand-in engine: record the event
    sys._crash('Collided with Bay Bridge', { position: { x: 2500, y: 60, z: -21000 }, airspeed: 90 });
    expect(events).toEqual([['crash', expect.objectContaining({ water: false })]]);
  });
});

describe('AI fly-by slots', () => {
  it('follow aircraft by callsign (ambient list entries are pooled objects)', () => {
    expect(trafficKey({ callsign: 'GGA417' })).toBe('GGA417');
    const anon = {};
    expect(trafficKey(anon)).toBe(anon);
  });
});

describe('callouts off: ATC keeps its state silently', () => {
  it('turning callouts back on later never speaks the stale spawn clearance', () => {
    const ctx = fakeCtx();
    ctx.settings.callouts = false;
    const sys = new AudioSystem(ctx, { listen: false });
    const said = [];
    sys.speech = { available: true, busy: false, enqueue: (x) => said.push(x), update() {}, cancelAll() {}, setEnabled() {}, setVolume() {}, stats: () => ({}) };
    sys.engine = { play() {}, event() {}, setPaused() {}, update() {}, updateTraffic() {}, trafficIdle: () => true, stats: () => ({}) };
    // spawn on 28R; 10 s with callouts off: the take-off clearance is due (and dropped)
    for (let i = 0; i < 600; i++) {
      ctx.time.elapsed += 1 / 60;
      sys.update(1 / 60);
    }
    expect(said.length).toBe(0);
    expect(sys.atc.state.initDue).toBe(null); // the state machine ran
    ctx.settings.callouts = true;
    for (let i = 0; i < 60; i++) {
      ctx.time.elapsed += 1 / 60;
      sys.update(1 / 60);
    }
    expect(said.flatMap((e) => e.lines.map((l) => l.text)).join(' ')).not.toMatch(/cleared for takeoff/i);
  });
});

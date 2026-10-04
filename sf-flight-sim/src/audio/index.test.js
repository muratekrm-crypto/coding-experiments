import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { AudioSystem, trafficPower } from './index.js';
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

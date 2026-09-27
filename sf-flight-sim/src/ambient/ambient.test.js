import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { EventBus } from '../core/bus.js';
import { World } from '../core/world.js';
import { createAmbient, nightFromHour } from './index.js';

function makeCtx({ traffic = true, hour = 14 } = {}) {
  const bus = new EventBus();
  const settings = {
    traffic,
    timeOfDay: hour,
    quality: 'high',
    wind: { speedKt: 8, fromDeg: 280 },
    set(k, v) {
      settings[k] = v;
      bus.emit('settings:changed', { key: k, value: v });
    },
  };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 150000);
  camera.position.set(-8766, 120, -21800); // near the Golden Gate
  return { THREE, scene, camera, bus, settings, world: new World(), env: null, airports: null, landmarks: null, city: null, aircraft: null };
}

function visibleObjects(root) {
  let n = 0;
  root.traverseVisible((o) => {
    if (o.isMesh || o.isPoints) n++;
  });
  return n;
}

describe('ambient system', () => {
  it('populates ctx.ambient and stays within the draw-call budget', () => {
    const ctx = makeCtx();
    const amb = createAmbient(ctx, { fallbackBridges: true });
    for (let i = 0; i < 30; i++) amb.update(1 / 60);
    expect(ctx.ambient.aircraft.length).toBeGreaterThan(8);
    expect(ctx.ambient.boats.length).toBeGreaterThan(20);
    const a = ctx.ambient.aircraft[0];
    for (const k of ['x', 'y', 'z', 'heading', 'type', 'callsign']) expect(a[k]).toBeDefined();
    expect(ctx.ambient.stats().vehicles).toBeGreaterThan(500);
    // ≤ 40 draw calls: every visible mesh / points object is one draw
    expect(visibleObjects(amb.root)).toBeLessThanOrEqual(16);
    expect(ctx.ambient.stats().drawCalls).toBeLessThanOrEqual(40);
  });

  it('settings.traffic = false hides everything, empties the lists and disables collisions', () => {
    const ctx = makeCtx({ traffic: false });
    const amb = createAmbient(ctx, { fallbackBridges: true });
    amb.update(1 / 60);
    expect(amb.root.visible).toBe(false);
    expect(visibleObjects(ctx.scene)).toBe(0);
    expect(ctx.ambient.aircraft.length).toBe(0);
    expect(ctx.ambient.boats.length).toBe(0);
    // toggling on at runtime brings it back; off again clears it
    ctx.settings.set('traffic', true);
    amb.update(1 / 60);
    expect(amb.root.visible).toBe(true);
    expect(ctx.ambient.aircraft.length).toBeGreaterThan(0);
    const f = ctx.ambient.aircraft[0];
    expect(ctx.world.collide(f.x, f.y + 3, f.z, 1)).not.toBeNull();
    ctx.settings.set('traffic', false);
    amb.update(1 / 60);
    expect(visibleObjects(ctx.scene)).toBe(0);
    expect(ctx.ambient.aircraft.length).toBe(0);
    expect(ctx.world.collide(f.x, f.y + 3, f.z, 1)).toBeNull();
  });

  it('is deterministic: same seed + same frames → same traffic', () => {
    const run = () => {
      const ctx = makeCtx();
      const amb = createAmbient(ctx, { seed: 5, fallbackBridges: true });
      for (let i = 0; i < 120; i++) amb.update(1 / 30);
      return JSON.stringify([ctx.ambient.aircraft.map((a) => [a.callsign, a.x.toFixed(4), a.y.toFixed(4)]), ctx.ambient.boats.map((b) => [b.name, b.x.toFixed(4)])]);
    };
    expect(run()).toBe(run());
  });

  it('paused frames (dt = 0) change nothing', () => {
    const ctx = makeCtx();
    const amb = createAmbient(ctx, { fallbackBridges: true });
    amb.update(1);
    const before = JSON.stringify(ctx.ambient.aircraft.map((a) => [a.x, a.y, a.z]));
    for (let i = 0; i < 10; i++) amb.update(0);
    expect(JSON.stringify(ctx.ambient.aircraft.map((a) => [a.x, a.y, a.z]))).toBe(before);
  });

  it('per-frame update is cheap', () => {
    const ctx = makeCtx({ hour: 21 });
    const amb = createAmbient(ctx, { fallbackBridges: true });
    for (let i = 0; i < 60; i++) amb.update(1 / 60); // warm up
    const t0 = performance.now();
    for (let i = 0; i < 600; i++) amb.update(1 / 60);
    const ms = (performance.now() - t0) / 600;
    expect(ms).toBeLessThan(2.5); // typically ~0.2–0.4 ms
  });

  it('night factor fallback follows a late-September SF day', () => {
    expect(nightFromHour(13)).toBe(0);
    expect(nightFromHour(22)).toBe(1);
    expect(nightFromHour(3)).toBe(1);
    expect(nightFromHour(19.4)).toBeGreaterThan(0.2);
    expect(nightFromHour(19.4)).toBeLessThan(0.8);
  });
});

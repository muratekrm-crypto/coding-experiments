// Crash visuals driven by the REAL flight model, wired exactly like main.js: sim.update() →
// (crash transition) bus 'aircraft:crash' {reason, state} → systems update. The flight model zeroes
// state.velocity at the impact BEFORE the event, so the aircraft system must use the velocity it
// saw on the last live frame (QA v3: crashes never hid the airframe / threw debris in the app).
import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { EventBus } from '../core/bus.js';
import { AIRCRAFT, createFlightSim } from '../flight/index.js';
import { init as initAircraft } from './index.js';
import { isWaterImpact } from './effects.js';

vi.setConfig({ testTimeout: 120000 });

const ELEV = 4;
/**
 * Flat land at 4 m MSL, the "Bay" (water, sea level, seabed −20 m) for x > 6000, and optional
 * obstacles (same interface as src/core/world.js).
 */
function makeWorld(obstacles = []) {
  const isWater = (x) => x > 6000;
  const world = {
    terrain: null,
    surfaces: [],
    obstacles,
    heightAt: (x, z) => (isWater(x, z) ? -20 : ELEV),
    groundAt(x, z, o = { height: 0, type: 'ground', friction: 0.8 }) {
      if (isWater(x, z)) {
        o.height = 0;
        o.type = 'water';
        o.friction = 0.8;
      } else {
        o.height = ELEV;
        o.type = 'ground';
        o.friction = 0.6;
      }
      return o;
    },
    collide(x, y, z, r) {
      for (const ob of world.obstacles) {
        const h = ob.test(x, y, z, r);
        if (h) return h;
      }
      return null;
    },
  };
  return world;
}

/** A bridge tower standing in the water (like the Golden Gate's south tower), 227 m tall. */
function towerAt(x, z, label) {
  const hit = { name: 'bridge', label };
  return { name: 'bridge', test: (px, py, pz, r) => (Math.hypot(px - x, pz - z) < 20 + r && py - r < 227 ? hit : null) };
}

const controls = (o = {}) => ({ pitch: 0, roll: 0, yaw: 0, throttle: 0.7, brake: 0, flapsDetent: 0, gearDown: false, parkingBrake: false, speedbrake: 0, lightsOn: true, trim: 0, ...o });

/** Flies until the crash (main.js order), then `after` more seconds. */
async function crashRun(id, world, spawn, ctl, after = 0.5) {
  const bus = new EventBus();
  const settings = { quality: 'low', flightAssist: true, wind: { speedKt: 0, fromDeg: 0 }, set() {} };
  const config = AIRCRAFT[id];
  const sim = createFlightSim({ config, world, bus, settings });
  sim.reset(spawn);
  const ctx = {
    THREE,
    bus,
    world,
    settings,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1.5e5),
    renderer: null,
    time: { elapsed: 0, dt: 1 / 60, frame: 0 },
    cameraMode: 'chase',
    paused: false,
  };
  ctx.aircraft = { id, config, sim, state: sim.state };
  const sys = await initAircraft(ctx);
  let crashed = false;
  let speedBefore = 0;
  let event = null;
  bus.on('aircraft:crash', (e) => (event = { reason: e.reason, speedOnState: e.state.velocity.length(), y: e.state.position.y }));
  const frame = () => {
    ctx.time.frame++;
    sys.update(1 / 60, ctx);
  };
  for (let i = 0; i < 60 * 90 && !crashed; i++) {
    speedBefore = sim.state.velocity.length();
    sim.update(1 / 60, ctl);
    if (sim.state.crashed && !crashed) bus.emit('aircraft:crash', { reason: sim.state.crashReason, state: sim.state });
    crashed = sim.state.crashed;
    frame();
  }
  const atCrash = { ...ctx.aircraftVisual.effects.stats(), crash: { ...ctx.aircraftVisual.effects.crash } };
  for (let i = 0; i < Math.round(after * 60); i++) frame();
  return { ctx, sys, sim, event, speedBefore, atCrash, av: ctx.aircraftVisual, fx: ctx.aircraftVisual.effects, frame };
}

describe('crash visuals with the real flight model', () => {
  it('737 flown into the ground: impact speed reaches the effects, airframe hidden, fireball + debris', async () => {
    const r = await crashRun('b737', makeWorld(), { x: 3000, z: 2000, alt: 120, heading: 0, onGround: false, speed: 90, gearDown: false, throttle: 0.7 }, controls({ pitch: -1 }));
    expect(r.event, 'crashed').toBeTruthy();
    expect(r.event.reason).not.toMatch(/^Ditched/);
    // the flight model really did zero the state velocity before the event…
    expect(r.event.speedOnState).toBeLessThan(0.5);
    expect(r.speedBefore).toBeGreaterThan(60);
    // …and the aircraft system still used the impact velocity
    expect(r.atCrash.crash.water).toBe(false);
    expect(r.av.hidden).toBe(true);
    expect(r.av.model.group.visible).toBe(false);
    expect(r.atCrash.debris).toBeGreaterThan(0);
    expect(r.atCrash.glow).toBeGreaterThan(50);
    // debris thrown along the flight path (north, −Z) and lying on the ground after a while
    for (let i = 0; i < 60 * 12; i++) r.frame();
    const items = r.fx.debris.items;
    const meanDz = items.reduce((a, it) => a + (it.p.z - r.atCrash.crash.pos.z), 0) / items.length;
    expect(meanDz).toBeLessThan(-5);
    const resting = items.filter((it) => it.rest).length;
    expect(resting).toBeGreaterThan(items.length * 0.8);
    for (const it of items) expect(it.p.y).toBeGreaterThan(ELEV - 0.01);
  });

  it('Hornet into a bridge tower 170 m above the water: fireball (no mid-air splash), wreckage falls and sinks', async () => {
    const world = makeWorld([towerAt(9000, -3000, 'Golden Gate Bridge')]);
    const r = await crashRun('fa18', world, { x: 9000, z: 0, alt: 170, heading: 0, onGround: false, speed: 150, gearDown: false, throttle: 0.7 }, controls());
    expect(r.event.reason).toBe('Collided with Golden Gate Bridge');
    expect(r.event.y).toBeGreaterThan(120);
    expect(r.atCrash.crash.water).toBe(false);
    expect(r.atCrash.crash.elevated).toBe(true);
    expect(r.atCrash.glow, 'fireball').toBeGreaterThan(50);
    expect(r.av.hidden).toBe(true);
    expect(r.atCrash.debris).toBeGreaterThan(0);
    // no splash spray at the impact: every smoke puff emitted at the crash is near the impact height
    const d = r.fx.smoke.data;
    for (let i = 0; i < r.fx.smoke.count; i++) expect(d[i * 20 + 1], 'no mid-air splash puff').toBeGreaterThan(60);
    // 12 s later the wreckage has hit the water (spray at the surface) and sunk; nothing burns on
    // the water and nothing is left hanging at the tower
    const splash = r.fx.debris.onSplash;
    const splashY = [];
    r.fx.debris.onSplash = (x, y, z, size, speed) => {
      splashY.push(y);
      splash(x, y, z, size, speed);
    };
    for (let i = 0; i < 60 * 12; i++) r.frame();
    const items = r.fx.debris.items;
    expect(items.filter((it) => it.sink > 0).length).toBeGreaterThan(items.length * 0.9);
    expect(splashY.length, 'spray where the wreckage hit the water').toBeGreaterThan(items.length * 0.5);
    for (const y of splashY) expect(Math.abs(y)).toBeLessThan(0.5);
    expect(r.fx.stats().glow, 'no fire left once the wreck sank').toBeLessThan(5);
    // the cameras followed the main piece of wreckage down to the water
    expect(r.av.holder.position.y).toBeLessThan(2);
    expect(r.av.holder.position.distanceTo(r.atCrash.crash.pos)).toBeGreaterThan(100);
  });

  // QA v3 r2: a low obstacle hit over the Bay (an AI ship) left the fire and smoke column burning
  // in mid-air after the wreckage had sunk, and the cameras on the empty impact point
  it.each([
    ['b737', 18, 30],
    ['c172', 9, 14],
    ['fa18', 12, 18],
  ])('%s into a ship %i m above the Bay: the fire rides the wreck into the water and goes out', async (id, alt, top) => {
    const ship = { name: 'ship', label: 'container ship' };
    const world = makeWorld([{ name: 'ship', test: (x, y, z, r) => (Math.abs(x - 9000) < 20 + r && Math.abs(z + 250) < 60 + r && y - r < top ? ship : null) }]);
    const spawn = { x: 9000, z: 0, alt, heading: 0, onGround: false, speed: id === 'c172' ? 50 : 110, flaps: 0, gearDown: false, throttle: 0.7 };
    const r = await crashRun(id, world, spawn, controls(), 0.2);
    expect(r.event.reason).toBe('Collided with container ship');
    expect(r.event.y).toBeGreaterThan(4);
    expect(r.atCrash.crash.water, 'a fireball, not a ditching splash').toBe(false);
    expect(r.atCrash.crash.elevated, 'the wreck falls from the impact point').toBe(true);
    expect(r.av.hidden).toBe(true);
    for (let i = 0; i < 60 * 20; i++) r.frame();
    const items = r.fx.debris.items;
    expect(items.filter((it) => it.sink > 0).length).toBeGreaterThan(items.length * 0.9);
    // nothing burns in mid-air at the impact point once the wreck has sunk
    const g = r.fx.glow;
    for (let i = 0; i < g.count; i++) expect(g.data[i * 20 + 1], 'fire particle height').toBeLessThan(3);
    // the cameras followed the wreck down to the water
    expect(r.av.holder.position.y).toBeLessThan(1);
  });

  it('C172 dived into the Bay: "Ditched in the Bay" splash, airframe breaks up at speed', async () => {
    const r = await crashRun('c172', makeWorld(), { x: 9000, z: 2000, alt: 80, heading: 0, onGround: false, speed: 55, gearDown: true, throttle: 0.7 }, controls({ pitch: -1, gearDown: true }));
    expect(r.event.reason).toBe('Ditched in the Bay');
    expect(r.speedBefore).toBeGreaterThan(45);
    expect(r.atCrash.crash.water).toBe(true);
    expect(r.atCrash.glow, 'no fireball on a ditching').toBe(0);
    expect(r.atCrash.smoke, 'splash').toBeGreaterThan(100);
    expect(r.av.hidden).toBe(true);
    expect(r.atCrash.debris).toBeGreaterThan(0);
    // splash puffs start at the water surface
    const d = r.fx.smoke.data;
    let minY = Infinity;
    for (let i = 0; i < r.fx.smoke.count; i++) minY = Math.min(minY, d[i * 20 + 1]);
    expect(minY).toBeLessThan(3);
  });

  it('a reset of the flight model in place brings the intact aircraft back', async () => {
    const r = await crashRun('fa18', makeWorld(), { x: 3000, z: 2000, alt: 120, heading: 0, onGround: false, speed: 150, gearDown: false, throttle: 0.7 }, controls({ pitch: -1 }));
    expect(r.av.hidden).toBe(true);
    r.sim.reset({ x: 0, z: 0, alt: 300, heading: 90, onGround: false, speed: 150, gearDown: false, throttle: 0.7 });
    r.frame();
    expect(r.av.hidden).toBe(false);
    expect(r.av.model.group.visible).toBe(true);
    expect(r.fx.stats()).toEqual({ smoke: 0, glow: 0, debris: 0 });
    expect(r.av.holder.position.distanceTo(r.sim.state.position)).toBeLessThan(1e-6);
  });

  it('an instant replay of the crash re-creates it and leaves the live wreck exactly as it lay', async () => {
    const r = await crashRun('b737', makeWorld(), { x: 3000, z: 2000, alt: 120, heading: 0, onGround: false, speed: 90, gearDown: false, throttle: 0.7 }, controls({ pitch: -1 }), 8);
    const before = r.fx.debris.items.map((it) => it.p.clone());
    expect(before.length).toBeGreaterThan(0);
    const rp = r.av.replay;
    expect(rp.start()).toBe(true);
    expect(r.av.hidden, 'intact aircraft at the start of the replay').toBe(false);
    let sawCrash = false;
    for (let i = 0; i < 60 * 40 && rp.active; i++) {
      r.ctx.time.dt = 1 / 60;
      r.sys.update(0, r.ctx); // sim paused: dt 0, the replay runs on ctx.time.dt
      if (r.av.hidden) sawCrash = true;
    }
    expect(rp.active).toBe(false);
    expect(sawCrash, 'the replay shows the break-up').toBe(true);
    expect(r.av.hidden).toBe(true);
    const after = r.fx.debris.items.map((it) => it.p);
    expect(after.length).toBe(before.length);
    for (let i = 0; i < after.length; i++) expect(after[i].distanceTo(before[i])).toBeLessThan(1e-3);
  });
});

describe('isWaterImpact', () => {
  const world = makeWorld();
  const over = (y) => ({ x: 9000, y, z: 0 });
  it('only the flight model\'s ditching reasons (or a reason-less impact at the surface) splash', () => {
    expect(isWaterImpact('Ditched in the Bay', 'water', over(1), world)).toBe(true);
    expect(isWaterImpact('Ditched in the Pacific', 'water', over(1), world)).toBe(true);
    for (const reason of ['Collided with Golden Gate Bridge', 'Collided with Bay Bridge', 'Collided with Bay Heli Tours helicopter N91HT', 'Collided with Pacific Crest 412', 'Collided with TransPacific 88', 'Crashed into terrain']) {
      expect(isWaterImpact(reason, 'water', over(176), world), reason).toBe(false);
      expect(isWaterImpact(reason, 'water', over(2), world), reason).toBe(false);
    }
    expect(isWaterImpact('', 'water', over(1.5), world)).toBe(true);
    expect(isWaterImpact('', 'water', over(176), world)).toBe(false);
    expect(isWaterImpact('', 'ground', { x: 0, y: 5, z: 0 }, world)).toBe(false);
  });
});

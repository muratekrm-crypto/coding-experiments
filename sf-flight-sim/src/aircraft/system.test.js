// System-level tests of the aircraft visuals (#7) + camera (#8) systems on a fake engine context:
// model swaps, cockpit interiors, effects pools, replay through the bus, camera requests.
import { describe, it, expect, vi } from 'vitest';

// model builds are CPU-heavy: allow for a busy machine
vi.setConfig({ testTimeout: 60000 });
import * as THREE from 'three';
import { EventBus } from '../core/bus.js';
import { AIRCRAFT } from '../flight/aircraft-configs.js';
import { init as initAircraft } from './index.js';
import { init as initCamera } from '../camera/index.js';
import { buildModel, MODEL_IDS } from './models/index.js';
import { ParticlePool } from './particles.js';

function fakeState(config) {
  const n = config.gear.wheels.length;
  return {
    position: new THREE.Vector3(1930, config.gearHeight, 862),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    flapsAngle: 0,
    gearPosition: 1,
    gearCompression: config.gear.wheels.map((w) => w.staticCompression),
    steering: 0,
    speedbrake: 0,
    engineRpm: 0.3,
    afterburner: 0,
    throttle: 0.2,
    onGround: true,
    groundSpeed: 0,
    airspeed: 0,
    lightsOn: true,
    scraping: false,
    crashed: false,
    aoa: 0,
    gForce: 1,
    altitudeMSL: config.gearHeight,
    altitudeAGL: 0,
    verticalSpeed: 0,
    groundType: 'runway',
    brake: 0,
    wheelsN: n,
  };
}

function makeCtx(id = 'c172') {
  const bus = new EventBus();
  const world = {
    groundAt: (x, z, out = {}) => Object.assign(out, { height: 0, type: x > 50000 ? 'water' : 'runway', friction: 0.8 }),
    heightAt: () => 0,
    obstacles: [],
  };
  const ctx = {
    THREE,
    bus,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1.5e5),
    renderer: null,
    world,
    settings: { quality: 'low', set() {} },
    time: { elapsed: 0, dt: 1 / 60, frame: 0 },
    cameraMode: 'chase',
    paused: false,
    airports: { towerCab: { x: -424, y: 63, z: 599 } },
  };
  const setAircraft = (aid) => {
    const config = AIRCRAFT[aid];
    ctx.aircraft = { id: aid, config, sim: null, state: fakeState(config) };
    bus.emit('aircraft:changed', ctx.aircraft);
  };
  setAircraft(id);
  return { ctx, setAircraft };
}

async function makeSystems(id) {
  const { ctx, setAircraft } = makeCtx(id);
  const aircraft = await initAircraft(ctx);
  const camera = await initCamera(ctx);
  const step = (n = 1, dt = 1 / 60) => {
    for (let i = 0; i < n; i++) {
      ctx.time.dt = dt;
      ctx.time.frame++;
      const sdt = ctx.paused ? 0 : dt;
      aircraft.update(sdt, ctx);
      camera.update(sdt, ctx);
    }
  };
  return { ctx, setAircraft, aircraft, camera, step };
}

describe('aircraft system', () => {
  it('publishes ctx.aircraftVisual and swaps the model on aircraft:changed', async () => {
    const { ctx, setAircraft, step } = await makeSystems('c172');
    const av = ctx.aircraftVisual;
    expect(av.holder).toBeInstanceOf(THREE.Object3D);
    expect(av.model.id).toBe('c172');
    expect(av.info.cockpitEye).toHaveLength(3);
    expect(av.info.chase.distance).toBeGreaterThan(5);
    step(5);
    setAircraft('b737');
    expect(av.model.id).toBe('b737');
    expect(av.info.radius).toBeGreaterThan(15);
    // only one aircraft model is ever in the holder
    expect(av.holder.children.filter((c) => ['c172', 'b737', 'fa18'].includes(c.name))).toHaveLength(1);
    step(2);
    expect(av.holder.position.distanceTo(ctx.aircraft.state.position)).toBeLessThan(1e-6);
  });

  it('parks switched-away models and brings them back without a rebuild; cap, idle time and quality dispose them (QA v3 r2)', async () => {
    const { ctx, setAircraft, step } = await makeSystems('c172');
    const av = ctx.aircraftVisual;
    const disposed = new Set();
    const watch = (m) => {
      const d = m.dispose;
      m.dispose = () => {
        disposed.add(m);
        d.call(m);
      };
      return m;
    };
    const c172 = watch(av.model);
    step(95); // the cockpit interior is prebuilt meanwhile
    const cockpit = av.model.group.children.find((c) => /cockpit/.test(c.name));
    expect(cockpit).toBeTruthy();
    setAircraft('b737');
    const b737 = watch(av.model);
    expect(disposed.has(c172), 'parked, not disposed').toBe(false);
    expect(av.stats().cached).toEqual(['c172|low']);
    // back to the C172: the very same model (and its cockpit), no rebuild
    setAircraft('c172');
    expect(av.model === c172, 'the parked C172 came back').toBe(true);
    expect(av.stats().attach.reused).toBe(true);
    expect(av.model.group.children.find((c) => /cockpit/.test(c.name)) === cockpit).toBe(true);
    const shown = av.holder.children.filter((c) => ['c172', 'b737', 'fa18'].includes(c.name));
    expect(shown.length === 1 && shown[0] === c172.group).toBe(true);
    expect(av.stats().cached).toEqual(['b737|low']);
    // quality 'low' keeps one parked model: the Hornet pushes the oldest (737) out
    setAircraft('fa18');
    const fa18 = watch(av.model);
    expect(av.stats().attach.reused).toBe(false);
    expect(disposed.has(b737)).toBe(true);
    expect(disposed.has(c172)).toBe(false);
    expect(av.stats().cached).toEqual(['c172|low']);
    // unused for a few minutes: disposed
    step(1900, 0.1);
    expect(disposed.has(c172)).toBe(true);
    expect(av.stats().cached).toEqual([]);
    // a quality change rebuilds the shown model and drops every parked one
    setAircraft('c172');
    const c172b = watch(av.model);
    expect(av.stats().cached).toEqual(['fa18|low']);
    ctx.settings.quality = 'medium';
    ctx.bus.emit('settings:changed', { key: 'quality', value: 'medium' });
    expect(av.model.id).toBe('c172');
    expect(av.model !== c172b, 'rebuilt for the new quality').toBe(true);
    expect(disposed.has(c172b)).toBe(true);
    expect(disposed.has(fa18)).toBe(true);
    expect(av.stats().cached).toEqual([]);
  });

  it('builds the cockpit interior in the background and shows it only in the cockpit view', async () => {
    const { ctx, step } = await makeSystems('fa18');
    const av = ctx.aircraftVisual;
    step(95);
    const interior = av.model.group.children.find((c) => /cockpit/.test(c.name));
    expect(interior, 'cockpit prebuilt after ~1.5 s').toBeTruthy();
    expect(interior.visible).toBe(false);
    ctx.bus.emit('camera:set', { mode: 'cockpit' });
    step(1);
    expect(ctx.cameraMode).toBe('cockpit');
    expect(av.interior).toBe(true);
    expect(interior.visible).toBe(true);
    ctx.bus.emit('camera:set', { mode: 'chase' });
    step(1);
    expect(interior.visible).toBe(false);
  });

  it('replays the last seconds through the bus, pauses the sim and restores it', async () => {
    const { ctx, step } = await makeSystems('c172');
    const events = [];
    ctx.bus.on('replay:state', (e) => events.push(e.active));
    ctx.bus.on('camera:mode', (e) => events.push(e.mode));
    const s = ctx.aircraft.state;
    for (let i = 0; i < 300; i++) {
      s.position.z -= 0.5;
      s.velocity.set(0, 0, -30);
      step(1);
    }
    ctx.bus.emit('camera:set', { mode: 'replay' });
    expect(ctx.aircraftVisual.replay.active).toBe(true);
    expect(ctx.paused).toBe(true);
    expect(ctx.cameraMode).toBe('replay');
    const zStart = ctx.aircraftVisual.holder.position.z;
    step(30);
    // the shown pose comes from the buffer (the live aircraft is frozen at the end)
    expect(ctx.aircraftVisual.holder.position.z).toBeGreaterThan(s.position.z + 50);
    expect(Math.abs(ctx.aircraftVisual.holder.position.z - zStart)).toBeGreaterThan(5);
    step(400);
    expect(ctx.aircraftVisual.replay.active).toBe(false);
    expect(ctx.paused).toBe(false);
    expect(ctx.cameraMode).toBe('chase');
    // (listener order decides which of the paired events is recorded first)
    expect(events.slice(0, 2).sort()).toEqual(['replay', true].sort());
    expect(events.slice(2).sort()).toEqual(['chase', false].sort());
  });

  it('a pause requested during a replay is kept when the replay ends', async () => {
    const { ctx, step } = await makeSystems('c172');
    for (let i = 0; i < 120; i++) step(1);
    ctx.aircraftVisual.replay.start();
    ctx.bus.emit('sim:pause');
    ctx.paused = true;
    ctx.aircraftVisual.replay.stop();
    expect(ctx.paused).toBe(true);
  });

  it('snaps the camera on aircraft change and teleports (no swoop)', async () => {
    const { ctx, setAircraft, step } = await makeSystems('c172');
    step(60);
    const s = ctx.aircraft.state;
    setAircraft('fa18');
    ctx.aircraft.state.position.set(-8791, 220, -22042); // golden gate spawn, far away
    step(1);
    const d = ctx.camera.position.distanceTo(ctx.aircraft.state.position);
    expect(d).toBeLessThan(ctx.aircraftVisual.info.chase.distance * 2);
    expect(s).not.toBe(ctx.aircraft.state);
  });

  it('a crash in the cockpit view watches the wreck from outside until the reset', async () => {
    const { ctx, setAircraft, step } = await makeSystems('fa18');
    const modes = [];
    ctx.bus.on('camera:mode', (e) => modes.push(e.mode));
    ctx.bus.emit('camera:set', { mode: 'cockpit' });
    step(2);
    expect(ctx.cameraMode).toBe('cockpit');
    const s = ctx.aircraft.state;
    s.velocity.set(0, -20, -120);
    s.position.y = 30;
    step(2);
    s.crashed = true;
    s.crashReason = 'Crashed into terrain';
    s.velocity.set(0, 0, 0); // the flight model zeroes it before main.js emits the event
    ctx.bus.emit('aircraft:crash', { reason: s.crashReason, state: s });
    step(2);
    expect(ctx.aircraftVisual.hidden).toBe(true);
    expect(ctx.cameraMode).toBe('chase');
    expect(ctx.aircraftVisual.interior).toBe(false);
    setAircraft('fa18'); // Backspace / sim:reset respawns the aircraft
    step(2);
    expect(ctx.aircraftVisual.hidden).toBe(false);
    expect(ctx.cameraMode).toBe('cockpit');
    expect(modes).toEqual(['cockpit', 'chase', 'cockpit']);
  });

  it('cycles camera modes and announces them', async () => {
    const { ctx, step, camera } = await makeSystems('b737');
    const seen = [];
    ctx.bus.on('camera:mode', (e) => seen.push(e.mode));
    for (const m of ['cockpit', 'orbit', 'tower', 'flyby', 'chase']) {
      camera.setMode(m);
      step(2);
      expect(ctx.cameraMode).toBe(m);
      expect(Number.isFinite(ctx.camera.position.x + ctx.camera.position.y + ctx.camera.position.z)).toBe(true);
      expect(ctx.camera.position.y).toBeGreaterThan(0);
    }
    expect(seen).toEqual(['cockpit', 'orbit', 'tower', 'flyby', 'chase']);
  });

  it('runs every effect without growing its pools past their limits', async () => {
    const { ctx, step } = await makeSystems('b737');
    const fx = ctx.aircraftVisual.effects;
    const s = ctx.aircraft.state;
    // touchdown smoke, scraping sparks, high-AoA vapour, contrail, crash
    s.onGround = false;
    s.velocity.set(0, -3, -70);
    s.airspeed = 70;
    ctx.bus.emit('aircraft:touchdown', { verticalSpeed: -3, groundSpeed: 70 });
    step(30);
    s.scraping = true;
    s.onGround = true;
    step(30);
    s.scraping = false;
    s.onGround = false;
    s.aoa = 18;
    s.gForce = 5;
    s.position.y = 9500;
    s.altitudeMSL = 9500;
    s.airspeed = 220;
    s.velocity.set(0, 0, -220);
    for (let i = 0; i < 120; i++) {
      s.position.z -= 220 / 60;
      step(1);
    }
    const mid = fx.stats();
    expect(mid.smoke).toBeGreaterThan(50);
    s.crashed = true;
    s.crashReason = 'Collided with Salesforce Tower';
    ctx.bus.emit('aircraft:crash', { reason: s.crashReason, state: s });
    expect(ctx.aircraftVisual.hidden).toBe(true);
    step(600);
    const end = fx.stats();
    expect(end.smoke).toBeLessThanOrEqual(fx.smoke.max);
    expect(end.glow).toBeLessThanOrEqual(fx.glow.max);
    expect(end.debris).toBeGreaterThan(0);
  });
});

describe('cockpit interiors', () => {
  it.each(MODEL_IDS)('%s cockpit builds headless within the triangle budget', (id) => {
    const model = buildModel(id, { config: AIRCRAFT[id] });
    const c = model.buildCockpit({});
    expect(c.group).toBeInstanceOf(THREE.Group);
    expect(c.triangles).toBeGreaterThan(500);
    // body + cockpit stay well inside the 150k aircraft budget (shadow pass included)
    expect(model.body.geometry.index.count / 3 * 2 + c.triangles).toBeLessThan(120000);
    c.dispose();
    model.dispose();
  });
});

describe('ParticlePool', () => {
  it('recycles the oldest particles when full and frees expired ones', () => {
    const p = new ParticlePool({ max: 64 });
    for (let i = 0; i < 200; i++) p.emit(0, 0, 0, 0, 1, 0, 1 + (i % 5), 1, 2, 1, 1, 1, 1);
    expect(p.count).toBe(64);
    p.update(0.5);
    expect(p.geometry.instanceCount).toBe(64);
    p.update(6);
    expect(p.count).toBe(0);
    expect(p.mesh.visible).toBe(false);
    p.dispose();
  });
});

describe('exterior lights', () => {
  it('one shared, always-present landing SpotLight driven by the lights switch, gear and night', async () => {
    const { ctx, step } = await makeSystems('b737');
    const spots = [];
    ctx.scene.traverse((o) => o.isSpotLight && spots.push(o));
    expect(spots).toHaveLength(1);
    const spot = spots[0];
    const s = ctx.aircraft.state;
    ctx.env = { nightFactor: 1 };
    s.lightsOn = true;
    step(2);
    expect(spot.intensity).toBeGreaterThan(1000);
    s.lightsOn = false;
    step(2);
    expect(spot.intensity).toBe(0);
    s.lightsOn = true;
    s.gearPosition = 0; // landing lights off with the gear up
    step(2);
    expect(spot.intensity).toBe(0);
    // aircraft swaps keep the very same light object (no material recompiles)
    ctx.bus.emit('aircraft:changed', { ...ctx.aircraft, id: 'c172', config: AIRCRAFT.c172 });
    const after = [];
    ctx.scene.traverse((o) => o.isSpotLight && after.push(o));
    expect(after).toEqual([spot]);
  });
});

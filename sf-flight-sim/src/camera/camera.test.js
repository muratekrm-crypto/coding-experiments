import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { EventBus } from '../core/bus.js';
import { World } from '../core/world.js';
import { createCameraRig } from './index.js';
import { ReplayBuffer, ReplayPlayer } from '../aircraft/replay.js';
import { MODE_ORDER } from './modes.js';

// Hilly terrain with a lake: height = 120 + 90 sin(x/300) cos(z/260); water where x > 4000.
function makeWorld() {
  const w = new World();
  w.terrain = {
    getHeight: (x, z) => (x > 4000 ? -20 : 120 + 90 * Math.sin(x / 300) * Math.cos(z / 260)),
    isWater: (x) => x > 4000,
    bounds: { minX: -1e5, maxX: 1e5, minZ: -1e5, maxZ: 1e5 },
  };
  // a tall building near the flight path
  w.addObstacle({ name: 'tower', test: (x, y, z, r) => (Math.abs(x - 1500) < 30 + r && Math.abs(z) < 30 + r && y < 400 ? { name: 'tower' } : null) });
  return w;
}

function makeCtx() {
  const bus = new EventBus();
  const world = makeWorld();
  const state = {
    position: new THREE.Vector3(0, 400, 0),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(0, 0, -60),
    onGround: false,
    crashed: false,
    gForce: 1,
    roll: 0,
    angularVelocity: new THREE.Vector3(),
  };
  const holder = new THREE.Group();
  const buffer = new ReplayBuffer({ seconds: 30, rate: 60 });
  const player = new ReplayPlayer(buffer);
  const av = {
    holder,
    state,
    info: { radius: 6, chase: { distance: 17, height: 3.6 }, cockpitEye: new THREE.Vector3(-0.27, 0.5, 0.05), cockpitFov: 72, gearHeight: 1.3 },
    cockpit: false,
    setCockpitView(on) {
      this.cockpit = on;
    },
    replay: {
      buffer,
      player,
      get active() {
        return player.active;
      },
      start: () => player.start(),
      stop: () => player.stop(),
    },
  };
  const ctx = {
    camera: new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 150000),
    bus,
    world,
    aircraft: { id: 'c172', state },
    aircraftVisual: av,
    airports: null,
    paused: false,
    time: { dt: 1 / 60, elapsed: 0, frame: 0 },
  };
  bus.on('sim:pause', () => (ctx.paused = true));
  bus.on('sim:resume', () => (ctx.paused = false));
  return { ctx, state, holder, av, buffer };
}

/** Moves the aircraft along a low, terrain-hugging path. */
function stepAircraft(env, t, dt) {
  const { state, holder, world } = { ...env, world: env.ctx.world };
  const x = 40 * t;
  const z = -60 * t;
  const ground = world.groundAt(x, z).height;
  state.position.set(x, ground + 2 + 30 * Math.max(0, Math.sin(t * 0.3)), z);
  state.velocity.set(40, 0, -60);
  const heading = Math.atan2(40, 60);
  state.quaternion.setFromEuler(new THREE.Euler(0, -heading, Math.sin(t) * 0.8, 'YXZ'));
  holder.position.copy(state.position);
  holder.quaternion.copy(state.quaternion);
  void dt;
}

describe('camera rig', () => {
  it('never goes below the ground or water in any mode', () => {
    const env = makeCtx();
    const cam = createCameraRig(env.ctx);
    let minClear = Infinity;
    for (const mode of MODE_ORDER) {
      cam.setMode(mode);
      for (let i = 0; i < 600; i++) {
        const t = i / 30;
        stepAircraft(env, t, 1 / 30);
        // user input: orbit the chase/orbit cameras down under the aircraft
        if (i % 50 === 0) cam.drag(80, 400);
        if (i % 90 === 0) cam.wheel(600);
        cam.update(1 / 30);
        const p = env.ctx.camera.position;
        const g = Math.max(env.ctx.world.groundAt(p.x, p.z).height, 0);
        minClear = Math.min(minClear, p.y - g);
        expect(p.y, `${mode} frame ${i}`).toBeGreaterThanOrEqual(g + 0.1);
        expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)).toBe(true);
      }
    }
    expect(minClear).toBeGreaterThan(0.1);
  });

  it('pulls the chase camera in front of buildings', () => {
    const env = makeCtx();
    const cam = createCameraRig(env.ctx);
    cam.setMode('chase');
    // aircraft just "north" of the tower, heading north: chase camera would sit inside it
    env.state.position.set(1500, 300, -60);
    env.state.velocity.set(0, 0, -60);
    env.state.quaternion.identity();
    env.holder.position.copy(env.state.position);
    for (let i = 0; i < 10; i++) cam.update(1 / 30);
    const p = env.ctx.camera.position;
    expect(env.ctx.world.collide(p.x, p.y, p.z, 0.5)).toBeNull();
  });

  it('snaps (no swoop) when the aircraft teleports or resets', () => {
    const env = makeCtx();
    const cam = createCameraRig(env.ctx);
    cam.setMode('chase');
    for (let i = 0; i < 30; i++) {
      stepAircraft(env, i / 30, 1 / 30);
      cam.update(1 / 30);
    }
    // teleport 20 km away
    env.state.position.set(-20000, 600, 15000);
    env.holder.position.copy(env.state.position);
    cam.update(1 / 30);
    expect(env.ctx.camera.position.distanceTo(env.state.position)).toBeLessThan(40);
    // explicit reset event path
    cam.snap();
    env.state.position.set(3000, 800, 3000);
    env.holder.position.copy(env.state.position);
    cam.update(1 / 30);
    expect(env.ctx.camera.position.distanceTo(env.state.position)).toBeLessThan(40);
  });

  it('switches modes, sets ctx.cameraMode and emits camera:mode', () => {
    const env = makeCtx();
    const seen = [];
    env.ctx.bus.on('camera:mode', (e) => seen.push(e.mode));
    const cam = createCameraRig(env.ctx);
    cam.setMode('chase');
    cam.cycle(1);
    expect(env.ctx.cameraMode).toBe('cockpit');
    expect(env.av.cockpit).toBe(true);
    cam.cycle(-1);
    cam.cycle(-1);
    expect(env.ctx.cameraMode).toBe('flyby');
    expect(env.av.cockpit).toBe(false);
    expect(seen).toEqual(['chase', 'cockpit', 'chase', 'flyby']);
    // cockpit camera sits at the eye point
    cam.setMode('cockpit');
    stepAircraft(env, 1, 1 / 30);
    cam.update(1 / 30);
    const eye = env.av.info.cockpitEye.clone().applyQuaternion(env.state.quaternion).add(env.state.position);
    expect(env.ctx.camera.position.distanceTo(eye)).toBeLessThan(0.08);
    expect(env.ctx.camera.near).toBeCloseTo(0.05, 5);
  });

  it('replay pauses the sim, emits replay:state and restores the mode', () => {
    const env = makeCtx();
    const events = [];
    for (const type of ['sim:pause', 'sim:resume', 'replay:state', 'camera:mode']) env.ctx.bus.on(type, (e) => events.push([type, e?.active ?? e?.mode]));
    const cam = createCameraRig(env.ctx);
    cam.setMode('orbit');
    // nothing recorded yet → refuses
    expect(cam.startReplay()).toBe(false);
    for (let i = 0; i < 300; i++) {
      stepAircraft(env, i / 30, 1 / 30);
      env.buffer.record(env.state, 1 / 30);
    }
    events.length = 0;
    expect(cam.startReplay()).toBe(true);
    expect(env.ctx.paused).toBe(true);
    expect(env.ctx.cameraMode).toBe('replay');
    for (let i = 0; i < 200; i++) {
      const r = env.av.replay.player.step(1 / 30);
      env.holder.position.copy(r.state.position);
      env.av.state = r.state;
      cam.update(1 / 30);
      const p = env.ctx.camera.position;
      expect(p.y).toBeGreaterThanOrEqual(Math.max(env.ctx.world.groundAt(p.x, p.z).height, 0));
    }
    cam.stopReplay();
    expect(env.ctx.paused).toBe(false);
    expect(env.ctx.cameraMode).toBe('orbit');
    expect(events).toEqual([
      ['replay:state', true],
      ['sim:pause', undefined],
      ['camera:mode', 'replay'],
      ['replay:state', false],
      ['sim:resume', undefined],
      ['camera:mode', 'orbit'],
    ]);
  });

  it('does not resume a sim that was already paused before the replay', () => {
    const env = makeCtx();
    const cam = createCameraRig(env.ctx);
    for (let i = 0; i < 120; i++) {
      stepAircraft(env, i / 30, 1 / 30);
      env.buffer.record(env.state, 1 / 30);
    }
    env.ctx.paused = true;
    let resumed = 0;
    env.ctx.bus.on('sim:resume', () => resumed++);
    cam.startReplay();
    cam.stopReplay();
    expect(resumed).toBe(0);
    expect(env.ctx.paused).toBe(true);
  });
});

describe('replay director', () => {
  it('keeps replay cameras close and avoids distant vistas in thick fog', () => {
    const env = makeCtx();
    env.ctx.env = { visibilityAt: () => 300 };
    const cam = createCameraRig(env.ctx);
    for (let i = 0; i < 600; i++) {
      stepAircraft(env, i / 30, 1 / 30);
      env.buffer.record(env.state, 1 / 30);
    }
    expect(cam.startReplay()).toBe(true);
    const shots = cam.director.shots;
    expect(shots.length).toBeGreaterThan(2);
    const p = new THREE.Vector3();
    for (const s of shots) {
      expect(s.type).not.toBe('tower');
      if (!s.pos) continue;
      env.buffer.positionAt(s.focus ?? (s.start + s.end) / 2, p);
      expect(s.pos.distanceTo(p)).toBeLessThan(300 * 0.3 + 1);
    }
    cam.stopReplay();
  });

  it('plans a dedicated shot that holds on a crash', () => {
    const env = makeCtx();
    const cam = createCameraRig(env.ctx);
    for (let i = 0; i < 300; i++) {
      stepAircraft(env, i / 30, 1 / 30);
      if (i === 250) {
        env.state.crashed = true;
        env.state.crashReason = 'Crashed into terrain';
      }
      env.buffer.record(env.state, 1 / 30);
    }
    expect(cam.startReplay()).toBe(true);
    const crash = cam.director.shots.find((s) => s.type === 'crash');
    expect(crash).toBeTruthy();
    const tCrash = env.buffer.findFlagRise('crashed');
    expect(crash.start).toBeLessThan(tCrash);
    expect(crash.end).toBeGreaterThan(env.buffer.endTime);
    cam.stopReplay();
  });
});

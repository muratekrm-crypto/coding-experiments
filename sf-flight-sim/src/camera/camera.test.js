import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  smoothDamp,
  smoothDampAngle,
  wrapAngle,
  clampAboveGround,
  groundHeightAround,
  pickSpot,
  isTeleport,
  flybyPoint,
  fovToFrame,
  sphericalOffset,
  yawBehind,
} from './math.js';
import { CameraRig, CAMERA_MODES, TOWER_SPOTS } from './rig.js';

// Hilly fake world: a ridge rising to 300 m around x = 2000, water (height 0) for x < -500.
function fakeWorld() {
  return {
    obstacles: [],
    groundAt(x, z, out = {}) {
      let h = 0;
      let type = 'water';
      if (x >= -500) {
        h = Math.max(0, 300 * Math.exp(-(((x - 2000) / 600) ** 2)) + 5 * Math.sin(z / 50));
        type = 'ground';
      }
      out.height = h;
      out.type = type;
      out.friction = 0.8;
      return out;
    },
    collide() {
      return null;
    },
  };
}

function fakeTarget() {
  return {
    position: new THREE.Vector3(0, 50, 0),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(0, 0, -50),
    state: { gForce: 1, onGround: false, groundSpeed: 50, crashed: false, sideslip: 0 },
    info: { cockpitEye: new THREE.Vector3(-0.3, 0.5, -0.2), cockpitFov: 72, chase: { distance: 16, height: 3.5 }, radius: 6 },
    hidden: false,
  };
}

function makeRig(world = fakeWorld(), T = fakeTarget()) {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 120000);
  const rig = new CameraRig({ camera, world, getTarget: () => T });
  return { rig, camera, T, world };
}

describe('camera math', () => {
  it('smoothDamp converges without overshoot', () => {
    const vel = { v: 0 };
    let x = 0;
    let max = 0;
    for (let i = 0; i < 600; i++) {
      x = smoothDamp(x, 10, vel, 0.3, 1 / 60);
      max = Math.max(max, x);
    }
    expect(x).toBeCloseTo(10, 3);
    expect(max).toBeLessThanOrEqual(10 + 1e-9);
  });

  it('smoothDamp is a no-op for dt = 0', () => {
    expect(smoothDamp(3, 10, { v: 0 }, 0.3, 0)).toBe(3);
  });

  it('smoothDampAngle takes the short way round', () => {
    const vel = { v: 0 };
    let a = Math.PI - 0.1;
    a = smoothDampAngle(a, -Math.PI + 0.1, vel, 0.2, 1 / 60);
    expect(vel.v).toBeGreaterThan(0); // moving "up" through ±π, not all the way back
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI, 6);
    expect(wrapAngle(-3 * Math.PI + 0.5)).toBeCloseTo(-Math.PI + 0.5, 6);
  });

  it('clampAboveGround lifts positions under terrain and water', () => {
    const w = fakeWorld();
    const p = new THREE.Vector3(2000, 10, 0);
    expect(clampAboveGround(p, w, 1.5)).toBe(true);
    expect(p.y).toBeGreaterThanOrEqual(w.groundAt(2000, 0).height + 1.5 - 1e-9);
    const q = new THREE.Vector3(-3000, -20, 0); // below sea level over water
    clampAboveGround(q, w, 1);
    expect(q.y).toBeGreaterThanOrEqual(1);
    const r = new THREE.Vector3(-3000, 50, 0);
    expect(clampAboveGround(r, w, 1)).toBe(false);
    expect(r.y).toBe(50);
  });

  it('groundHeightAround survives a missing/broken world', () => {
    expect(groundHeightAround(null, 0, 0)).toBe(0);
    expect(groundHeightAround({ groundAt: () => ({ height: NaN }) }, 0, 0)).toBe(0);
  });

  it('yawBehind + sphericalOffset put the camera behind the direction of travel', () => {
    // flying north (-Z): camera must be south (+Z)
    const o = sphericalOffset(yawBehind(0, -1), 0, 10);
    expect(o.z).toBeCloseTo(10, 6);
    expect(Math.abs(o.x)).toBeLessThan(1e-9);
    // flying east (+X): camera west (-X)
    const e = sphericalOffset(yawBehind(1, 0), 0, 10);
    expect(e.x).toBeCloseTo(-10, 6);
  });

  it('pickSpot uses hysteresis', () => {
    const spots = [{ x: 0, z: 0 }, { x: 1000, z: 0 }];
    expect(pickSpot(spots, 100, 0)).toBe(0);
    // slightly closer to spot 1 but within hysteresis -> keep spot 0
    expect(pickSpot(spots, 520, 0, 0)).toBe(0);
    // much closer to spot 1 -> switch
    expect(pickSpot(spots, 800, 0, 0)).toBe(1);
  });

  it('tower spots include SFO tower at ~70 m', () => {
    const sfo = TOWER_SPOTS.find((s) => s.name === 'SFO Tower');
    expect(sfo.alt).toBeGreaterThan(60);
    expect(Math.hypot(sfo.x, sfo.z)).toBeLessThan(1500); // near the SFO origin
  });

  it('isTeleport detects resets but not normal fast flight', () => {
    const a = new THREE.Vector3(0, 100, 0);
    expect(isTeleport(null, a, 0, 1 / 60)).toBe(true);
    expect(isTeleport(a, new THREE.Vector3(4, 100, 0), 250, 1 / 60)).toBe(false);
    expect(isTeleport(a, new THREE.Vector3(9000, 100, 0), 250, 1 / 60)).toBe(true);
  });

  it('flybyPoint is ahead of the aircraft and to the side', () => {
    const p = flybyPoint({ x: 0, y: 100, z: 0 }, { x: 0, y: 0, z: -80 }, 6, 1);
    expect(p.z).toBeLessThan(-100);
    expect(Math.abs(p.x)).toBeGreaterThan(10);
  });

  it('fovToFrame zooms in for far targets', () => {
    expect(fovToFrame(10, 5000)).toBeLessThan(fovToFrame(10, 200));
    expect(fovToFrame(10, 1e7)).toBeGreaterThanOrEqual(3);
  });
});

describe('CameraRig', () => {
  it('never puts the camera below ground or water in any mode', () => {
    const { rig, camera, T, world } = makeRig();
    for (const mode of CAMERA_MODES) {
      rig.setMode(mode);
      rig.snap();
      // fly low along a path crossing water and a 300 m ridge, descending into terrain-hugging flight
      for (let i = 0; i < 900; i++) {
        const x = -2000 + i * 7;
        const g = world.groundAt(x, 0).height;
        T.position.set(x, g + 4 + 20 * Math.sin(i / 40) ** 2, 0);
        T.velocity.set(7 * 60, 0, 0);
        T.quaternion.setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0.4 * Math.sin(i / 25), 'YXZ'));
        if (i % 97 === 0) rig.look(300, 400); // user drags the view downwards
        if (i % 131 === 0) rig.zoomBy(2000);
        rig.update(1 / 60);
        const gh = groundHeightAround(world, camera.position.x, camera.position.z, 0);
        expect(camera.position.y, `${mode} frame ${i}`).toBeGreaterThanOrEqual(gh + (mode === 'cockpit' ? 0.2 : 0.99) - 1e-6);
        expect(Number.isFinite(camera.position.x + camera.position.y + camera.position.z)).toBe(true);
      }
    }
  });

  it('snaps instead of flying across the map after a reset/teleport', () => {
    const { rig, camera, T } = makeRig();
    rig.setMode('chase');
    for (let i = 0; i < 120; i++) {
      T.position.z -= 1;
      rig.update(1 / 60);
    }
    // teleport 20 km away (aircraft reset / respawn) — explicit snap
    T.position.set(20000, 400, -15000);
    rig.snap();
    rig.update(1 / 60);
    expect(camera.position.distanceTo(T.position)).toBeLessThan(T.info.chase.distance * 1.5);
    // and without an explicit snap() the teleport detector catches it too
    T.position.set(-20000, 400, 15000);
    rig.update(1 / 60);
    expect(camera.position.distanceTo(T.position)).toBeLessThan(T.info.chase.distance * 1.5);
  });

  it('chase camera sits behind and above the aircraft in level flight', () => {
    const { rig, camera, T } = makeRig();
    T.position.set(0, 500, 0);
    T.velocity.set(0, 0, -60); // north
    T.quaternion.identity();
    rig.setMode('chase');
    rig.snap();
    for (let i = 0; i < 60; i++) rig.update(1 / 60);
    expect(camera.position.z).toBeGreaterThan(T.position.z + 10);
    expect(camera.position.y).toBeGreaterThan(T.position.y);
  });

  it('cockpit camera sits at the eye point with a small near plane', () => {
    const { rig, camera, T } = makeRig();
    T.position.set(100, 300, -50);
    T.quaternion.setFromEuler(new THREE.Euler(0.1, 1.0, 0.2, 'YXZ'));
    rig.setMode('cockpit');
    rig.snap();
    rig.update(1 / 60);
    const eye = T.info.cockpitEye.clone().applyQuaternion(T.quaternion).add(T.position);
    expect(camera.position.distanceTo(eye)).toBeLessThan(0.1);
    expect(camera.near).toBeLessThanOrEqual(0.1);
    expect(camera.near).toBeGreaterThanOrEqual(0.05);
  });

  it('rejects unknown modes and reports changes', () => {
    const { rig } = makeRig();
    expect(rig.setMode('nope')).toBe(false);
    expect(rig.setMode('orbit')).toBe(true);
    expect(rig.setMode('orbit')).toBe(false);
    expect(rig.mode).toBe('orbit');
  });

  it('flyby camera holds still, then re-positions after the aircraft passes', () => {
    const { rig, camera, T } = makeRig();
    rig.setMode('flyby');
    T.position.set(0, 300, 0);
    T.velocity.set(0, 0, -80);
    rig.update(1 / 60);
    const first = camera.position.clone();
    rig.update(1 / 60);
    expect(camera.position.distanceTo(first)).toBeLessThan(1e-6);
    let moved = false;
    for (let i = 0; i < 60 * 20; i++) {
      T.position.z -= 80 / 60;
      rig.update(1 / 60);
      if (camera.position.distanceTo(first) > 1) {
        moved = true;
        break;
      }
    }
    expect(moved).toBe(true);
  });

  it('crashed + hidden aircraft switches the view to a wreck orbit even from cockpit', () => {
    const { rig, camera, T } = makeRig();
    rig.setMode('cockpit');
    T.state.crashed = true;
    T.hidden = true;
    rig.update(1 / 60);
    expect(camera.position.distanceTo(T.position)).toBeGreaterThan(T.info.radius * 2);
  });
});

// AI air traffic at SFO: arrivals on the parallel 28L/28R approaches over the bay (3 deg
// glideslope, landing lights, touchdown & rollout) and departures off 01L/01R (takeoff roll,
// rotation, climb-out with a gentle turn). Scripted kinematics (not the full flight model) —
// good enough to look right from the ground and from the air. Kept >=300 m from the player and
// suspended on any runway the player currently occupies.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { findRunwayEnd } from '../../core/spawns.js';
import { dirOfHeading } from '../../core/geo.js';
import { createLightPool } from './billboards.js';
import {
  makeRng, clamp, lerp, rightOf, setHeadingPitchRoll, coloredBox, coloredCylinder, flatTriangle, flatQuad, paintGeometry,
} from './util.js';

const DEG = Math.PI / 180, TAN3 = Math.tan(3 * DEG);
const DIST_OUT = 12000, TOUCHDOWN_EXTRA = 320, ROLLOUT_LEN = 1500, ROLLOUT_DECEL = 2.2, APPROACH_SPEED = 74;
const ACCEL = 1.9, ROTATE_SPEED = 72, CLIMB_SPEED_MAX = 96, PITCH_RATE = 9, PITCH_TARGET = 13, TURN_RATE = 3.2;
const DESPAWN_ALT = 780, DESPAWN_DIST = 6800;

function srgb(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
const GLASS = srgb(0x0c1420), DARK = srgb(0x2b2d30);

function noseCone(r, len, seg, color, cz) {
  const g = new THREE.ConeGeometry(r, len, seg);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, cz);
  return paintGeometry(g, color);
}

function wingPair(R, d, color) {
  const rootLE = -1.0, rootTE = rootLE + d.rootChord, tipLE = rootLE + d.sweep, tipTE = tipLE + d.tipChord, y = -R * 0.15;
  return [
    flatQuad([R, y, rootLE], [R, y, rootTE], [d.halfspan, y, tipTE], [d.halfspan, y, tipLE], color),
    flatQuad([-R, y, rootLE], [-d.halfspan, y, tipLE], [-d.halfspan, y, tipTE], [-R, y, rootTE], color),
  ];
}
function stabPair(half, d, color) {
  const z0 = half + d.tail * 0.35, z1 = z0 + d.stabRoot, tipZ0 = z0 + d.stabSweep, tipZ1 = tipZ0 + d.stabTip;
  return [
    flatQuad([0.3, 0, z0], [0.3, 0, z1], [d.stabSpan, 0, tipZ1], [d.stabSpan, 0, tipZ0], color),
    flatQuad([-0.3, 0, z0], [-d.stabSpan, 0, tipZ0], [-d.stabSpan, 0, tipZ1], [-0.3, 0, z1], color),
  ];
}

function buildAirlinerGeo(d, c) {
  const R = d.r, half = d.mid / 2;
  const parts = [
    coloredCylinder(R, R, d.mid, 12, c.body, 0, 0, 0, 'z'),
    noseCone(R, d.nose, 12, c.body, -half - d.nose / 2),
    coloredCylinder(R * 0.97, R * 0.15, d.tail, 12, c.body, 0, 0, half + d.tail / 2, 'z'),
    ...wingPair(R, d, c.body),
    ...stabPair(half, d, c.body),
    flatTriangle([0, R * 0.6, half - 1], [0, R * 0.6, half + d.tail * 0.68], [0, R + d.finH, half + d.tail * 0.68 + 1.8], c.tail),
    coloredCylinder(d.engR, d.engR, d.engLen, 10, DARK, R * 0.55 + d.engX, d.engY, d.engZ, 'z'),
    coloredCylinder(d.engR, d.engR, d.engLen, 10, DARK, -(R * 0.55 + d.engX), d.engY, d.engZ, 'z'),
    coloredBox(R * 0.85, R * 0.32, 1.5, GLASS, 0, R * 0.4, -half - d.nose * 0.32),
  ];
  return mergeGeometries(parts, false);
}

const NARROW = {
  r: 1.95, mid: 23, nose: 6, tail: 8.5, rootChord: 5.5, tipChord: 1.8, sweep: 6.5, halfspan: 17,
  stabRoot: 2.6, stabTip: 1.1, stabSweep: 2.2, stabSpan: 6.4, finH: 5.4, engR: 0.85, engLen: 4.0, engX: 2.6, engY: -2.0, engZ: 1.0,
};
const WIDE = {
  r: 2.95, mid: 38, nose: 8, tail: 12, rootChord: 9.5, tipChord: 2.6, sweep: 11, halfspan: 29,
  stabRoot: 4.2, stabTip: 1.6, stabSweep: 3.4, stabSpan: 11, finH: 8.6, engR: 1.55, engLen: 6.5, engX: 5.4, engY: -3.2, engZ: 1.4,
};
const POOL_DEFS = [
  { dim: NARROW, livery: { body: srgb(0xf4f3ef), tail: srgb(0x1c4f91) }, count: 4 },
  { dim: NARROW, livery: { body: srgb(0xf4f3ef), tail: srgb(0xa4271f) }, count: 4 },
  { dim: WIDE, livery: { body: srgb(0xeceae3), tail: srgb(0x1c6e5c) }, count: 2 },
  { dim: WIDE, livery: { body: srgb(0xeceae3), tail: srgb(0x6b2530) }, count: 2 },
];

const IDENTS = { arrival: ['28L', '28R'], departure: ['01L', '01R'] };

export function createAirTraffic(engine) {
  const rng = makeRng(0x517F0);
  const RUNWAYS = {};
  for (const id of ['28L', '28R', '01L', '01R']) {
    const e = findRunwayEnd(engine, id);
    if (!e) continue;
    const fwd = dirOfHeading(e.heading);
    RUNWAYS[id] = { x: e.x, z: e.z, heading: e.heading, fx: fwd.x, fz: fwd.z, length: e.length || 3200, width: e.width || 55, fieldElev: e.y };
  }
  if (!Object.keys(RUNWAYS).length) { console.warn('[traffic] no runway data, skipping AI air traffic'); return null; }

  const group = new THREE.Group(); group.name = 'aiAirTraffic';
  engine.scene.add(group);
  const slotDefs = [];
  const meshes = [];
  for (const p of POOL_DEFS) {
    const geo = buildAirlinerGeo(p.dim, p.livery); geo.computeBoundingSphere();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.25, side: THREE.DoubleSide });
    mat.customProgramCacheKey = () => 'trafficAirliner';
    const mesh = new THREE.InstancedMesh(geo, mat, p.count);
    mesh.frustumCulled = false; mesh.castShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh); meshes.push(mesh);
    for (let i = 0; i < p.count; i++) slotDefs.push({ mesh, localIdx: i, dim: p.dim });
  }
  const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const s of slotDefs) s.mesh.setMatrixAt(s.localIdx, HIDDEN);
  let freeSlots = slotDefs.map((_, i) => i);

  const lights = createLightPool(engine, slotDefs.length * 6, { nightFade: 0 });
  group.add(lights.mesh);
  function hideLights(lightSlot) { const li = lightSlot * 6; for (let k = 0; k < 6; k++) lights.hide(li + k); }

  const active = [];
  let arrivalTimer = 15, departureTimer = 35;
  let maxActive = 6;
  function applyDensity(traffic) { maxActive = Math.round(lerp(3, 8, clamp(traffic ?? 1, 0, 1))); }
  applyDensity(engine.settings.get('traffic'));

  function runwayOccupied(id, playerPos, onGround) {
    const rw = RUNWAYS[id];
    if (!rw || !onGround || !playerPos) return false;
    const dx = playerPos.x - rw.x, dz = playerPos.z - rw.z;
    const along = dx * rw.fx + dz * rw.fz, perp = dx * rw.fz - dz * rw.fx;
    return along > -70 && along < rw.length + 70 && Math.abs(perp) < rw.width / 2 + 20;
  }

  function acquireSlot() { return freeSlots.length ? freeSlots.pop() : null; }
  function releaseSlot(a) { slotDefs[a.slotIdx].mesh.setMatrixAt(slotDefs[a.slotIdx].localIdx, HIDDEN); hideLights(a.lightSlot); freeSlots.push(a.slotIdx); }

  function trySpawnArrival(occ) {
    const idents = IDENTS.arrival.filter((id) => RUNWAYS[id] && !occ[id]);
    if (!idents.length) return;
    const id = idents[(rng() * idents.length) | 0];
    const slotIdx = acquireSlot(); if (slotIdx === null) return;
    const rw = RUNWAYS[id];
    const originX = rw.x - rw.fx * DIST_OUT, originZ = rw.z - rw.fz * DIST_OUT;
    const touchdownS = DIST_OUT + TOUCHDOWN_EXTRA;
    active.push({
      slotIdx, lightSlot: slotIdx, mode: 'arrival', ident: id, fwd: { x: rw.fx, z: rw.fz },
      originX, originZ, s: 0, touchdownS, fieldElev: rw.fieldElev,
      x: originX, y: rw.fieldElev + touchdownS * TAN3, z: originZ, heading: rw.heading, pitch: 2, roll: 0,
      speed: APPROACH_SPEED, phase0: rng() * 10, landingLight: true, done: false,
    });
  }
  function trySpawnDeparture(occ) {
    const idents = IDENTS.departure.filter((id) => RUNWAYS[id] && !occ[id]);
    if (!idents.length) return;
    const id = idents[(rng() * idents.length) | 0];
    const slotIdx = acquireSlot(); if (slotIdx === null) return;
    const rw = RUNWAYS[id];
    active.push({
      slotIdx, lightSlot: slotIdx, mode: 'departure', ident: id, fwd: { x: rw.fx, z: rw.fz },
      spawnX: rw.x, spawnZ: rw.z, fieldElev: rw.fieldElev,
      x: rw.x, y: rw.fieldElev, z: rw.z, heading: rw.heading, pitch: 0, roll: 0, speed: 2,
      phase: 'roll', timer: 0, phase0: rng() * 10, landingLight: true, done: false,
    });
  }

  function updateArrival(a, dt) {
    a.s += a.speed * dt;
    const remaining = a.touchdownS - a.s;
    if (remaining > 0) {
      a.y = a.fieldElev + remaining * TAN3;
      a.speed = APPROACH_SPEED;
      a.pitch = remaining < 150 ? lerp(6, 2, remaining / 150) : 2;
      a.landingLight = true;
    } else {
      a.y = a.fieldElev;
      a.pitch = lerp(a.pitch, 0, 0.15);
      a.speed = Math.max(5, a.speed - ROLLOUT_DECEL * dt);
      a.landingLight = a.speed > 16;
      if (-remaining > ROLLOUT_LEN || a.speed <= 5.2) a.done = true;
    }
    a.x = a.originX + a.fwd.x * a.s;
    a.z = a.originZ + a.fwd.z * a.s;
  }

  function updateDeparture(a, dt) {
    if (a.phase === 'roll') {
      a.speed += ACCEL * dt;
      a.x += a.fwd.x * a.speed * dt; a.z += a.fwd.z * a.speed * dt;
      a.y = a.fieldElev; a.pitch = 0;
      if (a.speed >= ROTATE_SPEED) a.phase = 'climb';
    } else {
      a.timer += dt;
      a.pitch = Math.min(PITCH_TARGET, a.pitch + PITCH_RATE * dt);
      a.speed = Math.min(CLIMB_SPEED_MAX, a.speed + 0.55 * dt);
      const vs = a.speed * Math.sin(a.pitch * DEG), hs = a.speed * Math.cos(a.pitch * DEG);
      if (a.timer > 8 && a.y > 120) { a.heading += TURN_RATE * dt; a.roll = lerp(a.roll, 16, 0.05); }
      else a.roll = lerp(a.roll, 0, 0.08);
      const d = dirOfHeading(a.heading);
      a.x += d.x * hs * dt; a.z += d.z * hs * dt; a.y += vs * dt;
      a.landingLight = a.y < 460;
      if (a.y > DESPAWN_ALT || Math.hypot(a.x - a.spawnX, a.z - a.spawnZ) > DESPAWN_DIST) a.done = true;
    }
  }

  const _pos = new THREE.Vector3(), _q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4();
  const _r = { x: 0, z: 0 };

  function writeAircraft(a, playerPos, camPos, t) {
    const slot = slotDefs[a.slotIdx];
    if (playerPos) {
      const d2 = (a.x - playerPos.x) ** 2 + (a.y - playerPos.y) ** 2 + (a.z - playerPos.z) ** 2;
      if (d2 < 300 * 300) { slot.mesh.setMatrixAt(slot.localIdx, HIDDEN); hideLights(a.lightSlot); slot.mesh.instanceMatrix.needsUpdate = true; return; }
    }
    setHeadingPitchRoll(_q, a.heading, a.pitch, a.roll || 0);
    _m.compose(_pos.set(a.x, a.y, a.z), _q, ONE);
    slot.mesh.setMatrixAt(slot.localIdx, _m);
    slot.mesh.instanceMatrix.needsUpdate = true;

    const fwd = dirOfHeading(a.heading);
    rightOf(fwd.x, fwd.z, _r);
    const d = slot.dim;
    const navL = { x: a.x - _r.x * d.halfspan, y: a.y, z: a.z - _r.z * d.halfspan };
    const navR = { x: a.x + _r.x * d.halfspan, y: a.y, z: a.z + _r.z * d.halfspan };
    const topY = a.y + d.r + d.finH * 0.5;
    const li = a.lightSlot * 6;
    const dist = (p) => Math.hypot(p.x - camPos.x, (p.y ?? a.y) - camPos.y, p.z - camPos.z);
    const beaconOn = Math.sin(t * 2 * Math.PI * 0.7 + a.phase0) > 0.25;
    const strobeOn = Math.sin(t * 2 * Math.PI * 1.15 + a.phase0 * 1.4) > 0.9;
    lights.set(li, navL.x, navL.y, navL.z, 5.5, 0.35, 0.28, Math.max(0.4, dist(navL) * 0.0035));
    lights.set(li + 1, navR.x, navR.y, navR.z, 0.3, 5.5, 0.4, Math.max(0.4, dist(navR) * 0.0035));
    if (beaconOn) lights.set(li + 2, a.x, topY, a.z, 6, 0.4, 0.3, Math.max(0.45, dist({ x: a.x, y: topY, z: a.z }) * 0.004));
    else lights.hide(li + 2);
    if (strobeOn) {
      lights.set(li + 3, navL.x, navL.y, navL.z, 7, 7, 7.5, Math.max(0.4, dist(navL) * 0.0038));
      lights.set(li + 4, navR.x, navR.y, navR.z, 7, 7, 7.5, Math.max(0.4, dist(navR) * 0.0038));
    } else { lights.hide(li + 3); lights.hide(li + 4); }
    if (a.landingLight) {
      const nose = { x: a.x + fwd.x * (d.mid / 2 + d.nose), y: a.y - d.r * 0.3, z: a.z + fwd.z * (d.mid / 2 + d.nose) };
      lights.set(li + 5, nose.x, nose.y, nose.z, 15, 14, 11, Math.max(0.7, dist(nose) * 0.007));
    } else lights.hide(li + 5);
  }

  let simT = 0;
  function update(dt, camPos) {
    simT += dt;
    const t = simT;
    const playerPos = engine.aircraft?.player?.pose?.position || null;
    const onGround = !!engine.aircraft?.player?.state?.onGround;
    const occ = {};
    for (const id in RUNWAYS) occ[id] = runwayOccupied(id, playerPos, onGround);

    arrivalTimer -= dt; departureTimer -= dt;
    if (arrivalTimer <= 0 && active.length < maxActive) { trySpawnArrival(occ); arrivalTimer = 42 + rng() * 38; }
    if (departureTimer <= 0 && active.length < maxActive) { trySpawnDeparture(occ); departureTimer = 48 + rng() * 42; }

    for (let i = active.length - 1; i >= 0; i--) {
      const a = active[i];
      if (occ[a.ident]) continue; // suspended while the player occupies this runway
      if (a.mode === 'arrival') updateArrival(a, dt); else updateDeparture(a, dt);
      if (a.done) { releaseSlot(a); active.splice(i, 1); continue; }
      writeAircraft(a, playerPos, camPos, t);
    }
    lights.commit();
  }

  function onSettings(e) { if (e.key === 'traffic' || e.key === 'quality') applyDensity(engine.settings.get('traffic')); }
  function onSpawn() { for (const a of active) releaseSlot(a); active.length = 0; arrivalTimer = 10; departureTimer = 25; }
  function dispose() {
    engine.scene.remove(group);
    for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); }
    lights.dispose();
  }
  return { update, onSettings, onSpawn, dispose, debugActive: active };
}

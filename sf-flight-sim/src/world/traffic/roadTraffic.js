// Road vehicle traffic: cars, vans, buses and semi trucks driving on major roads and the
// Golden Gate / Bay Bridge decks (which arrive already elevated in `engine.data.roads.pts`).
// Right-hand traffic with lane offsets, endpoint-chained routing (dead ends bounce), simulated
// only near the camera. Instanced rendering; additive headlight/taillight sprites at night.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROAD, RFLAG } from '../../data/enums.js';
import { headingOf, placeLocal } from '../../core/geo.js';
import { createLightPool } from './billboards.js';
import {
  makeRng, clamp, rightOf, setHeadingPitchRoll, coloredBox, coloredCylinder, forEachInGrid,
} from './util.js';

const RAD2DEG = 180 / Math.PI;
const RANGE_OUT = 3200, RANGE_OUT2 = RANGE_OUT * RANGE_OUT;
const POOL_REFRESH = 1.7; // seconds
const MIN_GAP = 10; // m, minimum spawn spacing on the same road+lane

const CLASS_SPEED = { 0: [24, 31], 1: [19, 26], 2: [14, 20], 3: [11, 16], 4: [8, 13] };
const CLASS_WEIGHT = { 0: 4, 1: 3, 2: 2, 3: 1, 4: 1 };
const ALLOWED = {
  car: new Set([0, 1, 2, 3, 4]), van: new Set([0, 1, 2, 3, 4]),
  bus: new Set([1, 2, 3, 4]), semi: new Set([0, 1, 2]),
};
const SPEED_MUL = { car: 1, van: 0.94, bus: 0.78, semi: 0.86 };

function srgb(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
const GLASS = srgb(0x11151c), TIRE = srgb(0x0a0a0b), CHROME = srgb(0x9aa0a6);
const CAR_COLORS = [
  [srgb(0xf2f1ec), 16], [srgb(0x1b1c1f), 13], [srgb(0xb9bcc0), 12], [srgb(0x6d7075), 10],
  [srgb(0x2e3238), 8], [srgb(0x1b2c4a), 6], [srgb(0x7a1620), 6], [srgb(0x24402c), 4],
  [srgb(0x264a7a), 5], [srgb(0xcabf9d), 4], [srgb(0x8a2f12), 3], [srgb(0xe8b400), 2],
];
const VAN_COLORS = [[srgb(0xf0efe9), 30], [srgb(0xd9d9d6), 14], [srgb(0xc9971f), 8], [srgb(0x5b4430), 8], [srgb(0x1f3d6b), 8], [srgb(0x8a1620), 6]];
const SEMI_COLORS = [[srgb(0xf2f1ec), 20], [srgb(0xb9bcc0), 12], [srgb(0x8a1620), 10], [srgb(0x1f3d6b), 10], [srgb(0x1b1c1f), 8], [srgb(0x2e6b3a), 6]];

function pickWeighted(rng, list) {
  let total = 0; for (const [, w] of list) total += w;
  let r = rng() * total;
  for (const [c, w] of list) { r -= w; if (r <= 0) return c; }
  return list[0][0];
}

// ------------------------------------------------------------------------ geometry (local: y=0 at ground contact, +X right, -Z forward)
function wheelSet(r, w, trackHalf, wbHalf, color) {
  return [
    coloredCylinder(r, r, w, 8, color, trackHalf, r, -wbHalf, 'x'),
    coloredCylinder(r, r, w, 8, color, -trackHalf, r, -wbHalf, 'x'),
    coloredCylinder(r, r, w, 8, color, trackHalf, r, wbHalf, 'x'),
    coloredCylinder(r, r, w, 8, color, -trackHalf, r, wbHalf, 'x'),
  ];
}

function buildCarGeo() {
  const r = 0.32;
  const body = coloredBox(1.78, 0.86, 4.3, srgb(0xffffff), 0, r + 0.43, 0);
  const cabin = coloredBox(1.5, 0.62, 2.0, GLASS, 0, r + 0.86 + 0.31, 0.25);
  const bumperF = coloredBox(1.7, 0.22, 0.22, CHROME, 0, r + 0.18, -2.14);
  return mergeGeometries([body, cabin, bumperF, ...wheelSet(r, 0.24, 0.83, 1.42, TIRE)], false);
}

function buildVanGeo() {
  const r = 0.36;
  const cargo = coloredBox(2.0, 2.0, 3.7, srgb(0xffffff), 0, r + 1.0, 0.55);
  const cab = coloredBox(1.9, 1.55, 1.3, srgb(0xffffff), 0, r + 0.78, -2.35);
  const wind = coloredBox(1.75, 0.55, 0.08, GLASS, 0, r + 1.28, -2.99);
  return mergeGeometries([cargo, cab, wind, ...wheelSet(r, 0.26, 0.98, 1.55, TIRE)], false);
}

function buildBusGeo() {
  // Fixed transit livery (baked vertex colours; instances stay white so this exact paint shows).
  const r = 0.43;
  const cream = srgb(0xd9d0ba), band = srgb(0xa4271f), roof = srgb(0xc7c2b4);
  const body = coloredBox(2.35, 1.55, 11.0, cream, 0, r + 0.775, 0);
  const roofBox = coloredBox(2.25, 0.5, 10.6, roof, 0, r + 1.55 + 0.25, 0);
  const bandBox = coloredBox(2.37, 0.4, 10.6, band, 0, r + 1.35, 0);
  const glass = coloredBox(2.32, 0.85, 10.4, GLASS, 0, r + 1.75, 0);
  const wheels = [
    ...wheelSet(r, 0.3, 1.12, 4.6, TIRE),
    coloredCylinder(r, r, 0.3, 8, TIRE, 1.12, r, 3.6, 'x'),
    coloredCylinder(r, r, 0.3, 8, TIRE, -1.12, r, 3.6, 'x'),
  ];
  return mergeGeometries([body, roofBox, bandBox, glass, ...wheels], false);
}

function buildSemiGeo() {
  const r = 0.52;
  const cab = coloredBox(2.3, 2.1, 2.2, srgb(0xffffff), 0, r + 1.05, -5.0);
  const hood = coloredBox(2.1, 0.9, 1.1, srgb(0xffffff), 0, r + 0.7, -6.35);
  const wind = coloredBox(2.05, 0.6, 0.08, GLASS, 0, r + 1.85, -6.05);
  const gap = 0.35;
  const trailer = coloredBox(2.5, 2.6, 12.2, srgb(0xf0efe9), 0, r + 1.3, 1.1 + gap);
  const wheels = [
    coloredCylinder(r, r, 0.32, 8, TIRE, 1.18, r, -5.9, 'x'), coloredCylinder(r, r, 0.32, 8, TIRE, -1.18, r, -5.9, 'x'),
    coloredCylinder(r, r, 0.32, 8, TIRE, 1.2, r, -3.9, 'x'), coloredCylinder(r, r, 0.32, 8, TIRE, -1.2, r, -3.9, 'x'),
    coloredCylinder(r, r, 0.32, 8, TIRE, 1.2, r, 6.1, 'x'), coloredCylinder(r, r, 0.32, 8, TIRE, -1.2, r, 6.1, 'x'),
    coloredCylinder(r, r, 0.32, 8, TIRE, 1.2, r, 7.1, 'x'), coloredCylinder(r, r, 0.32, 8, TIRE, -1.2, r, 7.1, 'x'),
  ];
  return mergeGeometries([cab, hood, wind, trailer, ...wheels], false);
}

const TYPE_DEFS = [
  { name: 'car', max: 380, build: buildCarGeo, len: 4.5, width: 1.85, headH: 0.62, tailH: 0.66, palette: CAR_COLORS },
  { name: 'van', max: 64, build: buildVanGeo, len: 5.4, width: 2.05, headH: 0.85, tailH: 1.0, palette: VAN_COLORS },
  { name: 'bus', max: 20, build: buildBusGeo, len: 11.6, width: 2.4, headH: 0.95, tailH: 1.1, palette: null },
  { name: 'semi', max: 30, build: buildSemiGeo, len: 13.7, width: 2.5, headH: 1.15, tailH: 1.3, palette: SEMI_COLORS },
];
const MAX_TOTAL = TYPE_DEFS.reduce((a, t) => a + t.max, 0);

export function createRoadTraffic(engine) {
  const data = engine.data;
  if (!data?.roads?.count) { console.warn('[traffic] no road data, skipping road traffic'); return null; }
  const R = data.roads;
  const downtown = placeLocal('ferryBuilding') || { x: 0, z: 0 };
  const DOWNTOWN_R2 = 3200 * 3200;

  // ---- filter + prepare qualifying roads ------------------------------------------------
  const roads = [];
  const roadOfOriginal = new Int32Array(R.count).fill(-1);
  const endpointMap = new Map();
  const pts = R.pts;
  const key15 = (x, z) => `${Math.round(x / 1.5)}_${Math.round(z / 1.5)}`;
  const addEnd = (road, end, x, z) => {
    const k = key15(x, z);
    let arr = endpointMap.get(k);
    if (!arr) endpointMap.set(k, (arr = []));
    arr.push({ road, end });
  };
  for (let i = 0; i < R.count; i++) {
    const cls = R.cls[i];
    if (cls > ROAD.TERTIARY) continue;
    const flags = R.flags[i];
    if (flags & RFLAG.TUNNEL) continue;
    const npts = R.npts[i];
    if (npts < 2) continue;
    const start = R.start[i];
    if (cls === ROAD.TERTIARY) {
      const mx = pts[start * 3], mz = pts[start * 3 + 2];
      if ((mx - downtown.x) ** 2 + (mz - downtown.z) ** 2 > DOWNTOWN_R2) continue;
    }
    const cum = new Float32Array(npts);
    let cx = 0, cz = 0;
    for (let k = 1; k < npts; k++) {
      const i0 = (start + k - 1) * 3, i1 = (start + k) * 3;
      cum[k] = cum[k - 1] + Math.hypot(pts[i1] - pts[i0], pts[i1 + 1] - pts[i0 + 1], pts[i1 + 2] - pts[i0 + 2]);
    }
    const length = cum[npts - 1];
    if (length < 8) continue;
    for (let k = 0; k < npts; k++) { cx += pts[(start + k) * 3]; cz += pts[(start + k) * 3 + 2]; }
    // Landmark hero bridges (Golden Gate, Bay Bridge) animate their own deck traffic and
    // register their corridor as a building exclusion; skip our traffic there to avoid doubling
    // up (other bridges/viaducts, which are not excluded zones, keep using our traffic).
    if ((flags & RFLAG.BRIDGE) && engine.world?.isBuildingExcluded?.(cx / npts, cz / npts)) continue;
    const lanes = Math.max(1, R.lanes[i] || 2);
    const oneway = !!(flags & RFLAG.ONEWAY);
    const width = R.width[i] > 0 ? R.width[i] : lanes * 3.3;
    const laneWidth = clamp(width / lanes, 2.7, 4.0);
    const road = {
      start, npts, cum, length, cls, oneway,
      laneWidth, lanesTotal: lanes, lanesPerDir: Math.max(1, Math.round(lanes / 2)),
      cx: cx / npts, cz: cz / npts,
      p0x: pts[start * 3], p0z: pts[start * 3 + 2],
      p1x: pts[(start + npts - 1) * 3], p1z: pts[(start + npts - 1) * 3 + 2],
    };
    roadOfOriginal[i] = roads.length;
    roads.push(road);
    addEnd(road, 0, road.p0x, road.p0z);
    addEnd(road, 1, road.p1x, road.p1z);
  }
  if (!roads.length) { console.warn('[traffic] no qualifying roads found'); return null; }

  function findConnections(x, z, exclude) {
    const bx = Math.round(x / 1.5), bz = Math.round(z / 1.5);
    const out = [];
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const arr = endpointMap.get(`${bx + dx}_${bz + dz}`);
      if (!arr) continue;
      for (const e of arr) {
        if (e.road === exclude) continue;
        const ex = e.end === 0 ? e.road.p0x : e.road.p1x, ez = e.end === 0 ? e.road.p0z : e.road.p1z;
        if ((ex - x) ** 2 + (ez - z) ** 2 <= 5.0) out.push(e);
      }
    }
    return out;
  }

  function sampleRoad(road, s, seg, out) {
    const n = road.npts, cum = road.cum, start = road.start;
    s = clamp(s, 0, cum[n - 1]);
    let i = clamp(seg, 0, n - 2);
    while (i < n - 2 && cum[i + 1] < s) i++;
    while (i > 0 && cum[i] > s) i--;
    const segLen = cum[i + 1] - cum[i] || 1e-6;
    const t = (s - cum[i]) / segLen;
    const i0 = (start + i) * 3, i1 = (start + i + 1) * 3;
    const dx = pts[i1] - pts[i0], dy = pts[i1 + 1] - pts[i0 + 1], dz = pts[i1 + 2] - pts[i0 + 2];
    out.x = pts[i0] + dx * t; out.y = pts[i0 + 1] + dy * t; out.z = pts[i0 + 2] + dz * t;
    const hlen = Math.hypot(dx, dz) || 1;
    out.tx = dx / hlen; out.tz = dz / hlen; out.slope = Math.atan2(dy, hlen);
    out.seg = i;
    return out;
  }

  // ---- meshes -----------------------------------------------------------------------------
  const group = new THREE.Group(); group.name = 'roadTraffic';
  engine.scene.add(group);
  const types = TYPE_DEFS.map((t) => {
    const geo = t.build();
    geo.computeBoundingSphere();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
    mat.customProgramCacheKey = () => 'trafficVehicle';
    const mesh = new THREE.InstancedMesh(geo, mat, t.max);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    for (let i = 0; i < t.max; i++) mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    return { ...t, mesh };
  });
  const headlights = createLightPool(engine, MAX_TOTAL * 2, { nightFade: 1, floor: 0.1, soft: 1.7 });
  const taillights = createLightPool(engine, MAX_TOTAL * 2, { nightFade: 1, floor: 0, soft: 1.8 });
  group.add(headlights.mesh, taillights.mesh);

  // ---- vehicle slots ------------------------------------------------------------------------
  const rng = makeRng(0xC0FFEE ^ MAX_TOTAL);
  const slots = [];
  let base = 0;
  for (const t of types) {
    for (let i = 0; i < t.max; i++) {
      const color = t.palette ? pickWeighted(rng, t.palette) : new THREE.Color(1, 1, 1);
      slots.push({
        typeIdx: types.indexOf(t), localIdx: i, global: base + i, type: t.name,
        placed: false, shown: false, road: null, s: 0, dir: 1, lane: 0, seg: 0, speed: 8,
        color, scaleX: 1, scaleY: 1,
      });
    }
    base += t.max;
  }
  let activeCount = TYPE_DEFS.map((t) => t.max); // per-type active count, updated by settings
  applyDensity(engine.settings.get('traffic'));
  function applyDensity(traffic) {
    const f = 0.25 + 0.75 * clamp(traffic ?? 1, 0, 1);
    activeCount = TYPE_DEFS.map((t) => Math.max(1, Math.round(t.max * f)));
  }

  let nearbyPool = [];
  let poolTimer = 999;
  function refreshPool(camPos) {
    const list = [];
    forEachInGrid(R.grid, camPos.x - RANGE_OUT, camPos.z - RANGE_OUT, camPos.x + RANGE_OUT, camPos.z + RANGE_OUT, (idx) => {
      const ri = roadOfOriginal[idx];
      if (ri < 0) return;
      const road = roads[ri];
      const dx = road.cx - camPos.x, dz = road.cz - camPos.z;
      if (dx * dx + dz * dz > RANGE_OUT2) return;
      const w = CLASS_WEIGHT[road.cls] || 1;
      for (let k = 0; k < w; k++) list.push(road);
    });
    nearbyPool = list;
  }

  function lateralFor(road, dir, lane) {
    if (road.oneway) return (lane - (road.lanesTotal - 1) / 2) * road.laneWidth;
    return (lane + 0.5) * road.laneWidth;
  }

  function tooClose(road, s, mySlotIdx) {
    for (let i = 0; i < slots.length; i++) {
      if (i === mySlotIdx) continue;
      const v = slots[i];
      if (v.placed && v.road === road && Math.abs(v.s - s) < MIN_GAP) return true;
    }
    return false;
  }

  function placeVehicle(v, myIdx) {
    if (!nearbyPool.length) return false;
    const allowed = ALLOWED[v.type];
    for (let attempt = 0; attempt < 10; attempt++) {
      const road = nearbyPool[(rng() * nearbyPool.length) | 0];
      if (!allowed.has(road.cls)) continue;
      const dir = (!road.oneway && rng() < 0.5) ? -1 : 1;
      const nLanes = road.oneway ? road.lanesTotal : road.lanesPerDir;
      const lane = Math.min(nLanes - 1, (rng() * nLanes) | 0);
      const s = rng() * road.length;
      if (tooClose(road, s, myIdx)) continue;
      v.road = road; v.s = s; v.dir = dir; v.lane = lane; v.seg = dir > 0 ? 0 : road.npts - 2;
      const [lo, hi] = CLASS_SPEED[road.cls] || CLASS_SPEED[4];
      v.speed = (lo + rng() * (hi - lo)) * SPEED_MUL[v.type];
      v.placed = true;
      if (v.type === 'car') { v.scaleY = 0.92 + rng() * 0.32; v.scaleX = 0.96 + rng() * 0.12; }
      return true;
    }
    return false;
  }

  function handleTransition(v) {
    const atEnd = v.s > v.road.length;
    const nx = atEnd ? v.road.p1x : v.road.p0x, nz = atEnd ? v.road.p1z : v.road.p0z;
    const cands = findConnections(nx, nz, v.road).filter((c) => !(c.road.oneway && c.end === 1));
    if (cands.length) {
      const c = cands[(rng() * cands.length) | 0];
      v.road = c.road; v.dir = c.end === 0 ? 1 : -1; v.s = c.end === 0 ? 0 : c.road.length;
      v.seg = c.end === 0 ? 0 : c.road.npts - 2;
      const nLanes = c.road.oneway ? c.road.lanesTotal : c.road.lanesPerDir;
      v.lane = Math.min(v.lane, nLanes - 1);
    } else {
      v.dir = -v.dir;
      v.s = clamp(v.s, 0, v.road.length);
    }
  }

  const _samp = { x: 0, y: 0, z: 0, tx: 0, tz: 0, slope: 0, seg: 0 };
  const _pos = new THREE.Vector3(), _q = new THREE.Quaternion(), _scale = new THREE.Vector3(), _m = new THREE.Matrix4();
  const _r = { x: 0, z: 0 };
  const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

  function writeVehicle(v, t) {
    const facingX = _samp.tx * v.dir, facingZ = _samp.tz * v.dir;
    const heading = headingOf(facingX, facingZ);
    const pitch = clamp(_samp.slope * v.dir * RAD2DEG, -20, 20);
    rightOf(facingX, facingZ, _r);
    const lat = lateralFor(v.road, v.dir, v.lane);
    const x = _samp.x + _r.x * lat, y = _samp.y, z = _samp.z + _r.z * lat;
    v.x = x; v.y = y; v.z = z; v.heading = heading; // last written world pose (debugging / external queries)
    setHeadingPitchRoll(_q, heading, pitch, 0);
    _scale.set(v.scaleX, v.scaleY, 1);
    _m.compose(_pos.set(x, y, z), _q, _scale);
    t.mesh.setMatrixAt(v.localIdx, _m);
    t.mesh.setColorAt(v.localIdx, v.color);

    const halfLen = t.len / 2 - 0.15, halfW = t.width / 2 - 0.18;
    const fx = facingX, fz = facingZ; // unit forward (already normalized: tangent is unit, dir=+-1)
    const noseX = x + fx * halfLen, noseZ = z + fz * halfLen;
    const tailX = x - fx * halfLen, tailZ = z - fz * halfLen;
    const camPos = engine.camera.position;
    const distN = Math.hypot(noseX - camPos.x, y + t.headH - camPos.y, noseZ - camPos.z);
    const distT = Math.hypot(tailX - camPos.x, y + t.tailH - camPos.y, tailZ - camPos.z);
    const hSize = Math.max(0.22, distN * 0.0021), tSize = Math.max(0.16, distT * 0.0018);
    const li = v.global * 2;
    headlights.set(li, noseX + _r.x * halfW, y + t.headH, noseZ + _r.z * halfW, 6.2, 5.9, 5.0, hSize);
    headlights.set(li + 1, noseX - _r.x * halfW, y + t.headH, noseZ - _r.z * halfW, 6.2, 5.9, 5.0, hSize);
    taillights.set(li, tailX + _r.x * halfW, y + t.tailH, tailZ + _r.z * halfW, 4.2, 0.35, 0.28, tSize);
    taillights.set(li + 1, tailX - _r.x * halfW, y + t.tailH, tailZ - _r.z * halfW, 4.2, 0.35, 0.28, tSize);
  }

  function hideVehicle(v, t) {
    t.mesh.setMatrixAt(v.localIdx, HIDDEN);
    const li = v.global * 2;
    headlights.hide(li); headlights.hide(li + 1); taillights.hide(li); taillights.hide(li + 1);
  }

  function update(dt, camPos) {
    poolTimer += dt;
    if (poolTimer > POOL_REFRESH) { poolTimer = 0; refreshPool(camPos); }
    for (let i = 0; i < slots.length; i++) {
      const v = slots[i];
      const t = types[v.typeIdx];
      if (v.localIdx >= activeCount[v.typeIdx]) {
        if (v.shown) { hideVehicle(v, t); v.shown = false; v.placed = false; }
        continue;
      }
      if (!v.placed && !placeVehicle(v, i)) continue;
      v.s += v.dir * v.speed * dt;
      if (v.s > v.road.length || v.s < 0) handleTransition(v);
      sampleRoad(v.road, v.s, v.seg, _samp);
      v.seg = _samp.seg;
      const ddx = _samp.x - camPos.x, ddz = _samp.z - camPos.z;
      if (ddx * ddx + ddz * ddz > RANGE_OUT2) {
        if (!placeVehicle(v, i)) { if (v.shown) { hideVehicle(v, t); v.shown = false; } continue; }
        sampleRoad(v.road, v.s, v.seg, _samp); v.seg = _samp.seg;
      }
      writeVehicle(v, t);
      v.shown = true;
    }
    for (const t of types) { t.mesh.instanceMatrix.needsUpdate = true; t.mesh.instanceColor.needsUpdate = true; }
    headlights.commit(); taillights.commit();
  }

  function onSpawn() {
    nearbyPool = []; poolTimer = 999;
    for (const v of slots) v.placed = false; // re-seed near the new location on the next update
  }
  function onSettings(e) { if (e.key === 'traffic' || e.key === 'quality') applyDensity(engine.settings.get('traffic')); }
  function dispose() {
    engine.scene.remove(group);
    for (const t of types) { t.mesh.geometry.dispose(); t.mesh.material.dispose(); }
    headlights.dispose(); taillights.dispose();
  }

  return { update, onSpawn, onSettings, dispose, debugSlots: slots, debugLights: { headlights, taillights } };
}

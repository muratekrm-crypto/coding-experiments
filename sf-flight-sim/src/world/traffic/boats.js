// SF Bay boat traffic: ferries on real routes, sailboats, a container ship transiting the
// Golden Gate, tugboats and motorboats. Kept on water via the coastline SDF, V-shaped wake
// trails, navigation lights at night. Always simulated (the whole bay only ever holds a
// couple dozen boats, so no camera-range culling is needed).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { placeLocal, headingOf, dirOfHeading } from '../../core/geo.js';
import { env } from '../../core/env.js';
import { createLightPool } from './billboards.js';
import {
  makeRng, clamp, lerp, rightOf, setHeadingPitchRoll, coloredBox, coloredCylinder, flatTriangle,
  buildWaterRoute, arcLengthOf, sampleArcLength,
} from './util.js';

const DEG = Math.PI / 180;

function srgb(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
const GLASS = srgb(0x0c141c), DECK = srgb(0x9a9186), HULL_WHITE = srgb(0xf1efe9);
const MOTORBOAT_COLORS = [[srgb(0xffffff), 8], [srgb(0xd8232a), 4], [srgb(0x1c4d8f), 4], [srgb(0xe8b400), 2]];
function pickWeighted(rng, list) { let t = 0; for (const [, w] of list) t += w; let r = rng() * t; for (const [c, w] of list) { r -= w; if (r <= 0) return c; } return list[0][0]; }

// -------------------------------------------------------------- hull helper: box + tapered bow
function hull(len, width, height, color, baseY = 0) {
  const box = coloredBox(width, height, len, color, 0, baseY + height / 2, 0);
  const bowSize = width * Math.SQRT1_2;
  const bow = coloredBox(bowSize, height, bowSize, color, 0, baseY + height / 2, -len / 2, Math.PI / 4);
  return [box, bow];
}

function buildFerryGeo() {
  const hullC = srgb(0x143a5c), cabinC = HULL_WHITE, stripe = srgb(0x1c5fa8);
  const parts = [
    ...hull(30, 1.7, 1.6, hullC, 0), ...hull(30, 1.7, 1.6, hullC, 0),
  ];
  // shift the two hull copies to +/-x (twin catamaran hulls)
  parts[0].translate(3.9, 0, 0); parts[1].translate(3.9, 0, 0);
  parts[2].translate(-3.9, 0, 0); parts[3].translate(-3.9, 0, 0);
  parts.push(coloredBox(8.6, 0.5, 23, DECK, 0, 1.85, -1));
  parts.push(coloredBox(7.8, 1.9, 19, cabinC, 0, 1.85 + 0.5 + 0.95, -1));
  parts.push(coloredBox(7.9, 0.24, 19.2, stripe, 0, 1.85 + 0.5 + 1.9 + 0.12, -1));
  parts.push(coloredBox(7.85, 0.9, 17.6, GLASS, 0, 1.85 + 0.5 + 1.35, -1));
  parts.push(coloredCylinder(0.14, 0.14, 3.2, 6, srgb(0xcccccc), 0, 1.85 + 0.5 + 1.9 + 1.6, -7));
  return mergeGeometries(parts, false);
}

function buildContainerShipGeo(rng) {
  const hullC = srgb(0x2c3238), boot = srgb(0x141517), bridgeC = srgb(0xe7e4da);
  const parts = [...hull(178, 26, 13.5, hullC, -2), coloredBox(26.4, 2.2, 178, boot, 0, -2 + 1.1, 0)];
  const deckY = -2 + 13.5;
  const containerColors = [srgb(0xb3312c), srgb(0x1f5aa8), srgb(0x2f7d4f), srgb(0xd98a1f), srgb(0xd7d2c4), srgb(0x8a8f94)];
  const cols = 16, rowsAcross = 6, cw = 6.0, ch = 2.6, cwid = 2.35;
  const startZ = -60;
  for (let c = 0; c < cols; c++) {
    const layers = 1 + ((rng() * 2.4) | 0);
    for (let r = 0; r < rowsAcross; r++) {
      const x = (r - (rowsAcross - 1) / 2) * (cwid + 0.15);
      for (let l = 0; l < layers; l++) {
        const col = containerColors[(c * 3 + r + l) % containerColors.length];
        parts.push(coloredBox(cwid, ch, cw - 0.3, col, x, deckY + ch * (l + 0.5), startZ + c * cw));
      }
    }
  }
  // bridge superstructure toward the stern
  const brZ = 68;
  parts.push(coloredBox(20, 9, 14, bridgeC, 0, deckY + 4.5, brZ));
  parts.push(coloredBox(16, 5, 8, bridgeC, 0, deckY + 9 + 2.5, brZ - 2));
  parts.push(coloredBox(15.6, 3.4, 7.6, GLASS, 0, deckY + 9 + 1.6, brZ - 4.5));
  parts.push(coloredCylinder(0.5, 0.6, 6, 8, srgb(0xd8452e), 0, deckY + 9 + 5 + 3, brZ + 3));
  parts.push(coloredCylinder(0.18, 0.18, 12, 6, srgb(0xcccccc), 5, deckY + 9 + 6, brZ - 5));
  return mergeGeometries(parts, false);
}

function buildTugGeo() {
  const hullC = srgb(0x1b1c1f), cabinC = srgb(0xc23a2c), deckC = DECK;
  const parts = [
    ...hull(19, 5.6, 2.4, hullC, -0.4),
    coloredBox(5.4, 0.3, 17, deckC, 0, 2.0, 0.5),
    coloredBox(4.6, 2.4, 6.5, cabinC, 0, 2.0 + 1.2, -2.5),
    coloredBox(4.4, 0.9, 6.3, GLASS, 0, 2.0 + 2.05, -2.5),
    coloredCylinder(0.75, 0.85, 4.2, 10, srgb(0xd8452e), 0, 2.0 + 2.4 + 2.1, 2.5),
    coloredBox(5.3, 0.9, 1.0, srgb(0x3a2a1c), 0, 1.1, 8.6),
  ];
  return mergeGeometries(parts, false);
}

function buildMotorboatGeo() {
  const parts = [
    ...hull(7.4, 2.4, 0.85, srgb(0xffffff), 0),
    coloredBox(2.0, 0.55, 3.2, GLASS, 0, 0.85 + 0.28, -0.8),
    coloredBox(2.2, 0.16, 3.6, srgb(0xd7d2c4), 0, 0.85 + 0.08, 1.6),
  ];
  return mergeGeometries(parts, false);
}

function buildSailboatGeo() {
  const hullC = srgb(0xf3f1ea);
  const mastH = 10.5, mastZ = -0.5, bowZ = -4.6, sternZ = 4.2;
  const sail = srgb(0xf4f2ee);
  const parts = [
    ...hull(9.2, 2.5, 0.85, hullC, 0),
    coloredCylinder(0.06, 0.08, mastH, 6, srgb(0xd8d3c4), 0, 0.85 + mastH / 2, mastZ),
    flatTriangle([0, 0.85, mastZ], [0, mastH * 0.92, mastZ], [0, 1.1, sternZ * 0.75], sail),
    flatTriangle([0, mastH * 0.62, mastZ], [0, 0.85, mastZ], [0, 0.7, bowZ * 0.8], sail),
  ];
  return mergeGeometries(parts, false);
}

const KINDS = [
  { name: 'ferry', build: buildFerryGeo, count: 4, len: 30, width: 8.8, mastH: 6.7, tint: false, wakeScale: 1.7, behavior: 'route' },
  { name: 'container', build: (rng) => buildContainerShipGeo(rng), count: 1, len: 178, width: 26, mastH: 24, tint: false, wakeScale: 3.4, behavior: 'route' },
  { name: 'tug', build: buildTugGeo, count: 2, len: 19, width: 5.6, mastH: 6.8, tint: false, wakeScale: 1.0, behavior: 'wander', speed: [3.5, 5.5] },
  { name: 'motorboat', build: buildMotorboatGeo, count: 3, len: 7.4, width: 2.4, mastH: 1.6, tint: true, wakeScale: 0.75, behavior: 'wander', speed: [7, 12] },
  { name: 'sailboat', build: buildSailboatGeo, count: 7, len: 9.2, width: 2.5, mastH: 10.8, tint: false, wakeScale: 0.35, behavior: 'wander', speed: [2.2, 4.2], sail: true },
];

export function createBoats(engine) {
  const data = engine.data;
  const sampleSdf = data?.sampleSdf;
  if (typeof sampleSdf !== 'function') { console.warn('[traffic] no water SDF, skipping boats'); return null; }
  const rng = makeRng(0xB0A7 ^ 12345);

  const fb = placeLocal('ferryBuilding'), sau = placeLocal('sausalito'), oak = placeLocal('oaklandDowntown');
  const gg = placeLocal('goldenGateCenter'), oakPort = placeLocal('oaklandPortCranes');
  const routeSauFb = arcLengthOf(buildWaterRoute(sampleSdf, fb, sau, { segments: 24, margin: 55, iterations: 7 }));
  const routeOakFb = arcLengthOf(buildWaterRoute(sampleSdf, fb, oak, { segments: 24, margin: 55, iterations: 7 }));
  const routeShip = arcLengthOf(buildWaterRoute(sampleSdf, { x: gg.x - 7800, z: gg.z + 200 }, oakPort, { segments: 40, margin: 130, iterations: 9 }));

  const WANDER_CENTERS = [
    { x: placeLocal('alcatraz').x, z: placeLocal('alcatraz').z + 950 },
    { x: placeLocal('palaceFineArts').x + 300, z: placeLocal('palaceFineArts').z - 1300 },
    { x: placeLocal('sausalito').x + 200, z: placeLocal('sausalito').z + 900 },
  ];
  function randomWaterPoint(center, radius) {
    let best = null, bestSdf = Infinity;
    for (let i = 0; i < 14; i++) {
      const a = rng() * Math.PI * 2, r = 60 + rng() * radius;
      const x = center.x + Math.cos(a) * r, z = center.z + Math.sin(a) * r;
      const s = sampleSdf(x, z);
      if (s < -25) return { x, z };
      if (s < bestSdf) { bestSdf = s; best = { x, z }; }
    }
    return best || center;
  }

  const group = new THREE.Group(); group.name = 'boats';
  engine.scene.add(group);
  const kinds = KINDS.map((k) => {
    const geo = k.build(rng); geo.computeBoundingSphere();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide });
    mat.customProgramCacheKey = () => 'trafficBoat';
    const mesh = new THREE.InstancedMesh(geo, mat, k.count);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < k.count; i++) mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    return { ...k, mesh };
  });

  const boats = [];
  let globalIdx = 0;
  for (const k of kinds) {
    for (let i = 0; i < k.count; i++) {
      const b = {
        kind: k, localIdx: i, global: globalIdx++, color: k.tint ? pickWeighted(rng, MOTORBOAT_COLORS) : new THREE.Color(1, 1, 1),
        x: 0, z: 0, heading: rng() * 360, roll: 0, speed: 1, emitT: rng() * 0.4, active: true,
        bobPhase: rng() * Math.PI * 2, bobAmp: clamp(0.5 / Math.sqrt(k.len), 0.03, 0.16),
      };
      if (k.behavior === 'route') {
        b.route = k.name === 'container' ? routeShip : (i % 2 === 0 ? routeSauFb : routeOakFb);
        b.s = rng() * b.route.total; b.dir = rng() < 0.5 ? 1 : -1; b.seg = 0; b.pause = 0;
        b.cruiseSpeed = k.name === 'container' ? 6.5 : 12.5;
      } else {
        b.center = WANDER_CENTERS[globalIdx % WANDER_CENTERS.length];
        b.radius = k.name === 'sailboat' ? 900 : 650;
        b.target = randomWaterPoint(b.center, b.radius);
        b.x = b.target.x; b.z = b.target.z;
        b.cruiseSpeed = lerp(k.speed[0], k.speed[1], rng());
        b.turnRate = k.name === 'sailboat' ? 10 : 25;
      }
      boats.push(b);
    }
  }
  function applyDensity(traffic) {
    const f = 0.4 + 0.6 * clamp(traffic ?? 1, 0, 1);
    for (const k of kinds) k.activeCount = Math.max(1, Math.round(k.count * f));
  }
  applyDensity(engine.settings.get('traffic'));

  const nav = createLightPool(boats.length * 4, { nightFade: 1, soft: 1.9 });
  group.add(nav.mesh);

  // ---------------------------------------------------------------------------- wake system
  const WAKE_CAP = 650;
  const wakeGeo = new THREE.PlaneGeometry(1, 1);
  wakeGeo.rotateX(-Math.PI / 2);
  wakeGeo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(new Float32Array(WAKE_CAP), 1));
  // Opaque + discard cutout, not alpha blending: an InstancedMesh with a transparent material
  // does not render in this pipeline (see the note in billboards.js); bloom still turns the
  // bright disc into a soft glow, and fading is done by shrinking the discard radius with age.
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xe8f0f2, toneMapped: false, fog: false, reflectivity: 0, envMapIntensity: 0 });
  wakeMat.customProgramCacheKey = () => 'trafficWake';
  wakeMat.onBeforeCompile = (shader) => {
    // NB: MeshBasicMaterial only declares `vUv` when a texture map is set, so this quad (which
    // has none) carries its own local-quad-coordinate + alpha varyings instead.
    shader.vertexShader = 'attribute float aAlpha;\nvarying float vAlphaW;\nvarying vec2 vXY;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vAlphaW = aAlpha;\n vXY = position.xz;');
    shader.fragmentShader = 'varying float vAlphaW;\nvarying vec2 vXY;\n' + shader.fragmentShader
      .replace('#include <dithering_fragment>', `
        float _d = length( vXY ) * 2.0;
        float _edge = 1.0 - smoothstep( 0.45, 1.0, _d );
        float _vis = _edge * vAlphaW;
        if ( _vis < 0.06 ) discard;
        gl_FragColor.rgb *= clamp( _vis * 1.6, 0.0, 1.0 );
        gl_FragColor.a = 1.0;
        #include <dithering_fragment>
      `);
  };
  const wakeMesh = new THREE.InstancedMesh(wakeGeo, wakeMat, WAKE_CAP);
  wakeMesh.frustumCulled = false; wakeMesh.renderOrder = 5;
  wakeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < WAKE_CAP; i++) wakeMesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
  group.add(wakeMesh);
  const wakeSlots = Array.from({ length: WAKE_CAP }, () => ({ active: false, x: 0, z: 0, sx: 0, sz: 0, rate: 0, spawnT: 0, life: 9, baseSize: 1 }));
  let wakeNext = 0;
  const KELVIN = Math.tan(19.47 * DEG);
  function spawnWake(x, z, rightX, rightZ, speed, scale, t) {
    for (const sign of [-1, 1]) {
      const s = wakeSlots[wakeNext]; wakeNext = (wakeNext + 1) % WAKE_CAP;
      s.active = true; s.x = x; s.z = z; s.sx = rightX * sign; s.sz = rightZ * sign;
      s.rate = Math.max(0.35, speed * KELVIN); s.spawnT = t; s.life = 5.5 + scale; s.baseSize = 1.1 * scale;
    }
  }

  const _pos = new THREE.Vector3(), _q = new THREE.Quaternion(), _scale = new THREE.Vector3(), _m = new THREE.Matrix4();
  const _r = { x: 0, z: 0 }; const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
  const _samp = { x: 0, z: 0, tx: 0, tz: 0, seg: 0 };

  function updateRouteBoat(b, dt) {
    if (b.pause > 0) { b.pause -= dt; b.speed = 0; return; }
    b.speed = b.cruiseSpeed;
    b.s += b.dir * b.speed * dt;
    if (b.s >= b.route.total) { b.s = b.route.total; b.dir = -1; b.pause = 22 + rng() * 12; }
    else if (b.s <= 0) { b.s = 0; b.dir = 1; b.pause = 22 + rng() * 12; }
    sampleArcLength(b.route.points, b.route.cum, b.s, b.seg, _samp);
    b.seg = _samp.seg; b.x = _samp.x; b.z = _samp.z;
    const fx = _samp.tx * b.dir, fz = _samp.tz * b.dir;
    b.heading = headingOf(fx, fz);
    b.roll = 0;
  }

  function updateWanderBoat(b, dt) {
    const dx = b.target.x - b.x, dz = b.target.z - b.z;
    if (dx * dx + dz * dz < 45 * 45) b.target = randomWaterPoint(b.center, b.radius);
    const desired = headingOf(dx, dz);
    let diff = ((desired - b.heading + 540) % 360) - 180;
    const maxTurn = b.turnRate * dt;
    b.heading += clamp(diff, -maxTurn, maxTurn);
    b.speed = b.cruiseSpeed;
    const d = dirOfHeading(b.heading);
    b.x += d.x * b.speed * dt; b.z += d.z * b.speed * dt;
    if (b.kind.sail) {
      const windHeading = headingOf(env.wind.x, env.wind.z);
      let rel = ((b.heading - windHeading + 540) % 360) - 180;
      b.roll = clamp(Math.sin(rel * DEG) * 9, -9, 9);
    }
  }

  let simT = 0;
  function update(dt) {
    simT += dt;
    const t = simT;
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i];
      if (b.localIdx >= b.kind.activeCount) {
        if (b.active) { b.active = false; b.kind.mesh.setMatrixAt(b.localIdx, HIDDEN); hideNav(b); }
        continue;
      }
      b.active = true;
      if (b.kind.behavior === 'route') updateRouteBoat(b, dt); else updateWanderBoat(b, dt);
      const bob = Math.sin(t * 0.9 + b.bobPhase) * b.bobAmp;
      setHeadingPitchRoll(_q, b.heading, 0, b.roll);
      _scale.set(1, 1, 1);
      _m.compose(_pos.set(b.x, bob, b.z), _q, _scale);
      b.kind.mesh.setMatrixAt(b.localIdx, _m);
      b.kind.mesh.setColorAt(b.localIdx, b.color);

      const hd = dirOfHeading(b.heading);
      rightOf(hd.x, hd.z, _r);
      if (b.speed > 0.6) {
        b.emitT -= dt;
        if (b.emitT <= 0) {
          b.emitT = 0.5 + rng() * 0.2;
          const sternX = b.x - hd.x * (b.kind.len * 0.48), sternZ = b.z - hd.z * (b.kind.len * 0.48);
          spawnWake(sternX, sternZ, _r.x, _r.z, b.speed, b.kind.wakeScale, t);
        }
      }
      const li = b.global * 4;
      const bowX = b.x + hd.x * b.kind.len * 0.46, bowZ = b.z + hd.z * b.kind.len * 0.46;
      const sternX = b.x - hd.x * b.kind.len * 0.46, sternZ = b.z - hd.z * b.kind.len * 0.46;
      const halfW = b.kind.width * 0.4;
      nav.set(li, bowX + _r.x * halfW, bob + b.kind.mastH * 0.28, bowZ + _r.z * halfW, 0.2, 4.2, 0.35, 0.22);
      nav.set(li + 1, bowX - _r.x * halfW, bob + b.kind.mastH * 0.28, bowZ - _r.z * halfW, 4.6, 0.55, 0.35, 0.22);
      nav.set(li + 2, sternX, bob + b.kind.mastH * 0.25, sternZ, 4.6, 4.4, 4.0, 0.2);
      if (!b.kind.sail) nav.set(li + 3, b.x, bob + b.kind.mastH, b.z, 4.6, 4.4, 4.0, 0.22); else nav.hide(li + 3);
    }
    for (const k of kinds) { k.mesh.instanceMatrix.needsUpdate = true; k.mesh.instanceColor.needsUpdate = true; }
    nav.commit();

    const alphaAttr = wakeGeo.attributes.aAlpha;
    for (let i = 0; i < WAKE_CAP; i++) {
      const s = wakeSlots[i];
      if (!s.active) continue;
      const age = t - s.spawnT;
      if (age > s.life) { s.active = false; wakeMesh.setMatrixAt(i, HIDDEN); continue; }
      const lifeT = age / s.life;
      const cx = s.x + s.sx * s.rate * age, cz = s.z + s.sz * s.rate * age;
      const size = s.baseSize * (0.6 + 2.1 * lifeT);
      _scale.set(size, 1, size);
      _m.compose(_pos.set(cx, 0.025, cz), _q.identity(), _scale);
      wakeMesh.setMatrixAt(i, _m);
      alphaAttr.array[i] = (1 - lifeT) * (1 - lifeT) * 0.55;
    }
    wakeMesh.instanceMatrix.needsUpdate = true;
    alphaAttr.needsUpdate = true;
  }

  function hideNav(b) { const li = b.global * 4; nav.hide(li); nav.hide(li + 1); nav.hide(li + 2); nav.hide(li + 3); }
  function onSettings(e) { if (e.key === 'traffic' || e.key === 'quality') applyDensity(engine.settings.get('traffic')); }
  function dispose() {
    engine.scene.remove(group);
    for (const k of kinds) { k.mesh.geometry.dispose(); k.mesh.material.dispose(); }
    nav.dispose(); wakeGeo.dispose(); wakeMat.dispose();
  }
  return { update, onSettings, dispose, debugBoats: boats };
}

// createCarModel(racer, {quality, envMap}) -> { object3d, update(state, dt), setQuality(q), setLOD(dist), setHeadlights(on), dispose() }
// Car local frame: +Z forward, +Y up, +X = LEFT, origin mid-wheelbase on the ground (see docs/ARCHITECTURE.md).
// Draw calls per car: body paint (1) + windshield/eyes (1) + static parts (1) + 4 wheels (1, instanced) + 4 calipers (1, instanced) + contact shadow (1).
import * as THREE from 'three';
import { buildBody, getBodyLayout } from './bodyGeometry.js';
import { getArchetype, WHEEL } from './archetypes.js';
import { archetypeMaps, contactShadowTexture } from './textures.js';
import { paintLivery, liverySpec } from './livery.js';
import { createPaintMaterial, createEyeMaterial, createPartsMaterial } from './materials.js';
import { wheelGeometry, tyreTexture } from './wheels.js';
import { partsGeometry } from './parts.js';
import { rng, clamp } from './util.js';

const QUALITY = {
  ultra: { maxLevel: 'hi', livery: [4096, 2048], maps: 'hi', aniso: 16 },
  high: { maxLevel: 'hi', livery: [2048, 1024], maps: 'hi', aniso: 8 },
  medium: { maxLevel: 'mid', livery: [1024, 512], maps: 'lo', aniso: 4 },
  low: { maxLevel: 'mid', livery: [512, 256], maps: 'lo', aniso: 2 },
};
const LEVELS = ['hi', 'mid', 'lo'];
const lvlIdx = (l) => LEVELS.indexOf(l);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
let contactGeo = null, contactMat = null;

export function createCarModel(racer, opts = {}) {
  const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
  const archName = getArchetype(racer.archetype).name;
  const a = getArchetype(archName);
  const spec = liverySpec(racer);
  let quality = QUALITY[opts.quality] ? opts.quality : 'high';
  const envMap = opts.envMap || null;
  const root = new THREE.Group();
  root.name = 'car:' + racer.id;
  root.userData.racerId = racer.id;

  // ---------------- textures + materials
  const T = (typeof performance !== 'undefined') ? () => performance.now() : () => 0;
  const tA = T();
  const lay = getBodyLayout(archName);
  const tB = T();
  let liveryTex = null;
  const makeLivery = (q) => {
    const [W, H] = QUALITY[q].livery;
    const { canvas } = paintLivery(racer, lay, W, H);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = QUALITY[q].aniso; t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    if (opts.releaseCanvas !== false) t.onUpdate = () => { try { if (t.image && t.image.width > 1) { const c = document.createElement('canvas'); c.width = c.height = 1; t.image = c; } } catch (e) { /* ignore */ } };
    return t;
  };
  liveryTex = makeLivery(quality);
  const tC = T();
  let maps = archetypeMaps(archName, QUALITY[quality].maps);
  const tD = T();
  if (opts.debugTiming) console.log('car timing', racer.id, 'layout', (tB - tA).toFixed(0), 'livery', (tC - tB).toFixed(0), 'maps', (tD - tC).toFixed(0));
  const paint = createPaintMaterial({
    map: liveryTex, mask: maps.mask, normal: maps.normal, envMap,
    paint: { roughness: 0.3, metalness: spec.paint?.metalness ?? (0.18 + rng(racer.id)() * 0.18), flake: spec.paint?.flake ?? 0.1, ccRough: 0.03, dirt: 0.14, rubber: 0.3 },
    body: { zF: a.zF, zR: a.zR, mouth: { ...a.mouth, ...(spec.mouth || {}) }, mouthStyle: spec.mouth?.style ?? (archName === 'superbird' ? 2 : 0) },
  });
  const body0 = buildBody(archName, 'hi');
  const eye = createEyeMaterial({ iris: racer.eye || '#4a90d9', lid: spec.lid, envMap, aspect: body0.wsHalfW / Math.max(0.1, body0.wsH), character: eyeCharacter(racer, spec) });
  const partsMat = createPartsMaterial({ rim: spec.rim, caliper: spec.caliper, body: racer.colors.primary, spoiler: spec.spoiler, envMap });
  partsMat.userData.u.uTyre.value = tyreTexture();

  // ---------------- meshes
  const bodyMesh = new THREE.Mesh(body0.geometry, [paint, eye]);
  bodyMesh.name = 'body'; bodyMesh.castShadow = true; bodyMesh.receiveShadow = true;
  root.add(bodyMesh);
  const partsMesh = new THREE.Mesh(partsGeometry(archName, 'hi'), partsMat);
  partsMesh.name = 'parts'; partsMesh.castShadow = true; partsMesh.receiveShadow = true;
  root.add(partsMesh);
  const wg = wheelGeometry('hi');
  const wheels = new THREE.InstancedMesh(wg.geo, partsMat, 4);
  wheels.name = 'wheels'; wheels.castShadow = true; wheels.receiveShadow = true;
  const calipers = new THREE.InstancedMesh(wg.cal, partsMat, 4);
  calipers.name = 'calipers'; calipers.castShadow = false; calipers.receiveShadow = true;
  const bs = new THREE.Sphere(new THREE.Vector3(0, WHEEL.r, 0), Math.hypot(WHEEL.zF, WHEEL.xF) + WHEEL.r + 0.1);
  wheels.boundingSphere = bs.clone(); calipers.boundingSphere = bs.clone();
  root.add(wheels, calipers);
  // contact shadow (ambient occlusion blob on the ground)
  if (!contactGeo) {
    contactGeo = new THREE.PlaneGeometry(1, 1); contactGeo.rotateX(-Math.PI / 2);
    contactMat = new THREE.MeshBasicMaterial({ color: 0x000000, map: contactShadowTexture(), transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    contactMat.name = 'car-contact-shadow';
  }
  const contact = new THREE.Mesh(contactGeo, contactMat);
  contact.scale.set(a.dims.width + 0.35, 1, a.dims.length + 0.45); contact.position.set(0, 0.006, (a.zF + a.zR) / 2);
  contact.renderOrder = -1; contact.name = 'contact-shadow';
  root.add(contact);

  // ---------------- animation state
  const R = rng(racer.id + ':anim');
  const anim = {
    blinkT: 1 + R() * 3, blink: 0, blinkPhase: -1, look: 0, lookY: 0, squint: 0, widen: 0, mouth: 0, dmgPrev: 0, brake: 0, head: 0,
  };
  const wheelPos = [[WHEEL.xF, WHEEL.zF], [-WHEEL.xF, WHEEL.zF], [WHEEL.xR, WHEEL.zR], [-WHEEL.xR, WHEEL.zR]];
  const wheelState = wheelPos.map(() => ({ steer: 0, spin: 0, compression: 0 }));
  const setWheelMatrices = () => {
    for (let i = 0; i < 4; i++) {
      const [x, z] = wheelPos[i], w = wheelState[i], right = x < 0;
      _p.set(x, WHEEL.r + (w.compression || 0), z);
      // R = Ry(steer) * Ry(flip) * Rx(spin)
      _e.set(right ? -(w.spin || 0) : (w.spin || 0), (w.steer || 0) + (right ? Math.PI : 0), 0, 'YXZ');
      _q.setFromEuler(_e);
      _m.compose(_p, _q, _s); wheels.setMatrixAt(i, _m);
      _e.set(0, (w.steer || 0) + (right ? Math.PI : 0), 0, 'YXZ'); _q.setFromEuler(_e);
      _m.compose(_p, _q, _s); calipers.setMatrixAt(i, _m);
    }
    wheels.instanceMatrix.needsUpdate = true; calipers.instanceMatrix.needsUpdate = true;
  };
  setWheelMatrices();

  const pu = paint.userData.u, eu = eye.userData.u;
  function update(state = {}, dt = 1 / 60) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    const ws = state.wheels;
    if (ws) for (let i = 0; i < 4 && i < ws.length; i++) { const s = ws[i]; if (!s) continue; wheelState[i].steer = s.steer || 0; wheelState[i].spin = s.spin || 0; wheelState[i].compression = s.compression || 0; }
    setWheelMatrices();
    const speed = Math.abs(state.speed || 0), thr = clamp(state.throttle || 0, 0, 1), brk = clamp(state.brake || 0, 0, 1);
    // lamps
    anim.brake += (brk - anim.brake) * Math.min(1, dt * 30);
    pu.uLamp.value.x = anim.brake;
    // damage (scuffs etc.)
    const d = state.damage;
    if (d) {
      pu.uDamage.value.set(clamp(d.front || 0, 0, 1), clamp(d.rear || 0, 0, 1), clamp(d.left || 0, 0, 1), clamp(d.right || 0, 0, 1));
      const tot = (d.front || 0) + (d.rear || 0) + (d.left || 0) + (d.right || 0);
      if (tot - anim.dmgPrev > 0.04) { anim.widen = 1; anim.mouth = Math.max(anim.mouth, 0.9); }
      anim.dmgPrev = tot;
    }
    anim.widen = Math.max(0, anim.widen - dt * 0.8);
    // eyes: look into the turn, squint at speed, blink
    const steer = ws ? ((ws[0]?.steer || 0) + (ws[1]?.steer || 0)) / 2 : 0;
    const lookT = state.look !== undefined ? state.look : clamp(steer * 5, -1, 1);
    anim.look += (lookT - anim.look) * Math.min(1, dt * 6);
    const sq = clamp((speed - 25) / 45, 0, 1) * (0.45 + 0.55 * thr);
    anim.squint += (sq - anim.squint) * Math.min(1, dt * 2.5);
    anim.blinkT -= dt;
    if (anim.blinkT <= 0 && anim.blinkPhase < 0) { anim.blinkPhase = 0; }
    if (anim.blinkPhase >= 0) {
      anim.blinkPhase += dt / 0.16;
      anim.blink = Math.sin(Math.min(1, anim.blinkPhase) * Math.PI);
      if (anim.blinkPhase >= 1) { anim.blinkPhase = -1; anim.blink = 0; anim.blinkT = 2 + R() * 4.5; }
    }
    const blink = state.blink !== undefined ? state.blink : anim.blink;
    eu.uEyeA.value.set(anim.look, -0.05 - anim.squint * 0.1, blink, anim.squint);
    eu.uEyeB.value.w = anim.widen;
    // mouth: opens a little when braking hard or after an impact
    const mT = state.mouth !== undefined ? state.mouth : Math.max(brk > 0.7 && speed > 15 ? 0.35 : 0, 0);
    anim.mouth += (Math.max(mT, anim.mouth > mT ? anim.mouth - dt * 0.6 : mT) - anim.mouth) * Math.min(1, dt * 8);
    if (state.mouth !== undefined) anim.mouth = state.mouth;
    pu.uMouthA.value.x = anim.mouth;
  }

  // ---------------- LOD / quality
  let level = 'hi', lodDist = 0;
  function applyLevel(l) {
    const cap = QUALITY[quality].maxLevel;
    if (lvlIdx(l) < lvlIdx(cap)) l = cap;
    if (l === level && bodyMesh.geometry === buildBody(archName, l).geometry) return;
    level = l;
    bodyMesh.geometry = buildBody(archName, l).geometry;
    partsMesh.geometry = partsGeometry(archName, l);
    const w = wheelGeometry(l);
    wheels.geometry = w.geo;
    calipers.visible = !!w.cal;
    if (w.cal) calipers.geometry = w.cal;
    contact.visible = l !== 'lo' || true;
  }
  function setLOD(dist) { lodDist = dist; applyLevel(dist < 28 ? 'hi' : dist < 85 ? 'mid' : 'lo'); }
  function setQuality(q) {
    if (!QUALITY[q] || q === quality) return;
    quality = q;
    const old = liveryTex;
    liveryTex = makeLivery(q);
    paint.map = liveryTex; paint.needsUpdate = false;
    old.dispose();
    const m2 = archetypeMaps(archName, QUALITY[q].maps);
    paint.normalMap = m2.normal; paint.clearcoatNormalMap = m2.normal; pu.uMask.value = m2.mask; maps = m2;
    applyLevel(level);
    setLOD(lodDist);
  }
  function setHeadlights(on) { pu.uLamp.value.y = on ? 1 : 0; pu.uLamp.value.w = on ? 0.15 : 0; }
  function dispose() {
    liveryTex.dispose(); paint.dispose(); eye.dispose(); partsMat.dispose();
    wheels.dispose(); calipers.dispose();
    if (root.parent) root.parent.remove(root);
  }
  applyLevel('hi');
  update({}, 0);
  const buildMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
  const model = { object3d: root, update, setQuality, setLOD, setHeadlights, dispose, racer, archetype: archName };
  Object.defineProperty(model, 'level', { get: () => level });
  model.info = { buildMs, livery: () => QUALITY[quality].livery };
  return model;
}

function eyeCharacter(racer, spec) {
  const r = rng(racer.id + ':eyes');
  const base = { tilt: 0.15 + r() * 0.4, lid: 0.2 + r() * 0.14, lower: 0.06 + r() * 0.07, size: 0.94 + r() * 0.06, iris: 0.52 + r() * 0.08, gap: 0.03 + r() * 0.015 };
  return { ...base, ...(spec.eye || {}) };
}

// stats for the dev page / perf note
export function carModelStats(model) {
  let tris = 0, draws = 0;
  model.object3d.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const g = o.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
    const inst = o.isInstancedMesh ? o.count : 1;
    tris += n * inst;
    draws += Array.isArray(o.material) ? g.groups.length : 1;
  });
  return { tris: Math.round(tris), draws, level: model.level, buildMs: Math.round(model.info.buildMs) };
}

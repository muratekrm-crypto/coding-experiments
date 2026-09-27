// Aircraft model factory: resolves the flight config (gear positions, gear height, cockpit eye)
// against each model's design data, builds the procedural geometry + texture atlas, and assembles
// skinned meshes that share one skeleton (2–4 draw calls per aircraft).
import * as THREE from 'three';
import { buildC172, C172 } from './c172.js';
import { buildB737, B737 } from './b737.js';
import { buildFA18, FA18 } from './fa18.js';
import { createPropDisc } from '../effects/propdisc.js';

const WARNED = new Set();

const BUILDERS = {
  c172: { build: buildC172, def: C172 },
  b737: { build: buildB737, def: B737 },
  fa18: { build: buildFA18, def: FA18 },
};

/** Registers additional model builders (b737, fa18 modules call this). */
export function registerModel(id, build, def) {
  BUILDERS[id] = { build, def };
}

export function hasModel(id) {
  return !!BUILDERS[id];
}

/**
 * Groups config wheels into gear legs and converts everything to MODEL coordinates.
 * Config wheels are body-frame points; their bottoms sit at y = -gearHeight at rest.
 */
export function resolveSpec(id, config = null) {
  const entry = BUILDERS[id] ?? BUILDERS.c172;
  const def = entry.def;
  const cg = def.cg;
  const gearHeight = Number.isFinite(config?.gearHeight) ? config.gearHeight : cg.y - def.groundY;
  const groundY = cg.y - gearHeight; // model-space ground line at rest
  let wheels = (config?.gear?.wheels ?? []).map((w, i) => ({ i, x: w.x ?? 0, z: (w.z ?? 0) + cg.z, name: w.name ?? w.id ?? '' }));
  if (wheels.length < 3) {
    // design defaults (body positions from the model's own layout)
    wheels = [
      { i: 0, x: 0, z: def.noseGear.z, name: 'nose' },
      { i: 1, x: -def.mainGear.x, z: def.mainGear.z, name: 'left' },
      { i: 2, x: def.mainGear.x, z: def.mainGear.z, name: 'right' },
    ];
  }
  // legs: nose = the forward-most group near the centreline; mains grouped by side
  const minZ = Math.min(...wheels.map((w) => w.z));
  const legs = [];
  for (const w of wheels) {
    const isNose = /nose/i.test(w.name) || (!/main|left|right/i.test(w.name) && w.z < minZ + 0.6 && Math.abs(w.x) < 0.8);
    const kind = isNose ? 'nose' : 'main';
    const side = isNose ? 0 : Math.sign(w.x) || 1;
    let leg = legs.find((l) => l.kind === kind && l.side === side && Math.abs(l.z - w.z) < 1.2);
    if (!leg) legs.push((leg = { kind, side, x: 0, z: 0, y: groundY, wheels: [], indices: [] }));
    leg.wheels.push({ x: w.x, z: w.z });
    leg.indices.push(w.i);
  }
  for (const [n, l] of legs.entries()) {
    l.index = n;
    l.x = l.wheels.reduce((a, w) => a + w.x, 0) / l.wheels.length;
    l.z = l.wheels.reduce((a, w) => a + w.z, 0) / l.wheels.length;
  }
  legs.sort((a, b) => (a.kind === b.kind ? a.x - b.x : a.kind === 'nose' ? -1 : 1));
  legs.forEach((l, n) => (l.index = n));
  // cockpit eye: config (body frame) if it is inside the modelled cabin, else the design eye
  const designEye = new THREE.Vector3(def.eye[0], def.eye[1] - cg.y, def.eye[2] - cg.z);
  let eye = designEye.clone();
  if (Array.isArray(config?.cockpitEye) || config?.cockpitEye?.isVector3) {
    // use the config eye, clamped per axis to the modelled cockpit (a head must stay inside the
    // canopy/cabin whatever CG the physics assumes)
    const c = config.cockpitEye.isVector3 ? config.cockpitEye.clone() : new THREE.Vector3(...config.cockpitEye);
    const tol = def.eyeClamp ?? [0.15, 0.12, 0.25];
    const clamped = new THREE.Vector3(
      Math.min(Math.max(c.x, designEye.x - tol[0]), designEye.x + tol[0]),
      Math.min(Math.max(c.y, designEye.y - tol[1]), designEye.y + tol[1]),
      Math.min(Math.max(c.z, designEye.z - tol[2]), designEye.z + tol[2]),
    );
    if (clamped.distanceTo(c) > 0.01 && !WARNED.has(id)) {
      WARNED.add(id);
      console.info(`[aircraft] ${id}: config cockpitEye ${c.toArray().map((v) => v.toFixed(2))} clamped to the modelled cockpit → ${clamped.toArray().map((v) => v.toFixed(2))}`);
    }
    eye = clamped;
  }
  // per-leg tyre radius from the config (the physics rolls on it)
  for (const leg of legs) {
    const rs = leg.indices.map((i) => config?.gear?.wheels?.[i]?.radius).filter((r) => Number.isFinite(r));
    if (rs.length) leg.radius = rs.reduce((a, b) => a + b, 0) / rs.length;
  }
  const steerMaxDeg = Number.isFinite(config?.gear?.steerMaxDeg) ? config.gear.steerMaxDeg : def.maxSteerDeg ?? 30;
  const flapDetents = config?.flapDetents ?? def.flapDetents ?? [0, 10, 20, 30];
  return {
    id: BUILDERS[id] ? id : 'c172',
    config,
    cg,
    gearHeight,
    ground: groundY,
    legs,
    wheelCount: wheels.length,
    eye,
    maxFlapDeg: Math.max(...flapDetents),
    steerMaxDeg,
    retractableGear: config?.retractableGear ?? def.retractableGear ?? false,
  };
}

/**
 * Wing flex: bends vertices outboard of x0 upward by tip·flex·((|x|-x0)/(span-x0))², in MODEL
 * space before skinning (so hinged surfaces and engines ride along). Only uniforms change at
 * runtime — no recompiles.
 */
function applyFlex(material, flex, uniform) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.uniforms.uFlex = uniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFlex;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          float fx = max(abs(transformed.x) - ${flex.x0.toFixed(3)}, 0.0) / ${(flex.span - flex.x0).toFixed(3)};
          float inWing = step(transformed.z, ${flex.zMax.toFixed(3)}) * step(${flex.zMin.toFixed(3)}, transformed.z);
          transformed.y += uFlex * ${flex.tip.toFixed(3)} * fx * fx * inWing;
        }`,
      );
  };
  const prevKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|wingflex${flex.x0}${flex.span}${flex.tip}`;
  material.needsUpdate = true;
}

/** Standard PBR materials for an aircraft; body uses the atlas (colour + ORM). */
function createMaterials(desc, tex, env) {
  const body = new THREE.MeshStandardMaterial({
    name: `${desc.id}-body`,
    map: tex.map,
    roughnessMap: tex.orm,
    metalnessMap: tex.orm,
    aoMap: tex.orm,
    aoMapIntensity: 0.85,
    roughness: 1,
    metalness: 1,
    envMapIntensity: 1.0,
  });
  if (!tex.map) {
    body.roughness = 0.45;
    body.metalness = 0.1;
    body.color.set(0xdddddd);
  }
  const glass = new THREE.MeshStandardMaterial({
    name: `${desc.id}-glass`,
    color: desc.glassColor ?? 0x40362a,
    roughness: 0.04,
    metalness: 0.85,
    transparent: true,
    opacity: desc.glassOpacity ?? 0.38,
    depthWrite: false,
    envMapIntensity: 1.4,
  });
  const materials = { body, glass };
  for (const [k, m] of Object.entries(desc.extraMaterials?.(tex, env) ?? {})) materials[k] = m;
  if (desc.flex) {
    const u = { value: 0 };
    applyFlex(body, desc.flex, u);
    applyFlex(glass, desc.flex, u);
    // shadow pass bends too
    const depth = new THREE.MeshDepthMaterial(); // same packing as three's own shadow depth material
    applyFlex(depth, desc.flex, u);
    materials.flexUniform = u;
    materials.depth = depth;
  }
  return materials;
}

/**
 * Builds the visual model for an aircraft id.
 * @returns {AircraftModel}
 */
export function buildAircraftModel(id, config = null, { renderer = null, env = null } = {}) {
  const t0 = performance.now();
  const spec = resolveSpec(id, config);
  const entry = BUILDERS[spec.id];
  const desc = entry.build(spec);
  const t1 = performance.now();
  const tex = desc.atlas.toTextures(renderer);
  const materials = createMaterials(desc, tex, env);
  const built = desc.mb.build(materials);
  if (materials.depth) for (const m of Object.values(built.meshes)) m.customDepthMaterial = materials.depth;
  const model = new AircraftModel(desc, spec, built, materials, tex, env);
  const t2 = performance.now();
  const paint = desc.timings?.paint ?? 0;
  model.timings = { paint: Math.round(paint), geometry: Math.round(t1 - t0 - paint), assemble: Math.round(t2 - t1), total: Math.round(t2 - t0) };
  return model;
}

const CHAR = new THREE.Color(0.075, 0.068, 0.062);

export class AircraftModel {
  constructor(desc, spec, built, materials, tex, env) {
    this.id = desc.id;
    this.desc = desc;
    this.spec = spec;
    this.materials = materials;
    this.textures = tex;
    this.skeleton = built.skeleton;
    this.bones = built.bones;
    this.meshes = built.meshes;
    const cg = desc.cg;
    this.offset = new THREE.Vector3(0, -cg.y, -cg.z); // model → body
    // root: body frame (CG at origin); inner: model frame
    this.root = new THREE.Group();
    this.root.name = `aircraft-${desc.id}`;
    this.inner = built.group;
    this.inner.position.copy(this.offset);
    this.root.add(this.inner);

    // prop / fan discs (not skinned: they never move relative to the airframe)
    this.discs = (desc.propDiscs ?? []).map((d) => {
      const mesh = createPropDisc({ radius: d.radius, hub: d.hub ?? 0.12, blades: d.blades, color: d.color, tip: d.tip, env });
      mesh.position.set(...d.center);
      const axis = new THREE.Vector3(...d.axis).normalize();
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
      this.inner.add(mesh);
      return { mesh, def: d, angle: 0 };
    });
    for (const m of desc.extraMeshes ?? []) this.inner.add(m);

    const toBody = (p) => new THREE.Vector3(...p).add(this.offset);
    this.lights = desc.lights.map((l) => ({ ...l, pos: toBody(l.pos), dir: l.dir ? new THREE.Vector3(...l.dir).normalize() : null }));
    this.landingLight = desc.landingLight && {
      pos: toBody(desc.landingLight.pos),
      dir: new THREE.Vector3(...desc.landingLight.dir).normalize(),
      power: desc.landingLight.power ?? 1,
    };
    const a = desc.anchors ?? {};
    const list = (arr) => (arr ?? []).map(toBody);
    this.anchors = {
      wingtips: list(a.wingtips),
      exhausts: list(a.exhausts),
      belly: list(a.belly),
      engines: list(a.engines),
      lex: list(a.lex),
      tail: a.tail ? toBody(a.tail) : new THREE.Vector3(0, 0, desc.length / 2),
      nose: a.nose ? toBody(a.nose) : new THREE.Vector3(0, 0, -desc.length / 2),
    };
    this.gear = (desc.gear?.wheels ?? []).map((w) => ({
      ...w,
      center: toBody(w.center),
      contact: toBody(w.contact),
    }));
    const radius = Math.max(desc.wingspan, desc.length) * 0.55;
    this.info = {
      id: desc.id,
      cockpitEye: spec.eye.clone(),
      cockpitFov: desc.cockpitFov ?? 70,
      cockpitPitch: desc.cockpitPitch ?? -6,
      chase: { ...desc.chase },
      radius,
      wingspan: desc.wingspan,
      length: desc.length,
      gearHeight: spec.gearHeight,
      maxFlapDeg: spec.maxFlapDeg,
      steerMaxDeg: spec.steerMaxDeg,
      retractableGear: spec.retractableGear,
    };
    this.cockpit = undefined; // built lazily by AircraftVisual.setCockpitView (cockpit/index.js)
    this.charred = 0;
    this.flex = null; // snaps to its target on the first animate()
    this._baseColor = materials.body.color.clone();
  }

  /** Poses every moving part from a normalised visual state (see aircraft/index.js). */
  animate(vs) {
    this.desc.animate(this.bones, vs);
    const u = this.materials.flexUniform;
    if (u) {
      // lift bends the wings up (≈ load factor); resting on the gear they droop a little
      const target = vs.crashed ? 0 : vs.onGround ? -0.15 + 0.9 * Math.min(1, vs.airspeed / 90) : Math.min(Math.max(vs.gForce ?? 1, -1), 3);
      if (this.flex === null || !(vs.dt > 0)) this.flex = target;
      else this.flex += (target - this.flex) * Math.min(1, vs.dt * 4);
      u.value = this.flex;
    }
  }

  /** Crash look: 0 = clean … 1 = burnt. Only uniform changes (no shader recompiles). */
  setCharred(k) {
    if (k === this.charred) return;
    this.charred = k;
    const m = this.materials.body;
    m.color.copy(this._baseColor).lerp(CHAR, k);
    m.metalness = 1 - 0.8 * k;
    m.envMapIntensity = 1 - 0.8 * k;
  }

  dispose() {
    this.cockpit?.dispose();
    for (const mesh of Object.values(this.meshes)) mesh.geometry.dispose();
    for (const d of this.discs) {
      d.mesh.geometry.dispose();
      d.mesh.material.dispose();
    }
    for (const m of Object.values(this.materials)) m.dispose?.();
    this.textures.map?.dispose();
    this.textures.orm?.dispose();
    this.skeleton.dispose();
    this.desc.dispose?.();
    this.root.removeFromParent();
  }
}

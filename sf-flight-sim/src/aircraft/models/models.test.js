import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildAircraftModel, resolveSpec } from './index.js';
import { createVisualState, updateVisualState } from '../visual.js';

// Plausible flight configs (the flight agent's real configs may differ; the model adapts).
const CONFIGS = {
  c172: {
    gearHeight: 1.22,
    cockpitEye: [-0.27, 0.5, 0.05],
    gear: { wheels: [{ x: 0, y: -1.22, z: -1.3 }, { x: -1.27, y: -1.22, z: 0.4 }, { x: 1.27, y: -1.22, z: 0.4 }] },
  },
  b737: {
    gearHeight: 3.1,
    gear: {
      wheels: [
        { x: 0, y: -3.1, z: -14.7 },
        { x: -2.86, y: -3.1, z: 0.9 },
        { x: 2.86, y: -3.1, z: 0.9 },
      ],
    },
    retractableGear: true,
  },
  fa18: {
    gearHeight: 1.7,
    gear: { wheels: [{ x: 0, y: -1.7, z: -4.9 }, { x: -1.55, y: -1.7, z: 0.55 }, { x: 1.55, y: -1.7, z: 0.55 }] },
    retractableGear: true,
  },
};

/** Skinned (posed) bounding box of every vertex bound to `boneName` or its descendants. */
function boneBox(model, boneName) {
  const root = model.root;
  root.updateMatrixWorld(true);
  model.skeleton.update();
  const bone = model.bones[boneName];
  const set = new Set();
  bone.traverse((b) => b.isBone && set.add(b.userData.index));
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const mesh of Object.values(model.meshes)) {
    const si = mesh.geometry.attributes.skinIndex;
    for (let i = 0; i < si.count; i++) {
      if (!set.has(si.getX(i))) continue;
      mesh.getVertexPosition(i, v);
      v.applyMatrix4(mesh.matrixWorld);
      box.expandByPoint(v);
    }
  }
  return box;
}

/** Only the vertices bound exactly to `boneName` (the wheel itself, not its children). */
function exactBoneBox(model, boneName) {
  model.root.updateMatrixWorld(true);
  model.skeleton.update();
  const idx = model.bones[boneName].userData.index;
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const mesh of Object.values(model.meshes)) {
    const si = mesh.geometry.attributes.skinIndex;
    for (let i = 0; i < si.count; i++) {
      if (si.getX(i) !== idx) continue;
      mesh.getVertexPosition(i, v);
      v.applyMatrix4(mesh.matrixWorld);
      box.expandByPoint(v);
    }
  }
  return box;
}

function restState(gear = 1) {
  return {
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    gearPosition: gear,
    gearDown: gear > 0.5,
    gearCompression: [0, 0, 0, 0, 0, 0],
    engineRpm: 0,
    groundSpeed: 0,
    onGround: true,
  };
}

describe.each(['c172', 'b737', 'fa18'])('%s model', (id) => {
  const config = CONFIGS[id];
  const model = buildAircraftModel(id, config);
  const vs = createVisualState();
  updateVisualState(vs, restState(1), model, 0);
  model.animate(vs);

  it('builds within budget (≤ 4 draw calls, ≤ 60k triangles, no NaNs)', () => {
    const meshes = Object.values(model.meshes);
    expect(meshes.length).toBeLessThanOrEqual(4);
    let tris = 0;
    for (const m of meshes) {
      tris += m.geometry.index.count / 3;
      const p = m.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) throw new Error('NaN position');
    }
    expect(tris).toBeLessThan(60000);
  });

  it('wheels sit exactly at the config wheel positions, bottoms at y = -gearHeight', () => {
    const spec = resolveSpec(id, config);
    expect(model.gear.length).toBe(spec.legs.length);
    for (const w of model.gear) {
      const box = exactBoneBox(model, w.bone);
      expect(box.isEmpty()).toBe(false);
      // bottom of the tyre on the ground line
      expect(box.min.y).toBeCloseTo(-config.gearHeight, 2);
      // centred on the config wheel(s) of this leg (dual wheels straddle it)
      const cfg = w.indices.map((i) => config.gear.wheels[i]);
      const cx = cfg.reduce((a, c) => a + c.x, 0) / cfg.length;
      const cz = cfg.reduce((a, c) => a + c.z, 0) / cfg.length;
      const c = box.getCenter(new THREE.Vector3());
      expect(c.x).toBeCloseTo(cx, 1);
      expect(c.z).toBeCloseTo(cz, 1);
      expect(w.contact.y).toBeCloseTo(-config.gearHeight, 5);
    }
  });

  it('keeps the cockpit eye inside the airframe and uses the config eye when plausible', () => {
    const eye = model.info.cockpitEye;
    expect(Math.abs(eye.x)).toBeLessThan(1);
    expect(eye.y).toBeGreaterThan(-config.gearHeight);
    if (config.cockpitEye) expect(eye.toArray()).toEqual(config.cockpitEye);
  });

  it('compresses the gear upward with gearCompression', () => {
    const w = model.gear.find((g) => g.kind === 'main');
    const before = exactBoneBox(model, w.bone).min.y;
    const st = restState(1);
    for (const i of w.indices) st.gearCompression[i] = 0.08;
    updateVisualState(vs, st, model, 0);
    model.animate(vs);
    const after = exactBoneBox(model, w.bone).min.y;
    expect(after - before).toBeGreaterThan(0.05);
    updateVisualState(vs, restState(1), model, 0);
    model.animate(vs);
  });

  if (config.retractableGear) {
    it('retracts the gear into the airframe', () => {
      updateVisualState(vs, restState(0), model, 0);
      model.animate(vs);
      for (const w of model.gear) {
        const box = exactBoneBox(model, w.bone);
        // wheels well above the ground line when retracted
        expect(box.min.y).toBeGreaterThan(-config.gearHeight + 0.5);
      }
      updateVisualState(vs, restState(1), model, 0);
      model.animate(vs);
    });
  }
});

describe('control surfaces', () => {
  it('c172: +elevator raises the elevator trailing edge, +aileron raises the right aileron', () => {
    const m = buildAircraftModel('c172', CONFIGS.c172);
    const vs = createVisualState();
    const st = restState(1);
    updateVisualState(vs, st, m, 0);
    m.animate(vs);
    const elev0 = boneBox(m, 'elevator').max.y;
    const ailR0 = boneBox(m, 'ailR').max.y;
    const ailL0 = boneBox(m, 'ailL').max.y;
    st.surfaces.elevator = 1;
    st.surfaces.aileron = 1;
    updateVisualState(vs, st, m, 0);
    m.animate(vs);
    expect(boneBox(m, 'elevator').max.y).toBeGreaterThan(elev0 + 0.1);
    expect(boneBox(m, 'ailR').max.y).toBeGreaterThan(ailR0 + 0.05);
    expect(boneBox(m, 'ailL').max.y).toBeLessThan(ailL0 + 0.01);
  });

  it('c172: +rudder swings the rudder trailing edge to the right (+X)', () => {
    const m = buildAircraftModel('c172', CONFIGS.c172);
    const vs = createVisualState();
    const st = restState(1);
    st.surfaces.rudder = 1;
    updateVisualState(vs, st, m, 0);
    m.animate(vs);
    const b = boneBox(m, 'rudder');
    expect(b.max.x).toBeGreaterThan(0.15);
  });
});

// The flight agent's real configs (src/flight/aircraft-configs.js), when present.
let REAL = null;
try {
  REAL = (await import('../../flight/aircraft-configs.js')).AIRCRAFT ?? null;
} catch {
  REAL = null;
}

describe.skipIf(!REAL)('against the flight configs', () => {
  for (const id of ['c172', 'b737', 'fa18']) {
    it(`${id}: tyres touch the ground exactly under the config wheels`, () => {
      const config = REAL[id];
      const model = buildAircraftModel(id, config);
      const vs = createVisualState();
      updateVisualState(vs, restState(1), model, 0);
      model.animate(vs);
      for (const w of model.gear) {
        const box = exactBoneBox(model, w.bone);
        expect(box.min.y).toBeCloseTo(-config.gearHeight, 2);
        const cfg = w.indices.map((i) => config.gear.wheels[i]);
        const c = box.getCenter(new THREE.Vector3());
        expect(c.x).toBeCloseTo(cfg.reduce((a, q) => a + q.x, 0) / cfg.length, 1);
        expect(c.z).toBeCloseTo(cfg.reduce((a, q) => a + q.z, 0) / cfg.length, 1);
      }
      // cockpit eye within 0.35 m of the config eye (clamped only where the airframe demands it)
      const e = new THREE.Vector3(...config.cockpitEye);
      expect(model.info.cockpitEye.distanceTo(e)).toBeLessThan(0.35);
    });
  }
});

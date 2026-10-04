import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 60000 });
import * as THREE from 'three';
import { buildModel, MODEL_IDS } from './models/index.js';
import { createVisualState } from './replay.js';
import { AIRCRAFT } from '../flight/aircraft-configs.js';

/** Body-frame AABB of the skinned vertices bound to one bone. */
function boneVertexBox(model, boneName) {
  const mesh = model.body;
  model.group.updateMatrixWorld(true);
  mesh.skeleton.update();
  const bi = mesh.skeleton.bones.indexOf(model.bones[boneName]);
  const si = mesh.geometry.attributes.skinIndex;
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < si.count; i++) {
    if (si.getX(i) !== bi) continue;
    mesh.getVertexPosition(i, v);
    v.applyMatrix4(mesh.matrixWorld); // group is the root: world == body frame
    box.expandByPoint(v);
  }
  return box;
}

function restState(config, overrides = {}) {
  const vs = createVisualState(config.gear.wheels.length);
  vs.gearCompression = config.gear.wheels.map((w) => w.staticCompression);
  return Object.assign(vs, overrides);
}

describe.each(MODEL_IDS)('model %s', (id) => {
  const config = AIRCRAFT[id];
  const model = buildModel(id, { config });

  it('puts every wheel bottom exactly on the config wheel at rest (y = -gearHeight)', () => {
    model.animate(restState(config), 0);
    for (const gw of model.gear.wheels) {
      const cfg = config.gear.wheels[gw.i];
      const b = boneVertexBox(model, gw.bone);
      const c = b.getCenter(new THREE.Vector3());
      expect(b.min.y, `${id} wheel ${gw.i} bottom`).toBeCloseTo(-config.gearHeight, 1);
      expect(Math.abs(b.min.y + config.gearHeight), `${id} wheel ${gw.i} bottom`).toBeLessThan(0.02);
      expect(Math.abs(c.x - cfg.x), `${id} wheel ${gw.i} x`).toBeLessThan(0.05);
      expect(Math.abs(c.z - cfg.z), `${id} wheel ${gw.i} z`).toBeLessThan(0.05);
    }
  });

  it('extends the struts when unloaded (wheel drops by the static compression)', () => {
    model.animate(restState(config, { gearCompression: config.gear.wheels.map(() => 0), onGround: false }), 0);
    for (const gw of model.gear.wheels) {
      const cfg = config.gear.wheels[gw.i];
      const b = boneVertexBox(model, gw.bone);
      expect(Math.abs(b.min.y - cfg.y), `${id} wheel ${gw.i} extended`).toBeLessThan(0.03);
    }
  });

  if (config.retractableGear) {
    it('retracts the gear into the airframe', () => {
      model.animate(restState(config, { gearPosition: 0, onGround: false, gearCompression: config.gear.wheels.map(() => 0) }), 0);
      for (const gw of model.gear.wheels) {
        const cfg = config.gear.wheels[gw.i];
        const b = boneVertexBox(model, gw.bone);
        const c = b.getCenter(new THREE.Vector3());
        expect(b.min.y, `${id} wheel ${gw.i} retracted`).toBeGreaterThan(-config.gearHeight + 0.6);
        // real retraction directions: nose gears fold forward; 737 mains inboard, Hornet mains aft
        if (gw.role === 'nose') expect(c.z, `${id} nose gear folds forward`).toBeLessThan(cfg.z - 0.5);
        else if (id === 'b737') expect(Math.abs(c.x), 'b737 mains fold inboard').toBeLessThan(Math.abs(cfg.x) - 0.8);
        else expect(c.z, 'fa18 mains fold aft').toBeGreaterThan(cfg.z + 0.4);
      }
      model.animate(restState(config), 0);
    });
  }

  it('matches the real dimensions and stays inside the triangle budget', () => {
    // rest-pose skin geometry only (the afterburner plume / prop disc are separate meshes)
    const box = new THREE.Box3().setFromBufferAttribute(model.body.geometry.attributes.position).translate(model.group.position);
    const size = box.getSize(new THREE.Vector3());
    expect(size.z).toBeGreaterThan(config.length * 0.97);
    expect(size.z).toBeLessThan(config.length * 1.04);
    expect(size.x).toBeGreaterThan(config.wingspan * 0.95);
    expect(size.x).toBeLessThan(config.wingspan * 1.05);
    expect(model.body.geometry.index.count / 3).toBeLessThan(60000);
  });

  it('exposes body-frame info, lights and anchors near the airframe', () => {
    const r = model.info.radius;
    expect(model.info.cockpitEye).toHaveLength(3);
    expect(Math.hypot(...model.info.cockpitEye)).toBeLessThan(r);
    expect(model.lights.some((l) => l.type === 'landing')).toBe(true);
    expect(model.lights.some((l) => l.type === 'nav')).toBe(true);
    for (const l of model.lights) expect(Math.hypot(...l.pos)).toBeLessThan(r * 1.2);
    expect(model.anchors.wingtipL[0]).toBeLessThan(-config.wingspan * 0.4);
    expect(model.anchors.wingtipR[0]).toBeGreaterThan(config.wingspan * 0.4);
    expect(model.anchors.exhausts.length).toBeGreaterThan(0);
  });

  it('animates control surfaces without NaNs', () => {
    const vs = restState(config, { surfaces: { elevator: 1, aileron: -1, rudder: 0.5 }, flapsAngle: config.flapDetents.at(-1), speedbrake: 1, engineRpm: 1, afterburner: 1 });
    model.animate(vs, 0.1);
    for (const b of Object.values(model.bones)) {
      expect(Number.isFinite(b.quaternion.x + b.quaternion.w + b.position.x)).toBe(true);
    }
  });
});

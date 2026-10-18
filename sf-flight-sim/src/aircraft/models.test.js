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

  if (id === 'b737') {
    it('fans: smooth blade normals, a hub disc facing the intake, both engines turning the same way', () => {
      const mesh = model.body;
      const g = mesh.geometry;
      const pos = g.attributes.position;
      const nrm = g.attributes.normal;
      const si = g.attributes.skinIndex;
      const idx = g.index.array;
      const a = new THREE.Vector3();
      const b = new THREE.Vector3();
      const c = new THREE.Vector3();
      const fn = new THREE.Vector3();
      const vn = new THREE.Vector3();
      for (const bone of ['fanR', 'fanL']) {
        const bi = mesh.skeleton.bones.indexOf(model.bones[bone]);
        let tris = 0;
        let bad = 0;
        let hubFwd = 0;
        let hubAft = 0;
        for (let i = 0; i < idx.length; i += 3) {
          if (si.getX(idx[i]) !== bi) continue;
          a.fromBufferAttribute(pos, idx[i]);
          b.fromBufferAttribute(pos, idx[i + 1]);
          c.fromBufferAttribute(pos, idx[i + 2]);
          fn.subVectors(c, b).cross(b.clone().sub(a).negate()).normalize();
          if (Math.abs(a.z - b.z) < 1e-4 && Math.abs(a.z - c.z) < 1e-4 && Math.abs(fn.z) > 0.99 && a.z > 13.9 - model.fit.cgZ) {
            if (fn.z < 0) hubFwd++;
            else hubAft++;
          }
          for (const k of [0, 1, 2]) {
            vn.fromBufferAttribute(nrm, idx[i + k]);
            tris++;
            // vertex normals agree with their faces (no cancelled, noisy normals)
            if (!(Math.abs(vn.length() - 1) < 1e-3) || vn.dot(fn) < 0.5) bad++;
          }
        }
        expect(tris).toBeGreaterThan(500);
        expect(bad / tris, `${bone} noisy normals`).toBeLessThan(0.02);
        expect(hubFwd, `${bone} hub faces the intake`).toBeGreaterThan(16);
        expect(hubAft, `${bone} hub faces the intake`).toBe(0);
      }
      const vs = restState(config, { engineRpm: 0.5 });
      model.animate(vs, 0.37);
      expect(model.bones.fanL.quaternion.angleTo(model.bones.fanR.quaternion)).toBeLessThan(1e-6);
      expect(model.bones.fanR.quaternion.z, 'clockwise seen from behind (−angle about +Z)').toBeLessThan(0);
    });
  }

  if (id === 'fa18') {
    it('keeps the seat, pilot and cockpit details seen through the bubble canopy inside the glass', () => {
      // QA v3: the ejection-seat headrest poked ~0.25 m through the canopy in every exterior view
      model.animate(restState(config), 0);
      const mesh = model.body;
      model.group.updateMatrixWorld(true);
      mesh.skeleton.update();
      const bi = mesh.skeleton.bones.indexOf(model.bones.extCockpit);
      const si = mesh.geometry.attributes.skinIndex;
      const { z0, z1, section } = model.canopy;
      const sec = {};
      const v = new THREE.Vector3();
      let checked = 0;
      let worst = Infinity;
      for (let i = 0; i < si.count; i++) {
        if (si.getX(i) !== bi) continue;
        mesh.getVertexPosition(i, v);
        v.applyMatrix4(mesh.matrixWorld);
        const d = model.fit.toDesign([v.x, v.y, v.z]); // body -> design frame
        const [x, y, z] = d;
        section(Math.min(Math.max(z, z0), z1), sec);
        if (y <= sec.cy + 0.02) continue; // below the sill: inside the fuselage
        expect(z, 'above the sill only under the canopy').toBeGreaterThan(z0);
        expect(z).toBeLessThan(z1);
        // clearance to the glass: ≥ 5 cm for everything standing up into the bubble (headbox,
        // seat beams, helmet), ≥ 1.5 cm for the consoles / coaming along the sills and windscreen
        const m = y > sec.cy + 0.3 ? 0.05 : 0.015;
        const n = sec.n;
        const f = Math.abs(x / (sec.w - m)) ** n + Math.abs((y - sec.cy) / (sec.hTop - m)) ** n;
        worst = Math.min(worst, 1 - f);
        expect(f, `vertex (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}) inside the canopy`).toBeLessThan(1);
        checked++;
      }
      expect(checked, 'seat + pilot vertices above the sill').toBeGreaterThan(200);
      expect(worst).toBeGreaterThan(0);
    });
  }

  it('custom shaders (prop disc, afterburner) take the env-owned fog by reference', () => {
    const fogUniforms = { envFog: { value: { enabled: 1 } } };
    const m = buildModel(id, { config, fogUniforms });
    const custom = [];
    m.group.traverse((o) => o.material?.isShaderMaterial && custom.push(o.material));
    if (id !== 'b737') expect(custom.length, `${id} has a custom shader`).toBeGreaterThan(0);
    for (const mat of custom) {
      expect(mat.fog, mat.name).toBe(true);
      expect(mat.vertexShader).toContain('#include <fog_vertex>');
      expect(mat.fragmentShader).toContain('#include <fog_fragment>');
      expect(mat.uniforms.envFog, `${mat.name} shares env's uniform object`).toBe(fogUniforms.envFog);
      expect(mat.uniforms.fogColor).toBeTruthy();
      if (mat.blending === THREE.AdditiveBlending) {
        expect(mat.defines?.ENV_FOG_ADDITIVE).toBeDefined();
        // without env, plain fog only dims an additive glow (QA v3 r2: solid fog-coloured plume)
        expect(mat.fragmentShader).toContain('#ifdef ENV_FOG_PARS');
        expect(mat.fragmentShader).toContain('gl_FragColor.rgb *= 1.0 - smoothstep( fogNear, fogFar, vFogDepth )');
      }
    }
    m.dispose();
  });

  it('animates control surfaces without NaNs', () => {
    const vs = restState(config, { surfaces: { elevator: 1, aileron: -1, rudder: 0.5 }, flapsAngle: config.flapDetents.at(-1), speedbrake: 1, engineRpm: 1, afterburner: 1 });
    model.animate(vs, 0.1);
    for (const b of Object.values(model.bones)) {
      expect(Number.isFinite(b.quaternion.x + b.quaternion.w + b.position.x)).toBe(true);
    }
  });
});

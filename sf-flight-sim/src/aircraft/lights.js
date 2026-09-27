// Aircraft external lights: nav (red left / green right / white tail, directional per FAR 23.1385
// sectors), double-flash white strobes, rotating red beacons and landing lights.
// Sprites: one instanced billboard mesh parented to the model (1 draw call).
// Landing light: ONE SpotLight shared by all aircraft (never added/removed after init, so no
// shader recompiles) + an additive beam cone mesh per model.
import * as THREE from 'three';
import { createBillboardGeometry, createBillboardMaterial, getGlowTexture } from './billboard.js';

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _c = new THREE.Color();

export class AircraftLights {
  /**
   * @param {object} model model from models/index.js (info.lights, info.landingLights, radius)
   */
  constructor(model) {
    this.model = model;
    this.defs = model.info.lights.map((d) => ({ ...d, color: new THREE.Color(d.color) }));
    const n = this.defs.length;
    this.geometry = createBillboardGeometry(n);
    this.material = createBillboardMaterial({ map: getGlowTexture(), blending: 'additive', minAngle: 0.0022 });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'aircraft-lights';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.geometry.instanceCount = n;
    const P = this.geometry.attributes.iPos.array;
    this.defs.forEach((d, i) => {
      P[i * 3] = d.pos.x;
      P[i * 3 + 1] = d.pos.y;
      P[i * 3 + 2] = d.pos.z;
    });
    this.geometry.attributes.iPos.needsUpdate = true;
    model.group.add(this.mesh);
    // size scale by aircraft class
    this.scale = THREE.MathUtils.clamp(model.info.span / 12, 0.8, 2.2);

    // landing beam cone(s)
    const ll = model.info.landingLights || [];
    this.beams = [];
    if (ll.length) {
      const len = 30 + 25 * this.scale;
      const cone = new THREE.CylinderGeometry(0.12, len * Math.tan(0.14), len, 20, 1, true);
      cone.translate(0, -len / 2, 0);
      cone.rotateX(Math.PI / 2); // narrow end at the lamp (origin), opening along -Z
      // uv.y runs along the length (1 at the lamp, 0 at the far end) -> gradient texture
      const beamMat = new THREE.MeshBasicMaterial({
        map: getBeamTexture(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        opacity: 0,
        fog: true,
        color: 0xfff1d6,
      });
      // soft volumetric look: fade where the cone surface is seen edge-on (silhouette)
      beamMat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vBeamN;\nvarying vec3 vBeamV;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvBeamN = normalize( normalMatrix * normal );\nvBeamV = -mvPosition.xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vBeamN;\nvarying vec3 vBeamV;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nfloat beamF = abs( dot( normalize( vBeamN ), normalize( vBeamV ) ) );\ndiffuseColor.a *= beamF * beamF;');
      };
      beamMat.customProgramCacheKey = () => 'landing-beam';
      this.beamMaterial = beamMat;
      this.beamGeometry = cone;
      for (const l of ll) {
        const m = new THREE.Mesh(cone, beamMat);
        m.position.copy(l.pos);
        m.quaternion.setFromUnitVectors(_v.set(0, 0, -1), l.dir);
        m.renderOrder = 4;
        m.frustumCulled = false;
        m.visible = false;
        model.group.add(m);
        this.beams.push({ mesh: m, def: l });
      }
    }
  }

  /**
   * @param {number} t      running time (s)
   * @param {object} state  flight state
   * @param {THREE.Camera} camera
   * @param {number} dark   0 = bright day, 1 = night
   */
  update(t, state, camera, dark) {
    const g = this.geometry;
    const S = g.attributes.iSize.array;
    const C = g.attributes.iColor.array;
    const alive = !state.crashed;
    const engineOn = (state.engineRpm ?? 0) > 0.05;
    const airborne = !state.onGround;
    const strobesOn = alive && (airborne || state.lightsOn);
    const landingOn = alive && !!state.lightsOn;
    const gearOk = (state.gearPosition ?? 1) > 0.9;
    // camera position in model space -> view direction per light
    this.model.group.updateWorldMatrix(true, false);
    _m.copy(this.model.group.matrixWorld).invert();
    const camLocal = _v2.copy(camera.position).applyMatrix4(_m);
    const dayDim = 0.3 + 0.7 * dark;
    const sc = this.scale;
    this.defs.forEach((d, i) => {
      let k = 0;
      let size = 0.3 * sc;
      const toCam = _v.copy(camLocal).sub(d.pos);
      const dist = toCam.length();
      toCam.multiplyScalar(1 / (dist || 1));
      const az = (Math.atan2(-toCam.x, -toCam.z) * 180) / Math.PI; // + = left of the nose
      if (d.kind === 'nav') {
        if (!alive) k = 0;
        else if (d.side === 'left') k = sector(az, -4, 110);
        else if (d.side === 'right') k = sector(-az, -4, 110);
        else k = Math.abs(az) > 105 ? Math.min(1, (Math.abs(az) - 105) / 8) : 0;
        k *= dayDim;
        size = (0.45 + 0.55 * dark) * sc;
      } else if (d.kind === 'strobe') {
        if (strobesOn) {
          const ph = (t + (d.phase || 0) * 1.2) % 1.2;
          k = ph < 0.05 ? 1 : ph > 0.13 && ph < 0.17 ? 0.9 : 0;
        }
        size = 1.3 * sc * (0.5 + 0.5 * dark);
        k *= 0.5 + 0.5 * dark;
      } else if (d.kind === 'beacon') {
        if (alive && engineOn) {
          const ph = (t * 1.0 + (d.phase || 0)) % 1;
          k = Math.pow(Math.max(0, Math.sin(ph * Math.PI * 2)), 10);
        }
        size = 0.8 * sc;
        k *= 0.35 + 0.65 * dark;
      } else if (d.kind === 'landing') {
        if (landingOn && (!d.gear || gearOk)) {
          // bright only when looking into the beam
          const ld = this.model.info.landingLights?.[0]?.dir;
          const facing = ld ? Math.max(0, toCam.dot(ld)) : 1;
          k = 0.12 + 0.88 * Math.pow(facing, 6);
        }
        size = 1.2 * sc * (0.6 + 0.4 * dark);
      }
      S[i] = size;
      C[i * 4] = d.color.r * k;
      C[i * 4 + 1] = d.color.g * k;
      C[i * 4 + 2] = d.color.b * k;
      C[i * 4 + 3] = k > 0 ? 1 : 0;
    });
    g.attributes.iSize.needsUpdate = true;
    g.attributes.iColor.needsUpdate = true;
    // beams
    const beamOn = landingOn;
    for (const b of this.beams) {
      const vis = beamOn && (!b.def.gear || gearOk);
      b.mesh.visible = vis && dark > 0.02;
    }
    if (this.beamMaterial) this.beamMaterial.opacity = 0.12 * dark;
    return landingOn;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    for (const b of this.beams) b.mesh.removeFromParent();
    this.beamGeometry?.dispose();
    this.beamMaterial?.dispose();
  }
}

function sector(az, a0, a1) {
  if (az < a0 - 6 || az > a1 + 8) return 0;
  if (az < a0) return (az - (a0 - 6)) / 6;
  if (az > a1) return 1 - (az - a1) / 8;
  return 1;
}

let beamTex = null;
function getBeamTexture() {
  if (beamTex) return beamTex;
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 128);
  // canvas top (v=1 with flipY) = near the lamp
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 8, 128);
  beamTex = new THREE.CanvasTexture(c);
  return beamTex;
}

/** The one shared landing-light SpotLight (created by the aircraft system at init). */
export function createLandingSpot() {
  const spot = new THREE.SpotLight(0xfff1dc, 0, 1500, 0.2, 0.55, 2);
  spot.name = 'aircraft-landing-light';
  spot.castShadow = false;
  return spot;
}

/** Place the shared spot at the model's landing lights (world space). */
export function updateLandingSpot(spot, model, on, dark) {
  const ll = model?.info.landingLights;
  if (!ll?.length || !on) {
    spot.intensity = 0;
    return;
  }
  const g = model.group;
  _v.set(0, 0, 0);
  for (const l of ll) _v.add(l.pos);
  _v.multiplyScalar(1 / ll.length);
  spot.position.copy(_v).applyMatrix4(g.matrixWorld);
  g.getWorldQuaternion(_q);
  _v2.copy(ll[0].dir).applyQuaternion(_q);
  spot.target.position.copy(spot.position).addScaledVector(_v2, 100);
  spot.target.updateMatrixWorld();
  const base = model.info.span > 25 ? 26000 : 11000;
  spot.intensity = base * (0.25 + 0.75 * dark);
}

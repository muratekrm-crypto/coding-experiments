// F/A-18E cockpit: HUD combiner with live conformal symbology, two DDIs + UFCD, glareshield,
// ejection seat, centre stick (controls.pitch/roll), throttles (controls.throttle), side consoles,
// Blue Angels pilot (external view only). Eye def.geometry.eye = [0, 1.05, -5.55].
import * as THREE from 'three';
import { mergeGeoms, roundedBox, cylinder, ellipsoid, tube, box } from '../models/core/geom.js';
import { glassMaterial } from '../models/core/materials.js';
import { GaugeScheduler } from './gauges.js';
import { HUD, DDIEngine, DDIStatus } from './hud.js';

export function createF18Cockpit(def, engine) {
  const group = new THREE.Group(); group.name = 'cockpit-f18';
  const eye = def.geometry.eye;
  const M = {
    panel: new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.75, metalness: 0.1 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.65 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x3b3a2c, roughness: 0.9 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xd9a31c, roughness: 0.5 }),
    suit: new THREE.MeshStandardMaterial({ color: 0x1d3563, roughness: 0.85 }),
    helmet: new THREE.MeshPhysicalMaterial({ color: 0xd8a820, roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }),
    visor: new THREE.MeshPhysicalMaterial({ color: 0x0a0a0c, roughness: 0.05, metalness: 0.6, clearcoat: 1 }),
    mask: new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.6 }),
  };
  const add = (geo, mat, name, parent = group) => { const m = new THREE.Mesh(geo, mat); m.name = name || ''; m.receiveShadow = true; parent.add(m); return m; };
  const zP = -6.2;
  // instrument panel + glareshield + HUD body
  add(mergeGeoms([box([0, 0.66, zP - 0.03], [0.78, 0.42, 0.05]), roundedBox([0, 0.89, zP + 0.02], [0.66, 0.05, 0.2], 4, 4),
    box([0, 0.94, zP + 0.02], [0.2, 0.07, 0.16])]), M.panel, 'panel');
  add(mergeGeoms([box([-0.34, 0.5, -5.5], [0.14, 0.12, 1.3]), box([0.34, 0.5, -5.5], [0.14, 0.12, 1.3]), box([0, 0.3, -5.85], [0.3, 0.3, 0.6])]), M.dark, 'consoles');
  // displays
  const hudD = 0.53, hudW = 0.2, pxPerRad = hudD * (512 / hudW);
  const hud = new HUD(pxPerRad), ddiL = new DDIEngine(), ddiR = new DDIStatus();
  const hudMat = new THREE.MeshBasicMaterial({ map: hud.tex, color: new THREE.Color(0.25, 1.6, 0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const hudGeo = new THREE.PlaneGeometry(hudW, hudW); hudGeo.translate(eye[0], eye[1] - 0.008, eye[2] - hudD);
  const hudMesh = add(hudGeo, hudMat, 'hud'); hudMesh.renderOrder = 8;
  const comb = new THREE.PlaneGeometry(hudW * 1.05, hudW * 1.02); comb.translate(eye[0], eye[1] - 0.01, eye[2] - hudD - 0.002);
  add(comb, glassMaterial({ color: 0x1a2a22, opacity: 0.06, env: 0.5 }), 'combiner');
  const dispMats = [];
  for (const [d, x, y, s] of [[ddiL, -0.2, 0.66, 0.15], [ddiR, 0.2, 0.66, 0.15]]) {
    const g = new THREE.PlaneGeometry(s, s); g.translate(x, y, zP + 0.001);
    const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: d.tex, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.2 });
    dispMats.push(m); add(g, m, 'ddi');
  }
  const sched = new GaugeScheduler([hud, ddiL, ddiR], 2);
  // stick + throttles
  const stick = new THREE.Group(); stick.position.set(0, 0.42, -5.72);
  add(mergeGeoms([cylinder([0, 0, 0], [0, 0.22, 0.03], 0.014, 0.014, 8), roundedBox([0, 0.26, 0.035], [0.045, 0.1, 0.05], 4, 4)]), M.dark, 'stick', stick);
  group.add(stick);
  const thr = new THREE.Group(); thr.position.set(-0.32, 0.56, -5.6);
  add(mergeGeoms([box([0, 0.05, 0], [0.02, 0.1, 0.02]), roundedBox([0, 0.11, 0], [0.06, 0.05, 0.07], 4, 4)]), M.dark, 'throttle', thr);
  group.add(thr);
  // ejection seat
  add(mergeGeoms([roundedBox([0, 0.5, -5.15], [0.48, 0.12, 0.5], 4, 4), roundedBox([0, 0.95, -4.92], [0.46, 0.85, 0.14], 4, 4)]), M.seat, 'seat');
  add(mergeGeoms([roundedBox([0, 1.42, -4.9], [0.36, 0.2, 0.2], 4, 4), tube([[-0.2, 0.58, -5.4], [-0.21, 0.62, -5.5]], 0.015, { segs: 6 }), tube([[0.2, 0.58, -5.4], [0.21, 0.62, -5.5]], 0.015, { segs: 6 })]), M.yellow, 'seat-hw');
  // pilot (external view only)
  const pilot = new THREE.Group(); pilot.name = 'pilot';
  const P = (geo, m) => { const mesh = add(geo, m, 'pilot', pilot); mesh.castShadow = true; };
  P(ellipsoid([0, 1.1, -5.45], [0.13, 0.15, 0.15], 16, 12), M.helmet);
  P(ellipsoid([0, 1.07, -5.57], [0.1, 0.06, 0.05], 12, 8), M.visor);
  P(mergeGeoms([ellipsoid([0, 0.98, -5.6], [0.05, 0.05, 0.05], 10, 8), tube([[0.03, 0.97, -5.6], [0.12, 0.9, -5.45], [0.16, 0.8, -5.3]], 0.012, { segs: 6 })]), M.mask);
  const torso = roundedBox([0, 0.78, -5.1], [0.42, 0.5, 0.24], 3, 5);
  P(mergeGeoms([torso, tube([[-0.22, 0.95, -5.12], [-0.25, 0.72, -5.3], [-0.3, 0.64, -5.55]], 0.045, { segs: 8 }), tube([[0.22, 0.95, -5.12], [0.18, 0.7, -5.35], [0.03, 0.66, -5.72]], 0.045, { segs: 8 }),
    tube([[-0.1, 0.52, -5.25], [-0.1, 0.55, -5.7], [-0.12, 0.3, -6.0]], 0.06, { segs: 8 }), tube([[0.1, 0.52, -5.25], [0.1, 0.55, -5.7], [0.12, 0.3, -6.0]], 0.06, { segs: 8 })]), M.suit);
  group.add(pilot);

  let view = 'external';
  const camPos = new THREE.Vector3(), myPos = new THREE.Vector3();
  return {
    group,
    setView(mode) { view = mode; pilot.visible = mode !== 'cockpit'; },
    update(state, dt, t) {
      if (view !== 'cockpit' && engine?.camera) {
        group.getWorldPosition(myPos); camPos.setFromMatrixPosition(engine.camera.matrixWorld);
        group.visible = camPos.distanceToSquared(myPos) < 60 * 60;
        if (!group.visible) return;
      } else group.visible = true;
      const c = state.controls || {};
      const p = Number.isFinite(c.pitch) ? c.pitch : 0, r = Number.isFinite(c.roll) ? c.roll : 0;
      stick.rotation.x = p * 0.3; stick.rotation.z = -r * 0.3;
      thr.rotation.x = -0.4 + (Number.isFinite(c.throttle) ? c.throttle : 0) * 0.8;
      sched.update({ ...state, time: t }, dt, view === 'cockpit');
      hudMesh.visible = view === 'cockpit' || true;
      const night = engine?.env?.nightFactor ?? 0;
      hudMat.color.setRGB(0.25, 1.6, 0.55).multiplyScalar(1 - 0.7 * night);
      for (const m of dispMats) m.emissiveIntensity = 1.0 - 0.7 * night;
    },
    dispose() {
      group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (!Object.values(M).includes(o.material)) o.material.dispose?.(); } });
      for (const m of Object.values(M)) m.dispose();
      for (const d of [hud, ddiL, ddiR]) d.tex.dispose();
      group.removeFromParent();
    },
  };
}

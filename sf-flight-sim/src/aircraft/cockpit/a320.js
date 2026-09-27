// A320neo cockpit: main panel with live PFD/ND (both sides), E/WD + SD, glareshield with FCU,
// pedestal (thrust levers following controls.throttle, MCDUs), sidesticks following
// controls.pitch/roll, overhead panel, pilot seats. Eye def.geometry.eye = [-0.55, 0.62, -15.30].
import * as THREE from 'three';
import { mergeGeoms, roundedBox, cylinder, ellipsoid, box } from '../models/core/geom.js';
import { GaugeScheduler } from './gauges.js';
import { PFD, ND, EWD, SD, paintMCDU, paintFCU, paintOverhead } from './displays.js';

export function createA320Cockpit(def, engine) {
  const group = new THREE.Group(); group.name = 'cockpit-a320';
  const M = {
    panel: new THREE.MeshStandardMaterial({ color: 0x55616c, roughness: 0.7, metalness: 0.05 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c1f23, roughness: 0.6, metalness: 0.1 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x2f353d, roughness: 0.9 }),
    stick: new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.5 }),
    lever: new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.35, metalness: 0.6 }),
  };
  const add = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name || ''; m.receiveShadow = true; group.add(m); return m; };
  const tilt = new THREE.Matrix4().makeRotationX(-0.2);
  const placeOnPanel = (geo, x, y, zOff = 0) => { geo.applyMatrix4(tilt); geo.translate(x, y, -16.0 + zOff + (y - 0.12) * 0.2); return geo; };

  // main panel (tilted back), glareshield, FCU
  const panel = placeOnPanel(new THREE.BoxGeometry(2.25, 0.56, 0.06), 0, 0.12, -0.03);
  add(panel, M.panel, 'panel');
  const structure = [
    roundedBox([0, 0.43, -15.98], [2.2, 0.06, 0.26], 4, 5),                  // glareshield
    box([0, -0.43, -15.35], [0.56, 0.36, 1.2]),                              // pedestal body
    box([-1.18, -0.42, -15.3], [0.36, 0.34, 1.3]), box([1.18, -0.42, -15.3], [0.36, 0.34, 1.3]), // side consoles
  ];
  add(mergeGeoms(structure), M.dark, 'structure');
  const fcuTex = paintFCU();
  const fcu = new THREE.PlaneGeometry(0.9, 0.11); fcu.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.55)); fcu.translate(0, 0.462, -15.86);
  add(fcu, new THREE.MeshStandardMaterial({ map: fcuTex, roughness: 0.6, emissiveMap: fcuTex, emissive: 0xffffff, emissiveIntensity: 0.15 }), 'fcu');
  const ohTex = paintOverhead();
  const oh = new THREE.PlaneGeometry(1.1, 0.95); oh.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2 + 0.35)); oh.translate(0, 1.33, -15.05);
  add(oh, new THREE.MeshStandardMaterial({ map: ohTex, roughness: 0.7, side: THREE.DoubleSide }), 'overhead');

  // displays
  const disp = [
    ['pfdC', new PFD(), -0.745, 0.2], ['ndC', new ND(), -0.475, 0.2], ['ewd', new EWD(def), 0, 0.2],
    ['ndF', new ND(), 0.475, 0.2], ['pfdF', new PFD(), 0.745, 0.2],
  ];
  const sd = new SD();
  const dispMats = [];
  const bezels = [];
  for (const [name, d, x, y] of disp) {
    const g = placeOnPanel(new THREE.PlaneGeometry(0.185, 0.185), x, y, 0.002);
    const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: d.tex, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.18, metalness: 0 });
    dispMats.push(m); add(g, m, name);
    bezels.push(placeOnPanel(new THREE.BoxGeometry(0.215, 0.215, 0.012), x, y, -0.011));
  }
  {
    const g = new THREE.PlaneGeometry(0.185, 0.185); g.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.75)); g.translate(0, -0.2, -15.92);
    const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: sd.tex, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.18 });
    dispMats.push(m); add(g, m, 'sd');
  }
  add(mergeGeoms(bezels), M.dark, 'bezels');
  // MCDUs on the pedestal
  const mcdu = paintMCDU();
  for (const x of [-0.14, 0.14]) {
    const g = new THREE.PlaneGeometry(0.1, 0.09); g.applyMatrix4(new THREE.Matrix4().makeRotationX(-1.2)); g.translate(x, -0.235, -15.62);
    const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: mcdu.tex, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.3 });
    dispMats.push(m); add(g, m, 'mcdu');
  }
  const sched = new GaugeScheduler([...disp.map((d) => d[1]), sd], 2);

  // thrust levers
  const levers = [];
  for (const x of [-0.07, 0.07]) {
    const lv = new THREE.Group(); lv.position.set(x, -0.25, -15.35);
    lv.add(new THREE.Mesh(mergeGeoms([cylinder([0, 0, 0], [0, 0.16, 0], 0.01, 0.01, 8), roundedBox([0, 0.17, 0], [0.05, 0.03, 0.035], 3, 3)]), M.lever));
    group.add(lv); levers.push(lv);
  }
  // sidesticks
  const sticks = [];
  for (const x of [-1.05, 1.05]) {
    const s = new THREE.Group(); s.position.set(x, -0.25, -15.2);
    s.add(new THREE.Mesh(mergeGeoms([ellipsoid([0, 0.01, 0], [0.035, 0.02, 0.035], 10, 6), cylinder([0, 0, 0], [0, 0.08, 0.0], 0.012, 0.012, 8),
      ellipsoid([0, 0.12, 0.005], [0.022, 0.05, 0.026], 12, 8)]), M.stick));
    group.add(s); sticks.push(s);
  }
  // seats
  const seats = [];
  for (const x of [-0.55, 0.55]) {
    seats.push(roundedBox([x, -0.42, -14.9], [0.5, 0.12, 0.5], 4, 4));
    const b = roundedBox([0, 0.33, 0], [0.5, 0.66, 0.12], 4, 4); b.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.18)); b.translate(x, -0.4, -14.62);
    seats.push(b, roundedBox([x, 0.42, -14.5], [0.28, 0.18, 0.1], 4, 4));
  }
  add(mergeGeoms(seats), M.seat, 'seats');

  let view = 'external';
  const camPos = new THREE.Vector3(), myPos = new THREE.Vector3();
  return {
    group,
    setView(mode) { view = mode; },
    update(state, dt, t) {
      if (view !== 'cockpit' && engine?.camera) {
        group.getWorldPosition(myPos); camPos.setFromMatrixPosition(engine.camera.matrixWorld);
        group.visible = camPos.distanceToSquared(myPos) < 45 * 45;
        if (!group.visible) return;
      } else group.visible = true;
      const c = state.controls || {};
      const th = Number.isFinite(c.throttle) ? c.throttle : 0;
      for (const lv of levers) lv.rotation.x = -0.35 + th * 0.75;
      const p = Number.isFinite(c.pitch) ? c.pitch : 0, r = Number.isFinite(c.roll) ? c.roll : 0;
      for (const s of sticks) { s.rotation.x = p * 0.28; s.rotation.z = -r * 0.28; }
      sched.update({ ...state, time: t }, dt, view === 'cockpit');
      const night = engine?.env?.nightFactor ?? 0;
      for (const m of dispMats) m.emissiveIntensity = 1.1 - 0.75 * night;
    },
    dispose() {
      group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material?.dispose && !Object.values(M).includes(o.material)) o.material.dispose(); } });
      for (const m of Object.values(M)) m.dispose();
      for (const [, d] of disp) d.tex.dispose();
      sd.tex.dispose(); mcdu.tex.dispose(); fcuTex.dispose(); ohTex.dispose();
      group.removeFromParent();
    },
  };
}

// C172 cockpit interior: steam-gauge panel with live six-pack + tach, glareshield, avionics
// stack (texture), yokes driven by controls.pitch/roll, throttle/mixture knobs, seats, pilot figure
// (external view only). Body frame; eye point def.geometry.eye = [-0.30, 0.52, -0.38].

import * as THREE from 'three';
import { mergeGeoms, roundedBox, tube, cylinder, ellipsoid } from '../models/core/geom.js';
import { makeCanvas, FONT, rng } from '../models/core/materials.js';
import { ASI, AI, ALT, VSI, HI, TC, TACH, Cluster, GaugeScheduler } from './gauges.js';

const PANEL = { x0: -0.515, x1: 0.515, y0: -0.3, y1: 0.285, z: -0.915 };

function paintPanel() {
  const W = 1024, H = 584, c = makeCanvas(W, H), g = c.getContext('2d');
  const X = (x) => (x - PANEL.x0) / (PANEL.x1 - PANEL.x0) * W, Y = (y) => (PANEL.y1 - y) / (PANEL.y1 - PANEL.y0) * H;
  const S = W / (PANEL.x1 - PANEL.x0);
  g.fillStyle = '#26282b'; g.fillRect(0, 0, W, H);
  const R = rng(9);
  for (let i = 0; i < 9000; i++) { const v = 30 + R() * 16; g.fillStyle = `rgba(${v},${v + 1},${v + 3},0.35)`; g.fillRect(R() * W, R() * H, 2, 2); }
  // raised flight-instrument overlay
  g.fillStyle = '#303337'; roundRect(g, X(-0.47), Y(0.255), 0.43 * S, 0.33 * S, 14); g.fill();
  g.strokeStyle = '#1a1b1d'; g.lineWidth = 3; g.stroke();
  // avionics stack
  g.fillStyle = '#0c0d0e'; g.fillRect(X(-0.035), Y(0.255), 0.25 * S, 0.53 * S);
  const box = (y, h, lines) => {
    const x0 = X(-0.03), w = 0.24 * S;
    g.fillStyle = '#17181a'; g.fillRect(x0, Y(y), w, h * S); g.strokeStyle = '#2d2f33'; g.lineWidth = 2; g.strokeRect(x0, Y(y), w, h * S);
    g.fillStyle = '#050605'; g.fillRect(x0 + 0.06 * S, Y(y) + 0.012 * S, 0.12 * S, (h - 0.024) * S);
    lines.forEach(([t, col, dx, sz], i) => { g.font = `600 ${sz || 18}px ${FONT}`; g.fillStyle = col; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x0 + (0.066 + (dx || 0)) * S, Y(y) + (0.024 + i * 0.022) * S); });
    for (let k = 0; k < 4; k++) { g.fillStyle = '#3a3c40'; g.beginPath(); g.arc(x0 + 0.03 * S, Y(y) + (0.02 + k * 0.016) * S, 6, 0, 7); g.fill(); g.beginPath(); g.arc(x0 + 0.21 * S, Y(y) + (0.02 + k * 0.016) * S, 6, 0, 7); g.fill(); }
  };
  box(0.245, 0.04, [['COM1  NAV1  COM2  MKR  PA', '#9aa0a8', -0.03, 12]]);
  box(0.2, 0.08, [['118.300 ◂▸ 124.800', '#39e66b', 0, 17], ['NAV 110.50   113.90', '#39e66b', 0, 15], ['GPS  KSFO → KOAK 14.2NM', '#e6a93a', 0, 13]]);
  box(0.115, 0.07, [['COM2 122.800  121.500', '#39e66b', 0, 15], ['NAV2 114.00  116.80', '#39e66b', 0, 15]]);
  box(0.04, 0.045, [['XPDR  1200   ALT', '#e6a93a', 0, 18]]);
  box(-0.01, 0.045, [['AP   HDG   ALT   ARM', '#39e66b', 0, 16]]);
  box(-0.06, 0.05, [['ADF  362   FLT 00:00', '#e6a93a', 0, 15]]);
  // switch row
  const label = (t, x, y, sz = 13, col = '#e9e9e6') => { g.font = `600 ${sz}px ${FONT}`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, X(x), Y(y)); };
  g.fillStyle = '#b3141b'; g.fillRect(X(-0.49), Y(-0.19), 0.05 * S, 0.035 * S);
  label('MASTER', -0.465, -0.2, 11); label('ALT  BAT', -0.465, -0.225, 10);
  const sw = ['AVIONICS', 'BCN', 'LAND', 'TAXI', 'NAV', 'STROBE', 'PITOT'];
  sw.forEach((t, i) => { const x = -0.41 + i * 0.05; g.fillStyle = '#d8d8d4'; g.fillRect(X(x) - 5, Y(-0.175), 10, 0.03 * S); g.fillStyle = '#8b8d90'; g.fillRect(X(x) - 7, Y(-0.178), 14, 6); label(t, x, -0.205, 10); });
  // right side: circuit breakers, hobbs, glovebox
  for (let r = 0; r < 2; r++) for (let k = 0; k < 9; k++) { const x = 0.25 + k * 0.028, y = -0.2 - r * 0.04; g.fillStyle = '#0a0a0a'; g.beginPath(); g.arc(X(x), Y(y), 8, 0, 7); g.fill(); g.fillStyle = '#c9c9c4'; g.beginPath(); g.arc(X(x), Y(y), 4, 0, 7); g.fill(); }
  g.strokeStyle = '#1b1c1e'; g.lineWidth = 3; roundRect(g, X(0.26), Y(0.1), 0.22 * S, 0.14 * S, 10); g.stroke();
  label('NO ACROBATIC MANEUVERS INCLUDING SPINS APPROVED', 0.37, 0.215, 10, '#d8d8d4');
  label('THIS AIRPLANE MUST BE OPERATED IN THE NORMAL CATEGORY', 0.37, 0.195, 9, '#bdbdb8');
  g.fillStyle = '#000'; g.fillRect(X(0.31), Y(0.165), 0.09 * S, 0.03 * S); label('01234.5', 0.355, 0.15, 15, '#fff'); label('HOURS', 0.355, 0.125, 9);
  // fuel selector hint and throttle labels
  label('THROTTLE', -0.03, -0.265, 10); label('MIXTURE', 0.06, -0.265, 10, '#ff6b6b');
  label('FLAPS', 0.19, -0.14, 11); ['0°', '10°', '20°', '30°'].forEach((t, i) => label(t, 0.23, -0.12 - i * 0.022, 9));
  return c;
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

export function createC172Cockpit(def, engine) {
  const group = new THREE.Group();
  group.name = 'cockpit-c172';
  const mats = {
    panel: null,
    dark: new THREE.MeshStandardMaterial({ color: 0x19191b, roughness: 0.75, metalness: 0.05 }),
    bezel: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.45, metalness: 0.3 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x6b6257, roughness: 0.95 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.12, metalness: 1 }),
    red: new THREE.MeshStandardMaterial({ color: 0xb01820, roughness: 0.5 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xc1937a, roughness: 0.7 }),
    shirt: new THREE.MeshStandardMaterial({ color: 0x2d4260, roughness: 0.9 }),
    pants: new THREE.MeshStandardMaterial({ color: 0x3b3a3f, roughness: 0.9 }),
    headset: new THREE.MeshStandardMaterial({ color: 0x1f2124, roughness: 0.5, metalness: 0.2 }),
    glassIn: null,
  };
  const panelTex = new THREE.CanvasTexture(paintPanel());
  panelTex.colorSpace = THREE.SRGBColorSpace; panelTex.anisotropy = 8;
  mats.panel = new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.62, metalness: 0.05, emissiveMap: panelTex, emissive: 0xffffff, emissiveIntensity: 0 });
  const add = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name || ''; m.castShadow = false; m.receiveShadow = true; group.add(m); return m; };

  // panel board + glareshield
  const pw = PANEL.x1 - PANEL.x0, ph = PANEL.y1 - PANEL.y0;
  const board = new THREE.BoxGeometry(pw, ph, 0.05);
  board.translate((PANEL.x0 + PANEL.x1) / 2, (PANEL.y0 + PANEL.y1) / 2, PANEL.z - 0.025);
  add(board, mats.panel, 'panel');
  const glare = mergeGeoms([
    roundedBox([0, 0.305, -0.9], [1.02, 0.055, 0.15], 4, 6),
    roundedBox([0, 0.285, -0.845], [0.98, 0.03, 0.05], 3, 4),
  ]);
  const misc = [glare,
    roundedBox([0, 0.83, -0.5], [0.07, 0.06, 0.07], 4, 4),                     // wet compass
    cylinder([0, 0.93, -0.5], [0, 0.86, -0.5], 0.008, 0.008, 8),
    roundedBox([0, -0.42, -0.72], [0.18, 0.2, 0.3], 4, 4),                      // center pedestal
  ];
  // gauges
  const G = [
    ['asi', new ASI(), -0.395, 0.19], ['ai', new AI(), -0.3, 0.19], ['alt', new ALT(), -0.205, 0.19],
    ['tc', new TC(), -0.395, 0.093], ['hi', new HI(), -0.3, 0.093], ['vsi', new VSI(), -0.205, 0.093],
    ['tach', new TACH(), -0.11, 0.093], ['cluster', new Cluster(), -0.3, -0.03],
  ];
  const gaugeMats = [];
  const bezels = [];
  for (const [name, gg, x, y] of G) {
    const r = name === 'cluster' ? 0.045 : 0.041;
    const geo = name === 'cluster' ? new THREE.PlaneGeometry(r * 2, r * 2) : new THREE.CircleGeometry(r, 40);
    geo.translate(x, y, PANEL.z + 0.004);
    const m = new THREE.MeshStandardMaterial({ map: gg.tex, roughness: 0.35, metalness: 0, emissiveMap: gg.tex, emissive: 0xffffff, emissiveIntensity: 0.02 });
    gaugeMats.push(m);
    add(geo, m, 'gauge-' + name);
    if (name !== 'cluster') { const b = new THREE.RingGeometry(r * 0.985, r * 1.16, 40); b.translate(x, y, PANEL.z + 0.006); bezels.push(b); }
  }
  add(mergeGeoms(bezels), mats.bezel, 'bezels');
  add(mergeGeoms(misc), mats.dark, 'panel-misc');
  const sched = new GaugeScheduler(G.map((x) => x[1]), 3);

  // yokes (pilot + copilot)
  const yokes = [];
  for (const x of [-0.3, 0.3]) {
    const yk = new THREE.Group();
    yk.position.set(x, -0.03, PANEL.z);
    const shaft = new THREE.Mesh(cylinder([0, 0, 0], [0, 0, 0.3], 0.011, 0.011, 10), mats.chrome);
    const handle = new THREE.Mesh(mergeGeoms([
      roundedBox([0, 0, 0.31], [0.07, 0.06, 0.05], 4, 4),
      tube([[-0.02, 0.0, 0.31], [-0.1, -0.005, 0.315], [-0.135, 0.02, 0.32], [-0.14, 0.085, 0.325]], 0.017, { segs: 10, caps: true }),
      tube([[0.02, 0.0, 0.31], [0.1, -0.005, 0.315], [0.135, 0.02, 0.32], [0.14, 0.085, 0.325]], 0.017, { segs: 10, caps: true }),
    ]), mats.dark);
    const col = new THREE.Group(); col.add(shaft, handle);
    yk.add(col);
    group.add(yk);
    yokes.push({ g: yk, col, handle });
  }
  // throttle / mixture
  const thr = new THREE.Group();
  thr.add(new THREE.Mesh(cylinder([0, 0, 0], [0, 0, 0.09], 0.004, 0.004, 8), mats.chrome));
  thr.add(new THREE.Mesh(ellipsoid([0, 0, 0.1], [0.018, 0.018, 0.014], 12, 8), mats.dark));
  thr.position.set(-0.03, -0.24, PANEL.z);
  const mix = new THREE.Group();
  mix.add(new THREE.Mesh(cylinder([0, 0, 0], [0, 0, 0.06], 0.004, 0.004, 8), mats.chrome));
  mix.add(new THREE.Mesh(ellipsoid([0, 0, 0.07], [0.014, 0.014, 0.012], 12, 8), mats.red));
  mix.position.set(0.06, -0.24, PANEL.z);
  group.add(thr, mix);

  // seats
  const seats = [];
  for (const x of [-0.28, 0.28]) {
    seats.push(roundedBox([x, -0.37, -0.28], [0.44, 0.1, 0.46], 4, 5));
    const back = roundedBox([0, 0.3, 0], [0.44, 0.6, 0.1], 4, 5);
    back.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.2)); back.translate(x, -0.33, 0.0);
    seats.push(back);
    seats.push(roundedBox([x, 0.4, 0.07], [0.25, 0.14, 0.08], 4, 4));
  }
  seats.push(roundedBox([0, -0.37, 0.62], [0.95, 0.1, 0.42], 4, 5));
  const rb = roundedBox([0, 0.28, 0], [0.95, 0.56, 0.1], 4, 5); rb.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.22)); rb.translate(0, -0.33, 0.88); seats.push(rb);
  add(mergeGeoms(seats), mats.seat, 'seats');

  // pilot figure (external view only)
  const pilot = new THREE.Group(); pilot.name = 'pilot';
  const P = (geo, m) => { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; pilot.add(mesh); };
  P(ellipsoid([-0.3, 0.52, -0.3], [0.078, 0.1, 0.095], 16, 12), mats.skin);
  P(mergeGeoms([
    tube([[-0.385, 0.5, -0.29], [-0.36, 0.6, -0.3], [-0.3, 0.635, -0.3], [-0.24, 0.6, -0.3], [-0.215, 0.5, -0.29]], 0.012, { segs: 8 }),
    ellipsoid([-0.382, 0.5, -0.29], [0.02, 0.045, 0.04], 10, 8), ellipsoid([-0.218, 0.5, -0.29], [0.02, 0.045, 0.04], 10, 8),
    tube([[-0.37, 0.47, -0.32], [-0.34, 0.45, -0.39], [-0.31, 0.46, -0.405]], 0.004, { segs: 6 }),
  ]), mats.headset);
  const torso = roundedBox([0, 0, 0], [0.38, 0.5, 0.22], 3, 5);
  torso.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.12)); torso.translate(-0.3, 0.16, -0.14);
  P(mergeGeoms([torso,
    tube([[-0.47, 0.34, -0.17], [-0.49, 0.12, -0.3], [-0.44, 0.0, -0.52], [-0.43, 0.03, -0.6]], 0.042, { segs: 8 }),
    tube([[-0.13, 0.34, -0.17], [-0.12, 0.12, -0.32], [-0.17, 0.0, -0.52], [-0.17, 0.03, -0.6]], 0.042, { segs: 8 }),
  ]), mats.shirt);
  P(mergeGeoms([
    tube([[-0.39, -0.28, -0.12], [-0.4, -0.18, -0.55], [-0.4, -0.45, -0.8]], 0.06, { segs: 8 }),
    tube([[-0.21, -0.28, -0.12], [-0.2, -0.18, -0.55], [-0.2, -0.45, -0.8]], 0.06, { segs: 8 }),
    roundedBox([-0.3, -0.27, -0.22], [0.36, 0.14, 0.3], 3, 4),
  ]), mats.pants);
  P(mergeGeoms([ellipsoid([-0.43, 0.035, -0.6], [0.03, 0.035, 0.04], 8, 6), ellipsoid([-0.17, 0.035, -0.6], [0.03, 0.035, 0.04], 8, 6)]), mats.skin);
  group.add(pilot);

  let view = 'external';
  const camPos = new THREE.Vector3(), myPos = new THREE.Vector3();
  return {
    group,
    setView(mode) { view = mode; pilot.visible = mode !== 'cockpit'; },
    update(state, dt, t) {
      const c = state.controls || {};
      const pitch = Number.isFinite(c.pitch) ? c.pitch : 0, roll = Number.isFinite(c.roll) ? c.roll : 0;
      for (const y of yokes) { y.col.position.z = 0.02 + pitch * 0.075; y.col.rotation.z = -roll * 0.75; }
      const th = Number.isFinite(c.throttle) ? c.throttle : 0;
      thr.position.z = PANEL.z + 0.075 * (1 - th);
      // LOD: skip interior when far away in external views
      if (view !== 'cockpit' && engine?.camera) {
        group.getWorldPosition(myPos); camPos.setFromMatrixPosition(engine.camera.matrixWorld);
        group.visible = camPos.distanceToSquared(myPos) < 60 * 60;
        if (!group.visible) return;
      } else group.visible = true;
      sched.update({ ...state, time: t }, dt, view === 'cockpit');
      const night = engine?.env?.nightFactor ?? 0;
      for (const m of gaugeMats) m.emissiveIntensity = 0.015 + 0.25 * night;
      mats.panel.emissiveIntensity = 0.03 * night;
    },
    dispose() {
      group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); } });
      for (const m of Object.values(mats)) m?.dispose?.();
      for (const m of gaugeMats) m.dispose();
      for (const [, gg] of G) gg.tex.dispose();
      panelTex.dispose();
      group.removeFromParent();
    },
  };
}

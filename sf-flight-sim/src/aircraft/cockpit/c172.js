// Cessna 172 cockpit: cabin shell with real window cut-outs (windshield, doors, rear, skylight),
// panel with the classic six-pack + tach + engine gauges + radio stack (animated canvas), glare-
// shield, two yokes that follow the elevator/aileron, seats, compass, throttle/mixture knobs.
import * as THREE from 'three';
import { CockpitBuilder, DisplayCanvas, facePlane, displayMesh, slab, partMesh, setInteriorAmbient } from './common.js';
import { strut, box, ellipsoid, loftGeometry } from '../geom.js';
import { instrumentData, asi, attitude, altimeter, turnCoordinator, headingInd, vsi, tach, miniGauge, radioStack, txt } from './instruments.js';

const PANEL = { z: 1.8, x0: -0.52, x1: 0.52, y0: 1.0, y1: 1.43 };

/**
 * @param {object} model the C172 model (needs model.cabin: { FM, fuseSection, windows() })
 * @param {{renderer?: THREE.WebGLRenderer}} opts
 */
export function buildC172Cockpit(model, { renderer } = {}) {
  const cab = model.cabin;
  const cb = new CockpitBuilder({ size: 2048 });
  const A = cb.atlas;
  const S = {
    panel: cb.swatch('panel', '#2b2e33'),
    glare: cb.swatch('glare', '#1d1f22'),
    seat: cb.swatch('seat', '#5b4d3d'),
    seatDark: cb.swatch('seatDark', '#3f362c'),
    floor: cb.swatch('floor', '#3a3d40'),
    yoke: cb.swatch('yoke', '#1b1c1e'),
    metal: cb.swatch('metal', '#9aa0a6'),
    red: cb.swatch('red', '#a31d1d'),
    black: cb.swatch('black', '#0c0c0d'),
    compass: cb.swatch('compass', '#d9d4c3'),
  };
  // ---- cabin shell (headliner beige-grey, lower walls darker) with the windows cut out
  const shellRect = A.rect(0, 0, 2048, 1024);
  if (A.enabled) {
    const g = A.c;
    const grd = g.createLinearGradient(0, shellRect.py, 0, shellRect.py + shellRect.ph);
    // v = theta / 2π: bottom (0) at the canvas bottom, top (0.5) in the middle
    grd.addColorStop(0, '#4a4844');
    grd.addColorStop(0.3, '#8b867c');
    grd.addColorStop(0.5, '#a39d90');
    grd.addColorStop(0.7, '#8b867c');
    grd.addColorStop(1, '#4a4844');
    g.fillStyle = grd;
    g.fillRect(shellRect.px, shellRect.py, shellRect.pw, shellRect.ph);
  }
  const zs = [];
  for (let z = 1.46; z <= 4.45; z += 0.06) zs.push(z);
  const shell = cb.shell({ zs, section: cab.fuseSection, inset: 0.03, rect: shellRect, radial: 64 });
  const W = cab.windows();
  cb.cutWindow(shell, W.windshield, 9);
  for (const side of [1, -1]) {
    cb.cutWindow(shell, W.door[side], 10, '#2a2826');
    cb.cutWindow(shell, W.rear[side], 8, '#2a2826');
  }
  cb.cutWindow(shell, W.top, 8);

  // ---- firewall: closes the view into the cowl volume through the low windshield corners
  const fwSection = (z, o) => {
    cab.fuseSection(z, o);
    o.hTop -= 0.035;
    o.hBot -= 0.035;
    o.w -= 0.035;
    return o;
  };
  cb.add(loftGeometry({ zs: [1.47, 1.5], section: fwSection, radial: 40, flip: true, capStart: true }), S.glare);

  // ---- panel, glareshield, sub-panel, floor
  const pw = PANEL.x1 - PANEL.x0;
  const ph = PANEL.y1 - PANEL.y0;
  cb.add(slab([0, (PANEL.y0 + PANEL.y1) / 2, PANEL.z - 0.03], [pw + 0.02, ph + 0.02, 0.06], 0.015), S.panel);
  cb.add(slab([0, PANEL.y1 + 0.012, PANEL.z - 0.06], [pw + 0.03, 0.03, 0.16], 0.012), S.glare);
  cb.add(slab([0, PANEL.y1 - 0.004, PANEL.z + 0.012], [pw + 0.03, 0.02, 0.025], 0.008), S.glare);
  cb.add(slab([0, 0.92, PANEL.z - 0.02], [pw * 0.9, 0.16, 0.08], 0.01), S.panel);
  cb.add(box([0, 0.86, 2.6], [1.0, 0.03, 2.2]), S.floor);
  // centre pedestal with the trim wheel
  cb.add(slab([0, 0.93, 1.95], [0.14, 0.16, 0.26], 0.02), S.panel);
  const trim = new THREE.CylinderGeometry(0.06, 0.06, 0.025, 16);
  trim.rotateZ(Math.PI / 2);
  trim.translate(0, 1.0, 2.0);
  cb.add(trim, S.black);
  // throttle (black) and mixture (red) knobs on plungers
  cb.add(strut([-0.02, 1.08, PANEL.z], [-0.02, 1.08, PANEL.z + 0.07], 0.006), S.metal);
  cb.add(ellipsoid([-0.02, 1.08, PANEL.z + 0.08], [0.022, 0.022, 0.016]), S.black);
  cb.add(strut([0.08, 1.08, PANEL.z], [0.08, 1.08, PANEL.z + 0.05], 0.006), S.metal);
  cb.add(ellipsoid([0.08, 1.08, PANEL.z + 0.06], [0.018, 0.018, 0.014]), S.red);
  // compass on the windshield centre strip
  cb.add(slab([0, 1.955, 1.99], [0.065, 0.05, 0.05], 0.012), S.black);
  cb.add(box([0, 1.955, 2.016], [0.045, 0.022, 0.003]), S.compass);
  // seats: two front, one rear bench
  for (const sx of [-0.27, 0.27]) {
    cb.add(slab([sx, 1.06, 2.9], [0.46, 0.12, 0.5], 0.04), S.seat);
    const back = slab([0, 0, 0], [0.46, 0.66, 0.11], 0.05);
    back.rotateX(-0.22);
    back.translate(sx, 1.42, 3.2);
    cb.add(back, S.seat);
    cb.add(slab([sx, 1.83, 3.28], [0.26, 0.15, 0.08], 0.04), S.seatDark);
  }
  cb.add(slab([0, 1.02, 3.8], [0.95, 0.12, 0.45], 0.04), S.seat);
  const rb = slab([0, 0, 0], [0.95, 0.55, 0.1], 0.04);
  rb.rotateX(-0.2);
  rb.translate(0, 1.33, 4.08);
  cb.add(rb, S.seat);
  // door arm rests / handles
  for (const sx of [-1, 1]) cb.add(slab([sx * 0.5, 1.28, 2.7], [0.05, 0.05, 0.4], 0.02), S.seatDark);

  const built = cb.build(renderer, 'c172-cockpit');
  const group = new THREE.Group();
  group.name = 'c172-cockpit';
  group.add(built.mesh);

  // ---- instrument panel face (animated)
  const data = {};
  const D = new DisplayCanvas(1024, 416, (g, Wp, Hp) => paintPanel(g, Wp, Hp, data));
  const panelFace = facePlane([0, (PANEL.y0 + PANEL.y1) / 2, PANEL.z + 0.002], pw, ph, D.uv(0, 0, 1024, 416));
  const displays = displayMesh([panelFace], D, 'c172-panel');
  displays.material.toneMapped = true;
  group.add(displays);

  // ---- yokes
  const yokes = [];
  for (const sx of [-0.27, 0.27]) {
    const pivot = [sx, 1.2, PANEL.z + 0.2];
    const parts = [
      strut([sx, 1.2, PANEL.z - 0.02], [sx, 1.2, PANEL.z + 0.2], 0.012),
      slab([sx, 1.2, PANEL.z + 0.21], [0.07, 0.07, 0.03], 0.02),
      strut([sx - 0.13, 1.21, PANEL.z + 0.215], [sx + 0.13, 1.21, PANEL.z + 0.215], 0.013),
      strut([sx - 0.13, 1.21, PANEL.z + 0.215], [sx - 0.15, 1.31, PANEL.z + 0.2], 0.017),
      strut([sx + 0.13, 1.21, PANEL.z + 0.215], [sx + 0.15, 1.31, PANEL.z + 0.2], 0.017),
    ];
    for (const p of parts) {
      const uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, S.yoke.u, S.yoke.v);
    }
    const m = partMesh(parts, built.material, pivot, 'c172-yoke');
    m.userData.rest = m.position.clone();
    group.add(m);
    yokes.push(m);
  }

  let triangles = built.geometry.index.count / 3;
  for (const y of yokes) triangles += y.geometry.index ? y.geometry.index.count / 3 : 0;

  return {
    group,
    triangles,
    update(vs, dt, ctx) {
      const av = ctx?.aircraftVisual;
      const pose = av?.holder ?? { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
      const liveState = av?.replay?.active ? null : ctx?.aircraft?.state;
      instrumentData(data, vs, pose, liveState, dt);
      D.update(dt);
      setInteriorAmbient(built.material, ctx?.env);
      // the painted panel face is only lit by the post lights at night (gauges stay readable)
      displays.material.color.setScalar(1 - 0.55 * (ctx?.env?.nightFactor ?? 0));
      const el = vs.surfaces?.elevator ?? 0;
      const ai = vs.surfaces?.aileron ?? 0;
      for (const y of yokes) {
        y.position.copy(y.userData.rest);
        y.position.z += el * 0.07;
        y.rotation.z = -ai * 0.75;
      }
    },
    dispose() {
      built.geometry.dispose();
      built.material.dispose();
      built.texture?.dispose();
      displays.geometry.dispose();
      displays.material.dispose();
      D.dispose();
      for (const y of yokes) y.geometry.dispose();
    },
  };
}

/** Panel face: dark grey panel, six-pack in front of the pilot, engine gauges, radios. */
function paintPanel(g, W, H, d) {
  if (d.heading === undefined) return;
  g.fillStyle = '#2b2e33';
  g.fillRect(0, 0, W, H);
  // subtle panel texture + screws
  g.fillStyle = 'rgba(255,255,255,0.03)';
  g.fillRect(0, 0, W, H * 0.06);
  const px = (x) => ((x - PANEL.x0) / (PANEL.x1 - PANEL.x0)) * W;
  const py = (y) => (1 - (y - PANEL.y0) / (PANEL.y1 - PANEL.y0)) * H;
  const r = 0.041 * (W / (PANEL.x1 - PANEL.x0));
  const cols = [-0.415, -0.315, -0.215];
  const top = 1.345;
  const bot = 1.24;
  asi(g, px(cols[0]), py(top), r, d);
  attitude(g, px(cols[1]), py(top), r, d);
  altimeter(g, px(cols[2]), py(top), r, d);
  turnCoordinator(g, px(cols[0]), py(bot), r, d);
  headingInd(g, px(cols[1]), py(bot), r, d);
  vsi(g, px(cols[2]), py(bot), r, d);
  tach(g, px(-0.315), py(1.12), r * 0.92, d);
  miniGauge(g, px(-0.43), py(1.1), r * 0.55, 'FUEL', 0.7);
  miniGauge(g, px(-0.2), py(1.1), r * 0.55, 'OIL', 0.55 + d.rpm * 0.2);
  radioStack(g, px(-0.1), py(1.4), px(0.13) - px(-0.1), py(1.12) - py(1.4));
  // right side: hobbs, engine instruments, glovebox outline
  miniGauge(g, px(0.22), py(1.33), r * 0.6, 'EGT', 0.3 + d.rpm * 0.5);
  miniGauge(g, px(0.32), py(1.33), r * 0.6, 'AMPS', 0.5);
  miniGauge(g, px(0.42), py(1.33), r * 0.6, 'VAC', 0.5);
  g.strokeStyle = '#1b1d20';
  g.lineWidth = 3;
  g.strokeRect(px(0.2), py(1.2), px(0.47) - px(0.2), py(1.05) - py(1.2));
  txt(g, 'CESSNA', px(0.335), py(1.12), H * 0.03, '#6c7076');
  // placards + switches row
  g.fillStyle = '#16171a';
  for (let i = 0; i < 8; i++) g.fillRect(px(-0.47 + i * 0.035), py(1.05) - 6, 10, 18);
  txt(g, 'MASTER', px(-0.45), py(1.03), H * 0.022, '#c9c9c9', 'left');
}

// Boeing 737-800 flight deck: shell with the W1/W2/W3 + eyebrow window cut-outs (thick frames),
// glareshield hood (following the narrowing nose) with the MCP and both EFIS panels, a tilted main
// panel with six display units (PFD / ND / EICAS / lower DU, animated), standby instrument, knee
// panels, the centre pedestal (two CDUs, thrust levers that follow the throttle, flap and speed
// brake levers), the overhead panel, side consoles with tillers, control columns that follow the
// elevator / aileron and the first officer's seat.
import * as THREE from 'three';
import { CockpitBuilder, DisplayCanvas, facePlane, displayMesh, slab, partMesh, setInteriorAmbient, paintSwitchPanel } from './common.js';
import { strut, box, loftGeometry, ellipsoid } from '../geom.js';
import { b737Windows } from '../models/b737.js';
import { instrumentData, pfd, nd, eicas, mcp, efisPanel, cdu, txt } from './instruments.js';

const DEG = Math.PI / 180;
const FLOOR = 3.12;
const PZ = 2.27; // main panel face (at the DU row)
const TILT = 9 * DEG; // panel leans back
const DU = 0.2; // display unit size (8 in)
const DUY = 4.17; // DU row centre
const GS_Y = 4.43; // glareshield top

/**
 * @param {object} model the 737 model
 * @param {{renderer?:THREE.WebGLRenderer, fuseSection:Function, FA:object}} opts
 */
export function buildB737Cockpit(model, { renderer, fuseSection, FA } = {}) {
  const cb = new CockpitBuilder({ size: 2048, regionTop: 768 });
  const A = cb.atlas;
  const S = {
    panel: cb.swatch('panel', '#4a5058'),
    panelDark: cb.swatch('panelDark', '#30353b'),
    glare: cb.swatch('glare', '#17191c'),
    bezel: cb.swatch('bezel', '#121315'),
    pedestal: cb.swatch('pedestal', '#3a4047'),
    lever: cb.swatch('lever', '#c9ccd0'),
    knob: cb.swatch('knob', '#141516'),
    seat: cb.swatch('seat', '#2f3338'),
    sheep: cb.swatch('sheep', '#b8ad97'),
    floor: cb.swatch('floor', '#26292c'),
    yoke: cb.swatch('yoke', '#1e2023'),
    frame: cb.swatch('frame', '#23272b'),
    wall: cb.swatch('wall', '#5d656e'),
    red: cb.swatch('red', '#9b2a24'),
  };
  // half width of the fuselage interior at (z, y)
  const sec = {};
  const halfWidth = (z, y) => {
    fuseSection(z, sec);
    const h = y >= sec.cy ? sec.hTop : sec.hBot;
    const ys = Math.min(Math.abs(y - sec.cy) / h, 0.999);
    const n = y >= sec.cy ? sec.n : sec.nBot ?? sec.n;
    return sec.w * Math.pow(1 - Math.pow(ys, n), 1 / n);
  };

  // ---- shell: Boeing grey-blue lining, darker lower walls, thick window frames
  const shellRect = A.rect(0, 0, 2048, 768);
  const zs = [];
  for (let z = 1.62; z <= 4.75; z += 0.07) zs.push(z);
  if (A.enabled) {
    const g = A.c;
    const grd = g.createLinearGradient(0, shellRect.py, 0, shellRect.py + shellRect.ph);
    // v = theta / 2π: bottom at the canvas bottom, the crown in the middle
    grd.addColorStop(0, '#3b4148');
    grd.addColorStop(0.28, '#5f6770');
    grd.addColorStop(0.5, '#6d757e');
    grd.addColorStop(0.72, '#5f6770');
    grd.addColorStop(1, '#3b4148');
    g.fillStyle = grd;
    g.fillRect(shellRect.px, shellRect.py, shellRect.pw, shellRect.ph);
  }
  const shell = cb.shell({ zs, section: fuseSection, inset: 0.06, rect: shellRect, radial: 72 });
  const WIN = b737Windows(FA);
  for (const side of [1, -1]) for (const w of WIN[side].all) cb.cutWindow(shell, w, 16, '#262a2f');

  // ---- glareshield hood: follows the nose as it narrows forward
  const gzs = [];
  for (let z = 1.98; z <= 2.34; z += 0.04) gzs.push(z);
  const glareSection = (z, o) => Object.assign(o, { cx: 0, cy: GS_Y - 0.035, hTop: 0.035, hBot: 0.035, w: Math.min(halfWidth(z, GS_Y) - 0.03, 1.08), n: 6 });
  cb.add(loftGeometry({ zs: gzs, section: glareSection, radial: 28, capEnd: true, capStart: true }), S.glare);
  // lip under the hood (the MCP / EFIS panels hang from it)
  cb.add(slab([0, GS_Y - 0.075, 2.31], [2.1, 0.09, 0.07], 0.015), S.glare);

  // ---- main panel (tilted back), DU bezels, standby instrument, knee panels
  const panel = slab([0, 0, 0], [2.12, 0.62, 0.06], 0.03);
  panel.rotateX(-TILT);
  panel.translate(0, 4.0, PZ - 0.03 + (DUY - 4.0) * Math.tan(TILT));
  cb.add(panel, S.panel);
  const zAt = (y) => PZ - (y - DUY) * Math.tan(TILT); // panel surface z at height y
  const panelFace = cb.paintRegion(1024, 150, (g, r) => paintSwitchPanel(g, r, { rows: 4, cols: 16, seed: 3, base: '#4a5058', sub: '#454b52', knobs: 0.3, annunciators: 0.2 }));
  cb.face([0, 4.0, zAt(4.0) + 0.002], 2.1, 0.6, panelFace, { tilt: TILT });
  const DUS = [
    [-0.8, DUY], [-0.55, DUY], [0, DUY + 0.02], [0.55, DUY], [0.8, DUY], [0, DUY - 0.235],
  ];
  for (const [x, y] of DUS) {
    const b = slab([0, 0, 0], [DU + 0.04, DU + 0.04, 0.016], 0.008);
    b.rotateX(-TILT);
    b.translate(x, y, zAt(y) + 0.008);
    cb.add(b, S.bezel);
  }
  // knee panels + lower panel below the DUs (dark), down to the floor
  const knee = slab([0, 0, 0], [2.0, 0.42, 0.05], 0.02);
  knee.rotateX(0.35);
  knee.translate(0, 3.5, PZ + 0.02);
  cb.add(knee, S.panelDark);

  // ---- centre pedestal: front face with the CDUs, sloping top with levers + radio panels
  cb.add(slab([0, 3.45, 2.95], [0.5, 0.62, 1.15], 0.03), S.pedestal);
  const pedTop = cb.paintRegion(128, 256, (g, r) => paintSwitchPanel(g, r, { rows: 8, cols: 2, seed: 9, base: '#3a4047', sub: '#343a40', knobs: 0.5 }));
  const pt = facePlane([0, 3.765, 3.05], 0.46, 0.92, pedTop, { tilt: Math.PI / 2 });
  cb.add(pt);
  // forward pedestal slope where the CDUs sit
  const fwdPed = slab([0, 0, 0], [0.5, 0.36, 0.08], 0.02);
  fwdPed.rotateX(-0.75);
  fwdPed.translate(0, 3.7, 2.45);
  cb.add(fwdPed, S.pedestal);

  // ---- overhead panel (sloping up and aft) + painted switch faces
  const ohY0 = 4.93;
  const ohY1 = 5.2;
  const ohZ0 = 2.78;
  const ohZ1 = 3.95;
  const ohTilt = Math.atan2(ohY1 - ohY0, ohZ1 - ohZ0);
  const ohLen = Math.hypot(ohY1 - ohY0, ohZ1 - ohZ0);
  const oh = slab([0, 0, 0], [0.9, ohLen, 0.07], 0.02);
  oh.rotateX(-Math.PI / 2 - ohTilt);
  oh.translate(0, (ohY0 + ohY1) / 2 + 0.035, (ohZ0 + ohZ1) / 2);
  cb.add(oh, S.panelDark);
  const ohFace = cb.paintRegion(256, 256, (g, r) => paintSwitchPanel(g, r, { rows: 12, cols: 6, seed: 17, base: '#3d4249', sub: '#363b41', knobs: 0.25, annunciators: 0.3 }));
  // face looking down at the crew: plane rotated to face -y, leaning with the panel
  const ohf = facePlane([0, 0, 0], 0.86, ohLen * 0.97, ohFace, {});
  ohf.rotateX(Math.PI / 2 - ohTilt);
  ohf.translate(0, (ohY0 + ohY1) / 2 - 0.001, (ohZ0 + ohZ1) / 2);
  cb.add(ohf);

  // ---- side consoles + tillers, floor, seats, rear bulkhead
  const consoleFace = cb.paintRegion(128, 256, (g, r) => paintSwitchPanel(g, r, { rows: 6, cols: 2, seed: 23, base: '#3a4047', sub: '#343a40' }));
  for (const sx of [-1, 1]) {
    cb.add(slab([sx * 1.18, 3.62, 3.25], [0.3, 0.16, 1.5], 0.03), S.panelDark);
    cb.add(facePlane([sx * 1.18, 3.705, 3.25], 0.28, 1.45, consoleFace, { tilt: Math.PI / 2 }));
    cb.add(strut([sx * 1.16, 3.7, 2.75], [sx * 1.16, 3.8, 2.75], 0.035), S.knob);
    cb.add(ellipsoid([sx * 1.16, 3.82, 2.75], [0.06, 0.02, 0.06]), S.knob);
  }
  cb.add(box([0, FLOOR, 3.2], [2.7, 0.04, 2.8]), S.floor);
  for (const sx of [-0.55, 0.55]) {
    cb.add(slab([sx, 3.58, 3.22], [0.52, 0.14, 0.52], 0.05), S.seat);
    const back = slab([0, 0, 0], [0.52, 0.85, 0.14], 0.06);
    back.rotateX(-0.2);
    back.translate(sx, 4.1, 3.52);
    cb.add(back, S.sheep);
    cb.add(slab([sx, 4.62, 3.64], [0.3, 0.18, 0.12], 0.05), S.seat);
    for (const ax of [-0.29, 0.29]) cb.add(slab([sx + ax, 3.82, 3.22], [0.06, 0.05, 0.4], 0.02), S.seat);
  }
  cb.add(box([0, 3.9, 4.72], [3.2, 1.6, 0.04]), S.wall);

  const built = cb.build(renderer, 'b737-cockpit');
  const group = new THREE.Group();
  group.name = 'b737-cockpit';
  group.add(built.mesh);

  // ---- displays: 6 DUs, MCP, 2 EFIS panels, 2 CDUs (one canvas, staggered refresh)
  const data = {};
  let page = 0;
  const paintPage = (g, k) => {
    if (k === 0) {
      pfd(g, 0, 0, 256, 256, data);
      nd(g, 256, 0, 256, 256, data);
      mcp(g, 0, 512, 1024, 88, data);
    } else if (k === 1) {
      eicas(g, 512, 0, 256, 256, data);
      nd(g, 768, 0, 256, 256, data);
      lowerDU(g, 256, 256, 256, 256, data);
    } else {
      pfd(g, 0, 256, 256, 256, data);
      cdu(g, 512, 256, 256, 256, data);
      cdu(g, 768, 256, 256, 256, data);
      efisPanel(g, 0, 600, 256, 72);
      efisPanel(g, 256, 600, 256, 72);
    }
  };
  const D = new DisplayCanvas(1024, 768, (g, W, H, full) => {
    if (data.heading === undefined) return;
    if (full) {
      for (let k = 0; k < 3; k++) paintPage(g, k);
      return;
    }
    page = (page + 1) % 3; // staggered: a third of the units per refresh
    paintPage(g, page);
  }, { hz: 18 });
  const du = (x, y, uv) => facePlane([x, y, zAt(y) + 0.018], DU, DU, uv, { tilt: TILT });
  const quads = [
    du(-0.8, DUY, D.uv(0, 0, 256, 256)), // captain PFD
    du(-0.55, DUY, D.uv(256, 0, 256, 256)), // captain ND
    du(0, DUY + 0.02, D.uv(512, 0, 256, 256)), // upper DU (EICAS)
    du(0.55, DUY, D.uv(768, 0, 256, 256)), // F/O ND
    du(0.8, DUY, D.uv(0, 256, 256, 256)), // F/O PFD
    du(0, DUY - 0.235, D.uv(256, 256, 256, 256)), // lower DU
    facePlane([0, GS_Y - 0.075, 2.347], 0.94, 0.08, D.uv(0, 512, 1024, 88), { tilt: 0.12 }), // MCP
    facePlane([-0.67, GS_Y - 0.075, 2.347], 0.3, 0.08, D.uv(0, 600, 256, 72), { tilt: 0.12 }), // EFIS
    facePlane([0.67, GS_Y - 0.075, 2.347], 0.3, 0.08, D.uv(256, 600, 256, 72), { tilt: 0.12 }),
  ];
  for (const sx of [-1, 1]) {
    const q = facePlane([0, 0, 0], 0.19, 0.22, D.uv(sx < 0 ? 512 : 768, 256, 256, 256), {});
    q.rotateX(-0.75);
    q.translate(sx * 0.11, 3.73, 2.482);
    quads.push(q);
  }
  const displays = displayMesh(quads, D, 'b737-displays');
  displays.material.toneMapped = true;
  group.add(displays);

  // ---- control columns (yokes) + thrust levers + flap / speedbrake levers
  const paintParts = (parts, sw) => {
    for (const p of parts) {
      const uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, sw.u, sw.v);
    }
    return parts;
  };
  const yokes = [];
  for (const sx of [-0.55, 0.55]) {
    const pivot = [sx, FLOOR + 0.05, 2.6];
    const hub = [sx, 3.98, 2.53];
    const column = partMesh(paintParts([strut([sx, FLOOR + 0.05, 2.6], [sx, 3.95, 2.55], 0.035)], S.yoke), built.material, pivot, 'b737-column');
    const wheel = partMesh(
      paintParts([
        strut([sx - 0.15, 3.98, 2.53], [sx + 0.15, 3.98, 2.53], 0.022),
        strut([sx - 0.15, 3.98, 2.53], [sx - 0.17, 4.11, 2.53], 0.027),
        strut([sx + 0.15, 3.98, 2.53], [sx + 0.17, 4.11, 2.53], 0.027),
        slab([sx, 3.98, 2.53], [0.12, 0.08, 0.05], 0.02),
      ], S.yoke),
      built.material,
      hub,
      'b737-yoke',
    );
    wheel.position.set(hub[0] - pivot[0], hub[1] - pivot[1], hub[2] - pivot[2]);
    column.add(wheel);
    group.add(column);
    yokes.push({ column, wheel });
  }
  const levers = [];
  for (const sx of [-0.06, 0.06]) {
    const pivot = [sx, 3.72, 2.95];
    const m = partMesh(paintParts([strut([sx, 3.72, 2.95], [sx, 3.98, 2.86], 0.012), slab([sx, 4.0, 2.85], [0.06, 0.04, 0.05], 0.012)], S.lever), built.material, pivot, 'b737-thrust-lever');
    group.add(m);
    levers.push(m);
  }
  const flapPivot = [0.19, 3.75, 3.05];
  const flapLever = partMesh(paintParts([strut([0.19, 3.75, 3.05], [0.19, 3.88, 3.03], 0.008), box([0.19, 3.9, 3.03], [0.05, 0.025, 0.04])], S.lever), built.material, flapPivot, 'b737-flap-lever');
  group.add(flapLever);
  const sbPivot = [-0.19, 3.75, 3.0];
  const sbLever = partMesh(paintParts([strut([-0.19, 3.75, 3.0], [-0.19, 3.86, 2.98], 0.008), box([-0.19, 3.88, 2.98], [0.04, 0.025, 0.05])], S.red), built.material, sbPivot, 'b737-sb-lever');
  group.add(sbLever);

  let triangles = built.geometry.index.count / 3 + displays.geometry.index.count / 3;
  for (const y of yokes) triangles += (y.column.geometry.index.count + y.wheel.geometry.index.count) / 3;
  const parts = [...levers, flapLever, sbLever];
  for (const p of parts) triangles += p.geometry.index.count / 3;

  return {
    group,
    triangles,
    update(vs, dt, ctx) {
      const av = ctx?.aircraftVisual;
      if (!av?.holder) return;
      const liveState = av.replay?.active ? null : ctx.aircraft?.state;
      instrumentData(data, vs, av.holder, liveState, dt);
      D.update(dt);
      setInteriorAmbient(built.material, ctx?.env);
      // screens are dimmed for night flying
      displays.material.color.setScalar(1 - 0.3 * (ctx?.env?.nightFactor ?? 0));
      const el = vs.surfaces?.elevator ?? 0;
      const ai = vs.surfaces?.aileron ?? 0;
      for (const y of yokes) {
        y.column.rotation.x = -el * 9 * DEG; // pull = aft
        y.wheel.rotation.z = -ai * 70 * DEG;
      }
      const thr = vs.throttle ?? 0;
      for (const l of levers) l.rotation.x = -(thr - 0.5) * 50 * DEG;
      flapLever.rotation.x = -Math.min((vs.flapsAngle ?? 0) / 40, 1) * 35 * DEG;
      sbLever.rotation.x = -(vs.speedbrake ?? 0) * 40 * DEG;
    },
    dispose() {
      built.geometry.dispose();
      built.material.dispose();
      built.texture?.dispose();
      displays.geometry.dispose();
      displays.material.dispose();
      D.dispose();
      for (const y of yokes) {
        y.column.geometry.dispose();
        y.wheel.geometry.dispose();
      }
      for (const p of parts) p.geometry.dispose();
    },
  };
}

/** Lower DU: secondary engine page (N2 / fuel flow / oil). */
function lowerDU(g, x, y, w, h, d) {
  g.fillStyle = '#050608';
  g.fillRect(x, y, w, h);
  const rows = [
    ['N2', (60 + d.rpm * 38).toFixed(1)],
    ['FF', (0.6 + d.rpm * 2.4).toFixed(2)],
    ['OIL P', String(Math.round(30 + d.rpm * 40))],
    ['OIL T', String(Math.round(80 + d.rpm * 30))],
    ['VIB', (0.2 + d.rpm * 0.6).toFixed(1)],
  ];
  rows.forEach(([k, v], i) => {
    const yy = y + h * (0.13 + i * 0.16);
    txt(g, k, x + w * 0.5, yy, h * 0.065, '#5ad5ff');
    txt(g, v, x + w * 0.22, yy, h * 0.075, '#fff');
    txt(g, v, x + w * 0.78, yy, h * 0.075, '#fff');
  });
}

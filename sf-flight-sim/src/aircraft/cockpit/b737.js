// Boeing 737-800 flight deck: shell with the W1/W2/W3 + eyebrow window cut-outs, main panel with
// six display units (PFD / ND / EICAS, animated), glareshield + MCP, overhead panel, centre
// pedestal with thrust levers that follow the throttle, control columns that follow the elevator
// and aileron, side consoles and the first officer's seat.
import * as THREE from 'three';
import { CockpitBuilder, DisplayCanvas, facePlane, displayMesh, slab, partMesh, setInteriorAmbient } from './common.js';
import { strut, box } from '../geom.js';
import { b737Windows } from '../models/b737.js';
import { instrumentData, pfd, nd, eicas, mcp, txt } from './instruments.js';

const DEG = Math.PI / 180;

/**
 * @param {object} model the 737 model
 * @param {{renderer?:THREE.WebGLRenderer, fuseSection:Function, FA:object}} opts
 */
export function buildB737Cockpit(model, { renderer, fuseSection, FA } = {}) {
  const cb = new CockpitBuilder({ size: 2048 });
  const A = cb.atlas;
  const S = {
    panel: cb.swatch('panel', '#3d4248'),
    panelDark: cb.swatch('panelDark', '#2b2f34'),
    glare: cb.swatch('glare', '#1c1e21'),
    bezel: cb.swatch('bezel', '#16181b'),
    pedestal: cb.swatch('pedestal', '#353a40'),
    lever: cb.swatch('lever', '#c9ccd0'),
    knob: cb.swatch('knob', '#141516'),
    seat: cb.swatch('seat', '#2f3338'),
    sheep: cb.swatch('sheep', '#b8ad97'),
    floor: cb.swatch('floor', '#2a2c2f'),
    yoke: cb.swatch('yoke', '#202225'),
  };
  // ---- shell: grey-blue Boeing interior, overhead panel painted on the ceiling
  const shellRect = A.rect(0, 0, 2048, 1024);
  const zs = [];
  for (let z = 1.55; z <= 4.75; z += 0.08) zs.push(z);
  if (A.enabled) {
    const g = A.c;
    g.fillStyle = '#5d646c';
    g.fillRect(shellRect.px, shellRect.py, shellRect.pw, shellRect.ph);
  }
  const shell = cb.shell({ zs, section: fuseSection, inset: 0.06, rect: shellRect, radial: 72 });
  if (A.enabled) {
    // overhead panel: dark grey, rows of switches + annunciators (theta around the top, z 2.6..3.9)
    const oh = [[2.95, Math.PI - 0.24], [4.1, Math.PI - 0.24], [4.1, Math.PI + 0.24], [2.95, Math.PI + 0.24]];
    A.poly(shellRect, oh, ([z, t]) => shell.map(z, t), { color: '#3a3f45' }, 2);
    const g = A.c;
    for (let i = 0; i < 22; i++) {
      for (let j = 0; j < 7; j++) {
        const z = 3.0 + i * 0.05;
        const t = Math.PI - 0.2 + j * 0.067;
        const [a, b] = shell.map(z, t);
        const [x, y] = A.P(shellRect, a, b);
        const k = (i * 7 + j * 13) % 11;
        g.fillStyle = k === 0 ? '#c9a33a' : k === 3 ? '#9fd1ff' : k < 7 ? '#1d1f22' : '#e6e6e6';
        g.fillRect(x - 6, y - 4, k < 7 ? 12 : 8, k < 7 ? 10 : 14);
      }
    }
    // darker lower walls
    for (const [t0, t1] of [[0, 0.9], [Math.PI * 2 - 0.9, Math.PI * 2]]) {
      A.poly(shellRect, [[1.55, t0], [4.75, t0], [4.75, t1], [1.55, t1]], ([z, t]) => shell.map(z, t), { color: '#3c4147' }, 1);
    }
  }
  const WIN = b737Windows(FA);
  for (const side of [1, -1]) for (const w of WIN[side].all) cb.cutWindow(shell, w, 8, '#2a2e33');

  // ---- main panel + glareshield + MCP + pedestal + side consoles + floor + bulkhead
  const PZ = 2.24;
  const panelY0 = 3.78;
  const panelY1 = 4.31;
  const panel = slab([0, (panelY0 + panelY1) / 2, PZ - 0.04], [2.2, panelY1 - panelY0, 0.08], 0.03);
  cb.add(panel, S.panel);
  // display-unit bezels (the DU faces sit 1 mm in front of them)
  for (const [x, y, w, h] of [[-0.79, 4.13, 0.205, 0.205], [-0.55, 4.13, 0.205, 0.205], [0, 4.15, 0.205, 0.205], [0.55, 4.13, 0.205, 0.205], [0.79, 4.13, 0.205, 0.205], [0, 3.9, 0.195, 0.144]]) {
    cb.add(slab([x, y, PZ - 0.0065], [w + 0.034, h + 0.034, 0.012], 0.008), S.bezel);
  }
  cb.add(slab([0, panelY1 + 0.025, PZ - 0.12], [2.1, 0.07, 0.36], 0.03), S.glare);
  cb.add(slab([0, panelY1 + 0.035, PZ + 0.07], [1.3, 0.09, 0.05], 0.015), S.panelDark); // MCP body
  cb.add(box([0, 3.12, 3.1], [2.6, 0.04, 2.6]), S.floor);
  // pedestal (slanted top)
  cb.add(slab([0, 3.5, 2.75], [0.48, 0.7, 0.9], 0.03), S.pedestal);
  const pTop = slab([0, 0, 0], [0.46, 0.06, 0.95], 0.02);
  pTop.rotateX(-8 * DEG);
  pTop.translate(0, 3.86, 2.8);
  cb.add(pTop, S.panelDark);
  // side consoles + tillers
  for (const sx of [-1, 1]) {
    cb.add(slab([sx * 1.2, 3.62, 3.2], [0.32, 0.18, 1.6], 0.03), S.panelDark);
    cb.add(strut([sx * 1.18, 3.72, 2.85], [sx * 1.18, 3.82, 2.85], 0.04), S.knob);
  }
  // first officer's seat (+ sheepskin), captain's behind the eye
  for (const sx of [-0.53, 0.53]) {
    cb.add(slab([sx, 3.55, 3.45], [0.52, 0.14, 0.52], 0.05), S.seat);
    const back = slab([0, 0, 0], [0.52, 0.85, 0.14], 0.06);
    back.rotateX(-0.2);
    back.translate(sx, 4.05, 3.78);
    cb.add(back, S.sheep);
  }
  // rear bulkhead (cockpit door wall)
  cb.add(box([0, 3.6, 4.7], [3.4, 3.2, 0.04]), S.panel);

  const built = cb.build(renderer, 'b737-cockpit');
  const group = new THREE.Group();
  group.name = 'b737-cockpit';
  group.add(built.mesh);

  // ---- displays: 6 DUs + MCP
  const data = {};
  let page = 0;
  const D = new DisplayCanvas(1024, 640, (g) => {
    if (data.heading === undefined) return;
    // stagger: half the units per refresh keeps the cost down
    page ^= 1;
    if (page) {
      pfd(g, 0, 0, 256, 256, data);
      nd(g, 256, 0, 256, 256, data);
      eicas(g, 512, 0, 256, 256, data);
    } else {
      nd(g, 768, 0, 256, 256, data);
      pfd(g, 0, 256, 256, 256, data);
      lowerDU(g, 256, 256, 256, 256, data);
    }
    mcp(g, 512, 256, 512, 96, data);
  }, { hz: 15 });
  const du = 0.205;
  const dy = 4.13;
  const quads = [
    facePlane([-0.79, dy, PZ + 0.002], du, du, D.uv(0, 0, 256, 256)), // capt PFD
    facePlane([-0.55, dy, PZ + 0.002], du, du, D.uv(256, 0, 256, 256)), // capt ND
    facePlane([0, dy + 0.02, PZ + 0.002], du, du, D.uv(512, 0, 256, 256)), // upper DU
    facePlane([0.55, dy, PZ + 0.002], du, du, D.uv(768, 0, 256, 256)), // F/O ND
    facePlane([0.79, dy, PZ + 0.002], du, du, D.uv(0, 256, 256, 256)), // F/O PFD
    facePlane([0, 3.9, PZ + 0.002], du * 0.95, du * 0.7, D.uv(256, 256, 256, 180)), // lower DU
    facePlane([0, panelY1 + 0.035, PZ + 0.096], 1.26, 0.085, D.uv(512, 256, 512, 96), { tilt: -0.25 }), // MCP face
  ];
  const displays = displayMesh(quads, D, 'b737-displays');
  displays.material.toneMapped = true;
  group.add(displays);
  // bezels behind the DUs (part of the panel look)
  // ---- control columns (yokes) + thrust levers
  const yokes = [];
  const paintParts = (parts, sw) => {
    for (const p of parts) {
      const uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, sw.u, sw.v);
    }
    return parts;
  };
  for (const sx of [-0.53, 0.53]) {
    const pivot = [sx, 3.15, 2.62];
    const hub = [sx, 3.98, 2.55];
    const column = partMesh(paintParts([strut([sx, 3.15, 2.62], [sx, 3.95, 2.56], 0.035)], S.yoke), built.material, pivot, 'b737-column');
    const wheel = partMesh(
      paintParts([
        strut([sx - 0.16, 3.98, 2.55], [sx + 0.16, 3.98, 2.55], 0.022),
        strut([sx - 0.16, 3.98, 2.55], [sx - 0.17, 4.1, 2.55], 0.026),
        strut([sx + 0.16, 3.98, 2.55], [sx + 0.17, 4.1, 2.55], 0.026),
        slab([sx, 3.98, 2.55], [0.12, 0.08, 0.05], 0.02),
      ], S.yoke),
      built.material,
      hub,
      'b737-yoke',
    );
    // the wheel rides on the column: express its pivot relative to the column pivot
    wheel.position.set(hub[0] - pivot[0], hub[1] - pivot[1], hub[2] - pivot[2]);
    column.add(wheel);
    group.add(column);
    yokes.push({ column, wheel });
  }
  const levers = [];
  for (const sx of [-0.07, 0.07]) {
    const pivot = [sx, 3.8, 2.85];
    const parts = [strut([sx, 3.8, 2.85], [sx, 4.05, 2.75], 0.012), slab([sx, 4.07, 2.74], [0.05, 0.035, 0.05], 0.012)];
    for (const p of parts) {
      const uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, S.lever.u, S.lever.v);
    }
    const m = partMesh(parts, built.material, pivot, 'b737-thrust-lever');
    group.add(m);
    levers.push(m);
  }
  let triangles = built.geometry.index.count / 3 + displays.geometry.index.count / 3;
  for (const y of yokes) triangles += (y.column.geometry.index.count + y.wheel.geometry.index.count) / 3;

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
      const el = vs.surfaces?.elevator ?? 0;
      const ai = vs.surfaces?.aileron ?? 0;
      for (const y of yokes) {
        y.column.rotation.x = -el * 9 * DEG; // pull = aft
        y.wheel.rotation.z = -ai * 70 * DEG;
      }
      const thr = vs.throttle ?? 0;
      for (const l of levers) l.rotation.x = -(thr - 0.5) * 50 * DEG;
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
      for (const l of levers) l.geometry.dispose();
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
  ];
  rows.forEach(([k, v], i) => {
    const yy = y + h * (0.15 + i * 0.16);
    txt(g, k, x + w * 0.5, yy, h * 0.07, '#5ad5ff');
    txt(g, v, x + w * 0.22, yy, h * 0.08, '#fff');
    txt(g, v, x + w * 0.78, yy, h * 0.08, '#fff');
  });
}

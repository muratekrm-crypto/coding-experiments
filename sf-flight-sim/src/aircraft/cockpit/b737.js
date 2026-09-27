// 737 flight deck: shell with the cockpit windows cut out (cylindrical z × θ mapping, same as the
// exterior), glass panel with live PFD / ND / EICAS, glareshield with a mode-control-panel face,
// pedestal with thrust levers, overhead panel, yokes, sheepskin seats.
// MODEL coordinates (see models/b737.js); the captain's eye is at about (-0.52, 0.95, 3.05).
import * as THREE from 'three';
import { ModelBuilder, emitSurface, loftFn, linspace, emitBox, patchFn, pose } from '../build/geom.js';
import { Atlas } from '../build/atlas.js';
import { strut, pipe } from '../build/parts.js';
import { b737Section, B737_WINDOWS } from '../models/b737.js';
import { drawPFD, drawND, drawEICAS, makeCanvas } from './instruments.js';
import { interiorMaterials, canvasTexture, cutWindows } from './common.js';

// main panel (y0..y1 at z) + MCP strip (top MCP_H rows of the same canvas)
const PANEL = { x0: -1.12, x1: 1.12, y0: 0.2, y1: 0.62, z: 2.4, W: 2048, H: 448, MCP_H: 64 };
const MCP = { x0: -0.85, x1: 0.85, y0: 0.625, y1: 0.69, z: 2.475 };
const DEG = Math.PI / 180;
const _q = new THREE.Quaternion();

export function buildB737Cockpit(model, ctx) {
  const renderer = ctx?.renderer;
  const atlas = new Atlas(2048);
  const shellR = atlas.region('shellR', 0, 0, 2048, 960, 1.5, 5.4, 0.5, 0);
  const shellL = atlas.region('shellL', 0, 960, 2048, 960, 1.5, 5.4, 0.5, 1);
  const sw = {
    wall: atlas.swatch('wall', '#6f757c', 0.85, 0),
    panel: atlas.swatch('panel', '#4b5157', 0.7, 0.05),
    dark: atlas.swatch('dark', '#1b1d20', 0.7, 0.05),
    glare: atlas.swatch('glare', '#2a2d31', 0.9, 0),
    sheep: atlas.swatch('sheep', '#d8d2c4', 1, 0),
    chrome: atlas.swatch('chrome', '#c9ccd0', 0.2, 1),
    yoke: atlas.swatch('yoke', '#2a2b2e', 0.5, 0.1),
    lever: atlas.swatch('lever', '#d9d9d9', 0.4, 0.1),
    floor: atlas.swatch('floor', '#26282b', 1, 0),
    overhead: atlas.swatch('overhead', '#5d646b', 0.7, 0.05),
  };
  for (const [reg, left] of [
    [shellR, false],
    [shellL, true],
  ]) {
    const T = (t) => (left ? 1 - t : t);
    reg.fill('#6f757c', 0.85, 0);
    reg.rect(1.5, T(0), 5.4, T(0.06), '#8a9096', [1, 0.8, 0]); // headliner
    reg.rect(1.5, T(0.36), 5.4, T(0.5), '#26282b', [0.7, 1, 0]); // floor / lower walls
    reg.rect(2.3, T(0.2), 4.4, T(0.25), '#4b5157', [0.8, 0.75, 0.05]); // side console / sill
    for (const w of B737_WINDOWS) {
      const pts = w.map(([z, t]) => [z, T(t)]);
      reg.line([...pts, pts[0]], 0.006, '#2a2d31', [0.6, 0.8, 0]); // seal (t units)
    }
    cutWindows(reg, B737_WINDOWS.map((w) => w.map(([z, t]) => [z, T(t)])));
  }

  // ---- panel canvas ------------------------------------------------------------------------
  const panelCanvas = makeCanvas(PANEL.W, PANEL.H);
  const bg = makeCanvas(PANEL.W, PANEL.H);
  const PH = PANEL.H - PANEL.MCP_H;
  const pxX = (x) => ((x - PANEL.x0) / (PANEL.x1 - PANEL.x0)) * PANEL.W;
  const pxY = (y) => PANEL.MCP_H + ((PANEL.y1 - y) / (PANEL.y1 - PANEL.y0)) * PH;
  const du = 0.18;
  const duRect = (cx, cy) => [pxX(cx - du / 2), pxY(cy + du / 2), pxX(cx + du / 2) - pxX(cx - du / 2), pxY(cy - du / 2) - pxY(cy + du / 2)];
  const DUS = {
    pfdL: duRect(-0.74, 0.5),
    ndL: duRect(-0.5, 0.5),
    eicas: duRect(0, 0.5),
    ndR: duRect(0.5, 0.5),
    pfdR: duRect(0.74, 0.5),
  };
  if (bg) paintBackground(bg.getContext('2d'), DUS, pxX, pxY);
  const panelTex = canvasTexture(panelCanvas, renderer);
  const tex = atlas.toTextures(renderer);
  const mats = interiorMaterials({ map: tex.map, panelTex, name: 'b737' });

  // ---- geometry ----------------------------------------------------------------------------
  const mb = new ModelBuilder();
  const inner = mb.buf('interior');
  const shell = loftFn(1.5, 5.4, b737Section);
  const inward = (p) => {
    const S = b737Section(p.z, {});
    return new THREE.Vector3(-p.x, S.yc - p.y, 0);
  };
  emitSurface(inner, shell, linspace(48), linspace(33, 0, 0.5), { uv: (p, s, t, out) => shellR.uv(p.z, t, out), expect: { s: 0.5, t: 0.25, dir: inward } });
  emitSurface(inner, shell, linspace(48), linspace(33, 0.5, 1), { uv: (p, s, t, out) => shellL.uv(p.z, t, out), expect: { s: 0.5, t: 0.75, dir: inward } });
  emitSurface(inner, (s, t, out) => out.set((t - 0.5) * 3.4, -0.4 + s * 2.2, 5.35), linspace(2), linspace(2), { uv: sw.wall, expect: { s: 0.5, t: 0.5, dir: [0, 0, -1] } });
  emitSurface(inner, patchFn([-1.4, -0.4, 2.0], [1.4, -0.4, 2.0], [1.4, -0.4, 5.3], [-1.4, -0.4, 5.3]), linspace(2), linspace(2), { uv: sw.floor, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
  // main panel (curved) + MCP face — both on the panel material
  const pbuf = mb.buf('panel');
  const vPanel = PH / PANEL.H; // canvas rows below the MCP strip map to v ∈ [0, vPanel]
  emitSurface(pbuf, (s, t, out) => {
    const x = PANEL.x0 + (PANEL.x1 - PANEL.x0) * s;
    out.set(x, PANEL.y0 + (PANEL.y1 - PANEL.y0) * t, PANEL.z + 0.12 * (x / 1.12) ** 2);
  }, linspace(16), linspace(2), { uv: (p, s, t, out) => ((out[0] = s), (out[1] = t * vPanel), out), expect: { s: 0.5, t: 0.5, dir: [0, 0, 1] } });
  const u0 = (MCP.x0 - PANEL.x0) / (PANEL.x1 - PANEL.x0);
  const u1 = (MCP.x1 - PANEL.x0) / (PANEL.x1 - PANEL.x0);
  emitSurface(pbuf, (s, t, out) => out.set(MCP.x0 + (MCP.x1 - MCP.x0) * s, MCP.y0 + (MCP.y1 - MCP.y0) * t, MCP.z), linspace(2), linspace(2), {
    uv: (p, s, t, out) => ((out[0] = u0 + (u1 - u0) * s), (out[1] = vPanel + (1 - vPanel) * t), out),
    expect: { s: 0.5, t: 0.5, dir: [0, 0, 1] },
  });
  emitBox(inner, [0, -0.1, 2.47], [2.3, 0.6, 0.12], { uv: sw.panel }); // lower panel / knee area
  // glareshield (overhangs the panel; the MCP sits on its aft face)
  strut(mb, [-1.15, 0.68, 2.31], [1.15, 0.68, 2.31], [0.16, 0.03], { uv: sw.glare, side: [0, 0, 1], segments: 12, mat: 'interior' });
  // pedestal with thrust levers, flap and speed-brake levers
  const pedTop = (z) => 0.16 - (z - 2.55) * 0.22;
  emitSurface(inner, patchFn([-0.2, pedTop(2.55), 2.55], [0.2, pedTop(2.55), 2.55], [0.2, pedTop(3.5), 3.5], [-0.2, pedTop(3.5), 3.5]), linspace(2), linspace(2), { uv: sw.dark, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
  for (const sx of [-1, 1]) emitSurface(inner, patchFn([sx * 0.2, -0.4, 2.55], [sx * 0.2, pedTop(2.55), 2.55], [sx * 0.2, pedTop(3.5), 3.5], [sx * 0.2, -0.4, 3.5]), linspace(2), linspace(2), { uv: sw.panel, expect: { s: 0.5, t: 0.5, dir: [sx, 0, 0] } });
  const thr = mb.addBone('throttle', { parent: 'root', pivot: [0, pedTop(2.85) - 0.1, 2.85], axis: [1, 0, 0] });
  for (const x of [-0.06, 0.06]) {
    strut(mb, [x, pedTop(2.85), 2.85], [x, pedTop(2.85) + 0.16, 2.8], 0.008, { bone: thr, uv: sw.chrome, segments: 6, mat: 'interior' });
    emitBox(inner, [x, pedTop(2.85) + 0.17, 2.8], [0.07, 0.035, 0.04], { uv: sw.lever, bone: thr });
  }
  strut(mb, [0.15, pedTop(3.1), 3.1], [0.15, pedTop(3.1) + 0.1, 3.08], 0.008, { uv: sw.chrome, segments: 6, mat: 'interior' });
  emitBox(inner, [0.15, pedTop(3.1) + 0.11, 3.08], [0.05, 0.03, 0.06], { uv: sw.lever });
  strut(mb, [-0.15, pedTop(2.75), 2.75], [-0.15, pedTop(2.75) + 0.1, 2.73], 0.008, { uv: sw.chrome, segments: 6, mat: 'interior' });
  // overhead panel
  emitSurface(inner, patchFn([-0.42, 1.13, 2.95], [0.42, 1.13, 2.95], [0.42, 1.44, 3.75], [-0.42, 1.44, 3.75]), linspace(2), linspace(2), { uv: sw.overhead, expect: { s: 0.5, t: 0.5, dir: [0, -1, 0] } });
  // seats + yokes (the wheel rides on its column)
  const yokes = [];
  for (const x of [-0.52, 0.52]) {
    emitBox(inner, [x, -0.14, 3.42], [0.5, 0.14, 0.5], { uv: sw.sheep });
    const back = new THREE.Matrix4().makeRotationX(-14 * DEG).setPosition(x, 0.28, 3.74);
    emitBox(inner, [0, 0, 0], [0.5, 0.8, 0.12], { uv: sw.sheep, xform: back });
    const name = x < 0 ? 'yokeL' : 'yokeR';
    const col = mb.addBone(`${name}col`, { parent: 'root', pivot: [x, -0.4, 2.62], axis: [1, 0, 0] });
    const b = mb.addBone(name, { parent: `${name}col`, pivot: [x, 0.2, 2.7], axis: [0, 0.2, 1] });
    strut(mb, [x, -0.4, 2.62], [x, 0.16, 2.68], 0.025, { bone: col, uv: sw.yoke, segments: 8, mat: 'interior' });
    yokes.push([name, `${name}col`]);
    emitBox(inner, [x, 0.2, 2.7], [0.1, 0.07, 0.06], { uv: sw.yoke, bone: b });
    pipe(mb, [[x - 0.17, 0.32, 2.72], [x - 0.16, 0.18, 2.71], [x - 0.06, 0.16, 2.705], [x + 0.06, 0.16, 2.705], [x + 0.16, 0.18, 2.71], [x + 0.17, 0.32, 2.72]], 0.018, { bone: b, uv: sw.yoke, segments: 8, mat: 'interior' });
  }
  const built = mb.build({ interior: mats.interior, panel: mats.panel }, { castShadow: false, receiveShadow: true });
  built.group.name = 'cockpit-b737';
  const b = built.bones;
  const g = panelCanvas?.getContext('2d');
  return {
    root: built.group,
    textures: panelTex ? [panelTex] : [],
    panelMaterial: mats.panel,
    emissiveDay: 0.85,
    emissiveNight: 0.7,
    redraw(I) {
      if (!g) return;
      g.drawImage(bg, 0, 0);
      drawMCP(g, pxX, I);
      drawPFD(g, ...DUS.pfdL, I);
      drawND(g, ...DUS.ndL, I);
      drawEICAS(g, ...DUS.eicas, I);
      drawND(g, ...DUS.ndR, I);
      drawPFD(g, ...DUS.pfdR, I);
    },
    animate(vs, st) {
      for (const [w, c] of yokes) {
        // pull (+elevator) tilts the column aft; the wheel turns with the aileron
        b[c].quaternion.copy(b[c].userData.restQuaternion).multiply(_q.setFromAxisAngle(b[c].userData.axis, vs.elevator * 10 * DEG));
        pose(b[w], b[w].userData.axis, -vs.aileron * 70 * DEG);
      }
      pose(b.throttle, b.throttle.userData.axis, -(st.throttle ?? 0) * 40 * DEG);
    },
    dispose() {
      for (const m of Object.values(built.meshes)) m.geometry.dispose();
      mats.interior.dispose();
      mats.panel.dispose();
      tex.map?.dispose();
      tex.orm?.dispose();
      panelTex?.dispose();
      built.skeleton.dispose();
    },
  };
}

function paintBackground(g, DUS, pxX, pxY) {
  const grad = g.createLinearGradient(0, PANEL.MCP_H, 0, PANEL.H);
  grad.addColorStop(0, '#50565d');
  grad.addColorStop(1, '#3f444a');
  g.fillStyle = grad;
  g.fillRect(0, PANEL.MCP_H, PANEL.W, PANEL.H - PANEL.MCP_H);
  for (const r of Object.values(DUS)) {
    g.fillStyle = '#1a1c1f';
    g.fillRect(r[0] - 10, r[1] - 10, r[2] + 20, r[3] + 20);
  }
  // standby attitude, gear lever panel, autobrake, clock
  g.fillStyle = '#111';
  g.beginPath();
  g.arc(pxX(-0.25), pxY(0.53), 30, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#262a2e';
  g.fillRect(pxX(0.17), pxY(0.6), 72, 120);
  g.fillStyle = '#e6e6e6';
  g.beginPath();
  g.arc(pxX(0.205), pxY(0.47), 15, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ccc';
  g.font = '700 14px Arial';
  g.textAlign = 'center';
  g.fillText('LANDING GEAR', pxX(0.205), pxY(0.3));
  g.fillText('AUTO BRAKE', pxX(-0.25), pxY(0.36));
  g.fillStyle = '#9aa0a6';
  for (let i = 0; i < 40; i++) g.fillRect(40 + i * 50, PANEL.H - 26, 22, 10);
  // MCP strip background (top rows) with the EFIS control panels at each end
  g.fillStyle = '#3a3f45';
  g.fillRect(0, 0, PANEL.W, PANEL.MCP_H);
  for (const x of [-0.8, -0.62, 0.62, 0.8]) {
    g.fillStyle = '#2b2f34';
    g.fillRect(pxX(x) - 60, 6, 120, PANEL.MCP_H - 12);
    g.fillStyle = '#c8ccd0';
    for (let k = 0; k < 4; k++) g.fillRect(pxX(x) - 50 + k * 28, 14, 18, 10);
  }
}

function drawMCP(g, pxX, I) {
  const fields = [
    ['IAS/MACH', String(Math.round(I.ias / 5) * 5), -0.42],
    ['HEADING', String(Math.round(I.hdg) % 360).padStart(3, '0'), -0.12],
    ['ALTITUDE', String(Math.max(0, Math.round(I.alt / 100) * 100)), 0.18],
    ['V/S', String(Math.round(I.vs / 100) * 100), 0.42],
  ];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [label, val, x] of fields) {
    const cx = pxX(x);
    g.fillStyle = '#3a3f45';
    g.fillRect(cx - 80, 0, 190, PANEL.MCP_H);
    g.fillStyle = '#c9ced3';
    g.font = '700 11px Arial';
    g.fillText(label, cx, 10);
    g.fillStyle = '#0a0b0c';
    g.fillRect(cx - 48, 20, 96, 26);
    g.fillStyle = '#f2a13a';
    g.font = '700 20px "Courier New", monospace';
    g.fillText(val, cx, 34);
    g.fillStyle = '#6a7077';
    g.beginPath();
    g.arc(cx + 70, 34, 11, 0, Math.PI * 2);
    g.fill();
  }
}

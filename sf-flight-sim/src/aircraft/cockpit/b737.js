// 737 flight deck: shell with the six cockpit windows (frames kept), glass panel with live PFD /
// ND / EICAS, glareshield + MCP, pedestal with thrust levers, overhead panel, yokes, seats.
import * as THREE from 'three';
import { ModelBuilder, emitSurface, loftFn, linspace, emitBox, patchFn, pose } from '../build/geom.js';
import { Atlas } from '../build/atlas.js';
import { strut, pipe } from '../build/parts.js';
import { b737Section, B737_WINDOWS } from '../models/b737.js';
import { drawPFD, drawND, drawEICAS, makeCanvas } from './instruments.js';
import { interiorMaterials, canvasTexture, cutWindows } from './common.js';


const PANEL = { x0: -1.12, x1: 1.12, y0: 0.2, y1: 0.62, z: 2.55, W: 2048, H: 384 };
const DEG = Math.PI / 180;

export function buildB737Cockpit(model, ctx) {
  const renderer = ctx?.renderer;
  const atlas = new Atlas(2048);
  // interior shell mapped in (station z, t = θ/2π) — same space the windows are defined in
  const shellR = atlas.region('shellR', 0, 0, 2048, 960, 1.5, 5.4, 0.5, 0);
  const shellL = atlas.region('shellL', 0, 960, 2048, 960, 1.5, 5.4, 0.5, 1);
  const sw = {
    wall: atlas.swatch('wall', '#6f757c', 0.85, 0),
    panel: atlas.swatch('panel', '#4b5157', 0.7, 0.05),
    dark: atlas.swatch('dark', '#1b1d20', 0.7, 0.05),
    glare: atlas.swatch('glare', '#2a2d31', 0.9, 0),
    seat: atlas.swatch('seat', '#2c2f35', 0.9, 0),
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
      reg.line([...pts, pts[0]], 0.006, '#2a2d31', [0.6, 0.8, 0]); // seal, t units
    }
    cutWindows(reg, B737_WINDOWS.map((w) => w.map(([z, t]) => [z, T(t)])));
  }

  const panelCanvas = makeCanvas(PANEL.W, PANEL.H);
  const bg = makeCanvas(PANEL.W, PANEL.H);
  const pxX = (x) => ((x - PANEL.x0) / (PANEL.x1 - PANEL.x0)) * PANEL.W;
  const pxY = (y) => ((PANEL.y1 - y) / (PANEL.y1 - PANEL.y0)) * PANEL.H;
  const du = 0.18;
  const duRect = (cx, cy) => [pxX(cx - du / 2), pxY(cy + du / 2), pxX(cx + du / 2) - pxX(cx - du / 2), pxY(cy - du / 2) - pxY(cy + du / 2)];
  const DUS = {
    pfdL: duRect(-0.74, 0.43),
    ndL: duRect(-0.5, 0.43),
    eicas: duRect(0, 0.43),
    ndR: duRect(0.5, 0.43),
    pfdR: duRect(0.74, 0.43),
  };
  if (bg) {
    const g = bg.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, PANEL.H);
    grad.addColorStop(0, '#50565d');
    grad.addColorStop(1, '#3f444a');
    g.fillStyle = grad;
    g.fillRect(0, 0, PANEL.W, PANEL.H);
    for (const r of Object.values(DUS)) {
      g.fillStyle = '#1a1c1f';
      g.fillRect(r[0] - 10, r[1] - 10, r[2] + 20, r[3] + 20);
    }
    // standby instruments, gear lever, autobrake, clock
    g.fillStyle = '#111';
    g.beginPath();
    g.arc(pxX(-0.24), pxY(0.55), 32, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#262a2e';
    g.fillRect(pxX(0.17), pxY(0.62), 70, 110);
    g.fillStyle = '#e6e6e6';
    g.beginPath();
    g.arc(pxX(0.2), pxY(0.52), 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ccc';
    g.font = '700 14px Arial';
    g.textAlign = 'center';
    g.fillText('LANDING GEAR', pxX(0.205), pxY(0.64));
    g.fillText('AUTO BRAKE', pxX(-0.2), pxY(0.36));
    g.fillStyle = '#9aa0a6';
    for (let i = 0; i < 40; i++) g.fillRect(40 + i * 50, PANEL.H - 26, 22, 10);
  }
  const panelTex = canvasTexture(panelCanvas, renderer);
  const tex = atlas.toTextures(renderer);
  const mats = interiorMaterials({ map: tex.map, panelTex, name: 'b737' });

  const mb = new ModelBuilder();
  const inner = mb.buf('interior');
  const shell = loftFn(1.5, 5.4, b737Section);
  const inward = (p) => {
    const S = b737Section(p.z, {});
    return new THREE.Vector3(-p.x, S.yc - p.y, 0);
  };
  emitSurface(inner, shell, linspace(48), linspace(33, 0, 0.5), { uv: (p, s, t, out) => shellR.uv(p.z, t, out), expect: { s: 0.5, t: 0.25, dir: inward } });
  emitSurface(inner, shell, linspace(48), linspace(33, 0.5, 1), { uv: (p, s, t, out) => shellL.uv(p.z, t, out), expect: { s: 0.5, t: 0.75, dir: inward } });
  // flight deck door bulkhead
  emitSurface(inner, (s, t, out) => out.set((t - 0.5) * 3.4, -0.4 + s * 2.2, 5.35), linspace(2), linspace(2), { uv: sw.wall, expect: { s: 0.5, t: 0.5, dir: [0, 0, -1] } });
  // floor
  emitSurface(inner, patchFn([-1.4, -0.4, 2.0], [1.4, -0.4, 2.0], [1.4, -0.4, 5.3], [-1.4, -0.4, 5.3]), linspace(2), linspace(2), { uv: sw.floor, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
  // main panel
  const pbuf = mb.buf('panel');
  emitSurface(pbuf, (s, t, out) => {
    const x = PANEL.x0 + (PANEL.x1 - PANEL.x0) * s;
    out.set(x, PANEL.y0 + (PANEL.y1 - PANEL.y0) * t, PANEL.z + 0.12 * (x / 1.12) ** 2);
  }, linspace(16), linspace(2), { uv: (p, s, t, out) => ((out[0] = s), (out[1] = t), out), expect: { s: 0.5, t: 0.5, dir: [0, 0, 1] } });
  emitBox(inner, [0, -0.1, 2.62], [2.3, 0.6, 0.12], { uv: sw.panel }); // lower panel / knee area
  // glareshield with MCP strip
  strut(mb, [-1.15, 0.64, 2.5], [1.15, 0.64, 2.5], [0.17, 0.03], { uv: sw.glare, side: [0, 0, 1], segments: 12, mat: 'interior' });
  emitBox(inner, [0, 0.62, 2.665], [1.2, 0.05, 0.03], { uv: sw.dark }); // MCP strip
  // pedestal with thrust levers, flap and speedbrake levers
  const pedTop = (z) => 0.18 - (z - 2.7) * 0.25;
  emitSurface(inner, patchFn([-0.2, pedTop(2.7), 2.7], [0.2, pedTop(2.7), 2.7], [0.2, pedTop(3.6), 3.6], [-0.2, pedTop(3.6), 3.6]), linspace(2), linspace(2), { uv: sw.dark, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
  for (const sx of [-1, 1]) emitSurface(inner, patchFn([sx * 0.2, -0.4, 2.7], [sx * 0.2, pedTop(2.7), 2.7], [sx * 0.2, pedTop(3.6), 3.6], [sx * 0.2, -0.4, 3.6]), linspace(2), linspace(2), { uv: sw.panel, expect: { s: 0.5, t: 0.5, dir: [sx, 0, 0] } });
  const thr = mb.addBone('throttle', { parent: 'root', pivot: [0, pedTop(2.95) - 0.1, 2.95], axis: [1, 0, 0] });
  for (const x of [-0.06, 0.06]) {
    strut(mb, [x, pedTop(2.95), 2.95], [x, pedTop(2.95) + 0.16, 2.9], 0.008, { bone: thr, uv: sw.chrome, segments: 6, mat: 'interior' });
    emitBox(inner, [x, pedTop(2.95) + 0.17, 2.9], [0.07, 0.035, 0.04], { uv: sw.lever, bone: thr });
  }
  strut(mb, [0.15, pedTop(3.2), 3.2], [0.15, pedTop(3.2) + 0.1, 3.18], 0.008, { uv: sw.chrome, segments: 6, mat: 'interior' });
  emitBox(inner, [0.15, pedTop(3.2) + 0.11, 3.18], [0.05, 0.03, 0.06], { uv: sw.lever });
  strut(mb, [-0.15, pedTop(2.85), 2.85], [-0.15, pedTop(2.85) + 0.1, 2.83], 0.008, { uv: sw.chrome, segments: 6, mat: 'interior' });
  // overhead panel
  emitSurface(inner, patchFn([-0.42, 1.13, 2.95], [0.42, 1.13, 2.95], [0.42, 1.44, 3.75], [-0.42, 1.44, 3.75]), linspace(2), linspace(2), { uv: sw.overhead, expect: { s: 0.5, t: 0.5, dir: [0, -1, 0] } });
  // seats (sheepskin covers) + yokes
  const yokes = [];
  for (const x of [-0.52, 0.52]) {
    emitBox(inner, [x, -0.14, 3.38], [0.5, 0.14, 0.5], { uv: sw.sheep });
    const back = new THREE.Matrix4().makeRotationX(-14 * DEG).setPosition(x, 0.28, 3.7);
    emitBox(inner, [0, 0, 0], [0.5, 0.8, 0.12], { uv: sw.sheep, xform: back });
    const name = x < 0 ? 'yokeL' : 'yokeR';
    const col = mb.addBone(`${name}col`, { parent: 'root', pivot: [x, -0.4, 2.75], axis: [1, 0, 0] });
    const b = mb.addBone(name, { parent: `${name}col`, pivot: [x, 0.2, 2.82], axis: [0, 0.2, 1] });
    strut(mb, [x, -0.4, 2.75], [x, 0.16, 2.8], 0.025, { bone: col, uv: sw.yoke, segments: 8, mat: 'interior' });
    yokes.push([name, `${name}col`]);
    emitBox(inner, [x, 0.2, 2.82], [0.1, 0.07, 0.06], { uv: sw.yoke, bone: b });
    pipe(mb, [[x - 0.17, 0.32, 2.84], [x - 0.16, 0.18, 2.83], [x - 0.06, 0.16, 2.825], [x + 0.06, 0.16, 2.825], [x + 0.16, 0.18, 2.83], [x + 0.17, 0.32, 2.84]], 0.018, { bone: b, uv: sw.yoke, segments: 8, mat: 'interior' });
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
      drawPFD(g, ...DUS.pfdL, I);
      drawND(g, ...DUS.ndL, I);
      drawEICAS(g, ...DUS.eicas, I);
      drawND(g, ...DUS.ndR, I);
      drawPFD(g, ...DUS.pfdR, I);
    },
    animate(vs, st) {
      for (const [w, c] of yokes) {
        hingeCol(b[c], vs.elevator);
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

const _q = new THREE.Quaternion();
function hingeCol(bone, elev) {
  // pull (+elevator) tilts the column aft toward the pilot
  bone.quaternion.copy(bone.userData.restQuaternion);
  bone.quaternion.multiply(_q.setFromAxisAngle(bone.userData.axis, elev * 10 * DEG));
}

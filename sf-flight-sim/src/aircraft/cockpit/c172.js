// Cessna 172 cockpit: upholstered cabin shell with the real window openings, classic six-pack
// panel (live needles), avionics stack, glareshield, two yokes, seats, throttle/mixture, compass.
// MODEL coordinates (see models/c172.js).
import * as THREE from 'three';
import { ModelBuilder, emitSurface, loftFn, linspace, emitBox, patchFn, pose } from '../build/geom.js';
import { Atlas } from '../build/atlas.js';
import { strut, pipe } from '../build/parts.js';
import { c172Section, c172TopAt, C172_WINDOWS } from '../models/c172.js';
import { drawSteamStatic, drawSteamDynamic, makeCanvas } from './instruments.js';
import { interiorMaterials, canvasTexture, cutWindows } from './common.js';

const PANEL = { x0: -0.53, x1: 0.53, y0: -0.2, y1: 0.42, z: 1.4, W: 1024, H: 600 };
const DEG = Math.PI / 180;

export function buildC172Cockpit(model, ctx) {
  const renderer = ctx?.renderer;
  const atlas = new Atlas(2048);
  const shellL = atlas.region('shellL', 0, 0, 2048, 680, 0.95, 3.85, -0.62, 1.06);
  const shellR = atlas.region('shellR', 0, 680, 2048, 680, 3.85, 0.95, -0.62, 1.06);
  const sw = {
    seat: atlas.swatch('seat', '#4f535a', 0.9, 0),
    seatDark: atlas.swatch('seatDark', '#3a3d42', 0.9, 0),
    black: atlas.swatch('black', '#121314', 0.7, 0.05),
    glare: atlas.swatch('glare', '#17181a', 0.95, 0),
    chrome: atlas.swatch('chrome', '#c9ccd0', 0.2, 1),
    yoke: atlas.swatch('yoke', '#1d1e20', 0.45, 0.1),
    red: atlas.swatch('red', '#a3221b', 0.4, 0),
    panelLow: atlas.swatch('panelLow', '#2c2e31', 0.7, 0.1),
    visor: atlas.swatch('visor', '#bfb49d', 0.8, 0),
    compass: atlas.swatch('compass', '#0e0f10', 0.4, 0.2),
    carpet: atlas.swatch('carpet', '#2e2b28', 1, 0),
  };
  // cabin walls
  for (const reg of [shellL, shellR]) {
    reg.fill('#8d8a83', 0.9, 0);
    reg.rect(0.95, -0.62, 3.85, -0.36, '#302d2a', [0.7, 1, 0]); // carpet
    reg.rect(0.95, 0.9, 3.85, 1.06, '#c9c2b2', [1, 0.9, 0]); // headliner
    // door trim panel with armrest and handle
    reg.roundRect(2.1, 0.02, 1.3, 0.72, 0.05, '#7a766e', [0.8, 0.9, 0]);
    reg.rect(1.6, 0.1, 2.74, 0.16, '#3c3a37', [0.7, 0.8, 0]);
    reg.rect(2.58, 0.24, 2.68, 0.27, '#b8bbbe', [1, 0.25, 1]);
    // window seals (dark rubber) — drawn wider, then the openings are cut out
    for (const w of Object.values(C172_WINDOWS)) reg.line([...w, w[0]], 0.035, '#1c1c1c', [0.6, 0.8, 0]);
    // firewall / kick panel area
    reg.rect(0.95, -0.62, 1.42, 0.38, '#3a3b3d', [0.6, 0.8, 0]);
  }
  const omni = [];
  for (let z = 3.5; z <= 4.12; z += 0.02) omni.push([z, c172TopAt(z) + 0.04]);
  for (let z = 4.12; z >= 3.5; z -= 0.02) omni.push([z, c172TopAt(z) - 0.13 - 0.05 * Math.sin(((z - 3.5) / 0.62) * Math.PI)]);
  const cuts = [...Object.values(C172_WINDOWS), omni];
  cutWindows(shellL, cuts);
  cutWindows(shellR, cuts);

  // instrument panel canvas
  const panelCanvas = makeCanvas(PANEL.W, PANEL.H);
  const bgCanvas = makeCanvas(PANEL.W, PANEL.H);
  const pxX = (x) => ((x - PANEL.x0) / (PANEL.x1 - PANEL.x0)) * PANEL.W;
  const pxY = (y) => ((PANEL.y1 - y) / (PANEL.y1 - PANEL.y0)) * PANEL.H;
  const R = 37;
  const layout = {
    asi: { x: pxX(-0.36), y: pxY(0.26), r: R },
    ai: { x: pxX(-0.27), y: pxY(0.26), r: R },
    alt: { x: pxX(-0.18), y: pxY(0.26), r: R },
    tc: { x: pxX(-0.36), y: pxY(0.165), r: R },
    hi: { x: pxX(-0.27), y: pxY(0.165), r: R },
    vsi: { x: pxX(-0.18), y: pxY(0.165), r: R },
    tach: { x: pxX(-0.08), y: pxY(0.13), r: 31 },
  };
  if (bgCanvas) paintPanelBackground(bgCanvas.getContext('2d'), layout, pxX, pxY);
  const panelTex = canvasTexture(panelCanvas, renderer);
  const tex = atlas.toTextures(renderer);
  const mats = interiorMaterials({ map: tex.map, panelTex, name: 'c172' });

  // ---- geometry ----------------------------------------------------------------------------
  const mb = new ModelBuilder();
  const inner = mb.buf('interior');
  const shell = loftFn(0.95, 3.85, c172Section);
  const inward = (p) => {
    const S = c172Section(p.z, {});
    return new THREE.Vector3(-p.x, S.yc - p.y, 0);
  };
  const ss = linspace(46);
  emitSurface(inner, shell, ss, linspace(25, 0, 0.5), { uv: (p, s, t, out) => shellR.uv(p.z, p.y, out), expect: { s: 0.5, t: 0.25, dir: inward } });
  emitSurface(inner, shell, ss, linspace(25, 0.5, 1), { uv: (p, s, t, out) => shellL.uv(p.z, p.y, out), expect: { s: 0.5, t: 0.75, dir: inward } });
  // rear bulkhead behind the baggage area
  emitSurface(inner, (s, t, out) => {
    const S = c172Section(3.84, {});
    out.set((t - 0.5) * 2 * S.w * 0.95, S.yb + (S.yt - S.yb) * s, 3.84);
  }, linspace(2), linspace(2), { uv: sw.seatDark, expect: { s: 0.5, t: 0.5, dir: [0, 0, -1] } });

  // panel (curved, facing aft) — its own material
  const pbuf = mb.buf('panel');
  const panelFn = (s, t, out) => {
    const x = PANEL.x0 + (PANEL.x1 - PANEL.x0) * s;
    const y = PANEL.y0 + (PANEL.y1 - PANEL.y0) * t;
    out.set(x, y, PANEL.z + 0.07 * (x / 0.53) ** 2);
  };
  emitSurface(pbuf, panelFn, linspace(12), linspace(2), {
    uv: (p, s, t, out) => {
      out[0] = s;
      out[1] = t;
      return out;
    },
    expect: { s: 0.5, t: 0.5, dir: [0, 0, 1] },
  });
  // glareshield (padded, overhangs the panel), lower panel, knee bolster
  strut(mb, [-0.56, 0.445, 1.36], [0.56, 0.445, 1.36], [0.13, 0.04], { uv: sw.glare, side: [0, 0, 1], segments: 12, mat: 'interior' });
  emitBox(inner, [0, -0.36, 1.46], [1.1, 0.32, 0.12], { uv: sw.panelLow });
  emitBox(inner, [0, -0.02, 1.43], [0.2, 0.3, 0.06], { uv: sw.panelLow }); // avionics stack depth
  // yokes
  const yokes = [];
  for (const x of [-0.27, 0.27]) {
    const name = x < 0 ? 'yokeL' : 'yokeR';
    const b = mb.addBone(name, { parent: 'root', pivot: [x, 0.08, 1.62], axis: [0, 0, 1] });
    yokes.push(name);
    strut(mb, [x, 0.08, 1.4], [x, 0.08, 1.63], 0.011, { bone: b, uv: sw.chrome, segments: 8, mat: 'interior' });
    emitBox(inner, [x, 0.08, 1.64], [0.07, 0.05, 0.05], { uv: sw.yoke, bone: b });
    pipe(mb, [[x - 0.13, 0.15, 1.66], [x - 0.12, 0.06, 1.65], [x - 0.04, 0.05, 1.645], [x + 0.04, 0.05, 1.645], [x + 0.12, 0.06, 1.65], [x + 0.13, 0.15, 1.66]], 0.016, { bone: b, uv: sw.yoke, segments: 8, mat: 'interior' });
  }
  // throttle + mixture
  const thr = mb.addBone('throttle', { parent: 'root', pivot: [-0.02, -0.12, 1.46], axis: [0, 0, 1] });
  strut(mb, [-0.02, -0.12, 1.42], [-0.02, -0.12, 1.5], 0.005, { bone: thr, uv: sw.chrome, segments: 6, mat: 'interior' });
  strut(mb, [-0.02, -0.12, 1.5], [-0.02, -0.12, 1.53], 0.017, { bone: thr, uv: sw.black, segments: 10, mat: 'interior' });
  strut(mb, [0.06, -0.12, 1.42], [0.06, -0.12, 1.49], 0.005, { uv: sw.chrome, segments: 6, mat: 'interior' });
  strut(mb, [0.06, -0.12, 1.49], [0.06, -0.12, 1.515], 0.015, { uv: sw.red, segments: 10, mat: 'interior' });
  // seats (front pair + rear bench)
  for (const x of [-0.27, 0.27]) {
    emitBox(inner, [x, -0.38, 2.36], [0.46, 0.13, 0.5], { uv: sw.seat });
    const back = new THREE.Matrix4().makeRotationX(-12 * DEG).setPosition(x, 0.02, 2.66);
    emitBox(inner, [0, 0, 0], [0.46, 0.66, 0.1], { uv: sw.seat, xform: back });
    const head = new THREE.Matrix4().makeRotationX(-12 * DEG).setPosition(x, 0.42, 2.74);
    emitBox(inner, [0, 0, 0], [0.26, 0.16, 0.09], { uv: sw.seatDark, xform: head });
  }
  emitBox(inner, [0, -0.36, 3.22], [1.0, 0.13, 0.46], { uv: sw.seat });
  emitBox(inner, [0, 0.02, 3.5], [1.0, 0.62, 0.1], { uv: sw.seat, xform: null });
  // compass + sun visors
  // compass hanging from the windshield top centre + its bracket
  emitBox(inner, [0, 0.905, 1.83], [0.055, 0.045, 0.05], { uv: sw.compass });
  emitBox(inner, [0, 0.95, 1.85], [0.02, 0.05, 0.02], { uv: sw.compass });
  for (const x of [-0.27, 0.27]) {
    const m = new THREE.Matrix4().makeRotationX(35 * DEG).setPosition(x, 0.93, 1.9);
    emitBox(inner, [0, 0, 0], [0.34, 0.015, 0.14], { uv: sw.visor, xform: m });
  }
  // floor
  emitSurface(inner, patchFn([-0.5, -0.5, 1.45], [0.5, -0.5, 1.45], [0.5, -0.5, 3.6], [-0.5, -0.5, 3.6]), linspace(2), linspace(2), { uv: sw.carpet, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });

  const built = mb.build({ interior: mats.interior, panel: mats.panel }, { castShadow: false, receiveShadow: true });
  built.group.name = 'cockpit-c172';
  const b = built.bones;

  const g = panelCanvas?.getContext('2d');
  return {
    root: built.group,
    textures: panelTex ? [panelTex] : [],
    panelMaterial: mats.panel,
    emissiveDay: 0.18,
    emissiveNight: 0.75,
    redraw(I) {
      if (!g) return;
      g.drawImage(bgCanvas, 0, 0);
      drawSteamDynamic(g, layout, I);
    },
    animate(vs, st) {
      const pitch = -vs.elevator * 0.07; // pull = aft (+z)
      for (const n of yokes) pose(b[n], b[n].userData.axis, -vs.aileron * 45 * DEG, 0, 0, -pitch);
      pose(b.throttle, b.throttle.userData.axis, 0, 0, 0, -(st.throttle ?? 0) * 0.06 + 0.03);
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

function paintPanelBackground(g, L, pxX, pxY) {
  const W = PANEL.W;
  const H = PANEL.H;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#303236');
  grad.addColorStop(1, '#232427');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // subtle panel texture
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`;
    g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  // instrument cut-outs shadows
  drawSteamStatic(g, L);
  // avionics stack
  const ax = pxX(-0.075);
  const aw = pxX(0.075) - ax;
  const boxes = [
    ['COM1 124.850  118.300', '#39d35a'],
    ['NAV1 110.90   113.70', '#39d35a'],
    ['XPDR 1200  ALT', '#f0a64a'],
    ['GPS  KSFO  28R', '#39c1f0'],
  ];
  boxes.forEach(([txt, col], i) => {
    const y = pxY(0.38) + i * 70;
    g.fillStyle = '#141516';
    g.fillRect(ax, y, aw, 58);
    g.fillStyle = '#050606';
    g.fillRect(ax + 10, y + 12, aw - 20, 22);
    g.fillStyle = col;
    g.font = '700 15px "Courier New", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(txt, ax + aw / 2, y + 23);
    g.fillStyle = '#555';
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.arc(ax + 18 + k * ((aw - 36) / 3), y + 46, 5, 0, Math.PI * 2);
      g.fill();
    }
  });
  // engine cluster (left)
  const labels = ['FUEL L', 'FUEL R', 'OIL T', 'OIL P', 'EGT', 'VAC'];
  labels.forEach((t, i) => {
    const x = pxX(-0.5) + (i % 2) * 52;
    const y = pxY(0.33) + Math.floor(i / 2) * 58;
    g.fillStyle = '#0d0e0f';
    g.fillRect(x, y, 46, 50);
    g.strokeStyle = '#ddd';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(x + 23, y + 34, 16, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
    g.fillStyle = '#2fae4a';
    g.fillRect(x + 12, y + 17, 22, 3);
    g.fillStyle = '#ddd';
    g.font = '700 9px Arial';
    g.textAlign = 'center';
    g.fillText(t, x + 23, y + 44);
    g.save();
    g.translate(x + 23, y + 34);
    g.rotate(-0.4 + Math.random() * 0.8);
    g.fillStyle = '#fff';
    g.fillRect(-1, -15, 2, 15);
    g.restore();
  });
  // switch row + labels
  const sw = ['MASTER', 'AVIONICS', 'BCN', 'LAND', 'TAXI', 'NAV', 'STROBE', 'PITOT'];
  sw.forEach((t, i) => {
    const x = pxX(-0.48) + i * 46;
    const y = pxY(-0.08);
    g.fillStyle = '#e8e8e8';
    g.fillRect(x + 12, y, 10, 22);
    g.fillStyle = '#b02a22';
    if (i < 2) g.fillRect(x + 12, y, 10, 8);
    g.fillStyle = '#ddd';
    g.font = '700 9px Arial';
    g.textAlign = 'center';
    g.fillText(t, x + 17, y + 34);
  });
  // flap switch + indicator (right of the stack)
  g.fillStyle = '#ddd';
  g.fillRect(pxX(0.11), pxY(0.02), 14, 34);
  g.font = '700 10px Arial';
  g.fillText('FLAPS', pxX(0.11) + 7, pxY(0.02) + 48);
  // right side: glove box + placards
  g.fillStyle = '#26282b';
  g.fillRect(pxX(0.22), pxY(0.3), pxX(0.48) - pxX(0.22), pxY(0.02) - pxY(0.3));
  g.strokeStyle = '#3c3f44';
  g.lineWidth = 2;
  g.strokeRect(pxX(0.22), pxY(0.3), pxX(0.48) - pxX(0.22), pxY(0.02) - pxY(0.3));
  g.fillStyle = '#999';
  g.font = '700 12px Arial';
  g.fillText('SKYHAWK  N172SF', pxX(0.35), pxY(0.36));
  g.font = '400 9px Arial';
  g.fillText('THIS AIRPLANE MUST BE OPERATED IN THE UTILITY CATEGORY', pxX(0.35), pxY(-0.14));
  void H;
}

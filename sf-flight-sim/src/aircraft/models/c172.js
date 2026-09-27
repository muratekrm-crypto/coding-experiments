// Cessna 172S Skyhawk — exterior model, livery and animation.
// All numbers in meters, body frame (+X right, +Y up, -Z nose), matching src/aircraft/defs.

import * as THREE from 'three';
import { DEG, pchip, loft, stations, sectionFromLines, lathe, tube, ellipsoid, cylinder, wheel, mergeGeoms, setUV, frameMatrix, roundedBox, smoothstep } from './core/geom.js';
import { Surface, sectionLoop, flapLoop, patch, patchFrames, framesBetween, tipFrames, hinge } from './core/wing.js';
import { ModelBuilder, setRot, setOffset, setScale } from './core/builder.js';
import { Atlas, makeCanvas, canvasTex, heightToNormal, paintMaterial, glassMaterial, commonMaterials, physText, polyPath, rng, maxAniso, stdMaterial } from './core/materials.js';
import { LightRig } from './core/lights.js';
import { GEAR_CFG, wheelLift, interpDetents, num, makePropDisc } from './common.js';

// ------------------------------------------------------------------------------ fuselage lines
const LINES = {
  top: [[-1.99, 0.235], [-1.94, 0.262], [-1.86, 0.285], [-1.6, 0.31], [-1.2, 0.345], [-0.98, 0.365], [-0.9, 0.43], [-0.75, 0.585],
    [-0.6, 0.73], [-0.47, 0.85], [-0.38, 0.905], [-0.25, 0.93], [0.4, 0.935], [1.15, 0.925], [1.35, 0.875], [1.7, 0.75], [2.05, 0.62],
    [2.35, 0.545], [3.0, 0.49], [4.0, 0.445], [5.0, 0.4], [5.5, 0.37], [5.76, 0.34]],
  bot: [[-1.99, -0.195], [-1.94, -0.27], [-1.86, -0.33], [-1.72, -0.39], [-1.45, -0.45], [-1.0, -0.52], [-0.5, -0.585], [0.0, -0.615],
    [0.9, -0.62], [1.5, -0.555], [2.0, -0.45], [2.6, -0.31], [3.4, -0.14], [4.2, -0.01], [5.0, 0.1], [5.5, 0.165], [5.76, 0.2]],
  half: [[-1.99, 0.215], [-1.955, 0.30], [-1.91, 0.355], [-1.85, 0.39], [-1.72, 0.415], [-1.5, 0.44], [-1.2, 0.475], [-1.0, 0.505],
    [-0.8, 0.535], [-0.5, 0.56], [1.0, 0.56], [1.5, 0.52], [2.0, 0.45], [3.0, 0.305], [4.0, 0.2], [5.0, 0.13], [5.5, 0.1], [5.76, 0.075]],
  mid: [[-1.99, 0.5], [-1.8, 0.55], [-1.0, 0.56], [-0.6, 0.5], [0.0, 0.47], [1.0, 0.47], [2.0, 0.5], [5.76, 0.5]],
  nt: [[-1.99, 2.0], [-1.8, 2.3], [-1.0, 2.5], [-0.6, 3.0], [0.0, 3.3], [1.2, 3.3], [2.2, 2.7], [4.0, 2.3], [5.76, 2.1]],
  nb: [[-1.99, 2.0], [-1.8, 2.2], [-1.0, 2.5], [-0.5, 3.1], [1.0, 3.1], [2.0, 2.6], [4.0, 2.2], [5.76, 2.0]],
};

// Window openings in side-projection coordinates (z, y), same on both sides.
export const C172_WINDOWS = {
  windshield: [[-1.0, 0.405], [-0.955, 0.3], [-0.82, 0.205], [-0.66, 0.175], [-0.435, 0.875], [-0.4, 0.96], [-1.0, 0.96]],
  door: [[-0.6, 0.165], [-0.385, 0.865], [0.3, 0.865], [0.31, 0.15]],
  rear: [[0.39, 0.15], [0.385, 0.865], [1.05, 0.865], [1.42, 0.5], [1.42, 0.2]],
  back: [[1.2, 0.96], [1.2, 0.83], [2.1, 0.515], [2.16, 0.62]],
};
const FUS = { z0: -2.02, z1: 5.82, y0: -0.68, y1: 0.98 };

function makeAtlas() {
  const A = new Atlas(2048, 2048);
  A.panel('fusL', [0, 0, 2048, 480], FUS.z0, FUS.z1, FUS.y0, FUS.y1, false);
  A.panel('fusR', [0, 480, 2048, 480], FUS.z0, FUS.z1, FUS.y0, FUS.y1, true);
  A.panel('finL', [0, 960, 640, 520], 4.2, 6.1, 0.08, 1.72, false);
  A.panel('finR', [640, 960, 640, 520], 4.2, 6.1, 0.08, 1.72, true);
  A.panel('wTR', [1280, 960, 768, 256], 0, 5.62, -1.32, 0.5, false);
  A.panel('wTL', [1280, 1216, 768, 256], 0, 5.62, -1.32, 0.5, false);
  A.panel('wBR', [1280, 1472, 768, 256], 0, 5.62, -1.32, 0.5, false);
  A.panel('wBL', [1280, 1728, 768, 256], 0, 5.62, -1.32, 0.5, false);
  A.panel('stT', [0, 1480, 640, 200], 0, 1.82, -6.1, -4.7, false);
  A.panel('stB', [640, 1480, 640, 200], 0, 1.82, -6.1, -4.7, false);
  A.panel('pantL', [0, 1680, 320, 110], -0.42, 0.62, -0.2, 0.2, false);
  A.panel('pantR', [320, 1680, 320, 110], -0.42, 0.62, -0.2, 0.2, true);
  A.panel('prop', [0, 1800, 640, 200], 0, 1.0, 0, 1, false);
  A.swatchRegion([640, 1680, 640, 368], 16);
  return A;
}

// ------------------------------------------------------------------------------ livery painter
function paintLivery(A, def, sw) {
  const L = def.livery;
  const W = A.W, H = A.H;
  const col = makeCanvas(W, H), cg = col.getContext('2d');
  const hgt = makeCanvas(W, H), hg = hgt.getContext('2d');
  const orm = makeCanvas(512, 512), og = orm.getContext('2d');
  cg.fillStyle = L.base; cg.fillRect(0, 0, W, H);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, W, H);
  og.fillStyle = 'rgb(255,82,0)'; og.fillRect(0, 0, 512, 512); // roughness 0.32, metal 0
  const R = rng(172);
  const stripeY = pchip([[-2.05, -0.02], [-1.0, -0.075], [0.0, -0.13], [1.0, -0.15], [2.0, -0.1], [3.0, 0.0], [4.0, 0.1], [5.0, 0.19], [5.9, 0.25]]);
  const band = (ctx, y0f, wf, color, zA = -2.1, zB = 5.95) => {
    ctx.beginPath();
    const N = 80;
    for (let i = 0; i <= N; i++) { const z = zA + (zB - zA) * i / N; const y = stripeY(z) + y0f(z); i ? ctx.lineTo(z, y) : ctx.moveTo(z, y); }
    for (let i = N; i >= 0; i--) { const z = zA + (zB - zA) * i / N; ctx.lineTo(z, stripeY(z) + y0f(z) + wf(z)); }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  const wNavy = (z) => 0.05 + 0.1 * smoothstep(-2, 1.5, z) + 0.05 * smoothstep(2.5, 5.6, z);
  for (const side of ['fusL', 'fusR']) {
    cg.save(); A.begin(cg, side);
    // subtle belly shading / grime
    const gr = cg.createLinearGradient(0, -0.66, 0, -0.2); gr.addColorStop(0, 'rgba(60,62,64,0.10)'); gr.addColorStop(1, 'rgba(60,62,64,0)');
    cg.fillStyle = gr; cg.fillRect(-2.1, -0.7, 8, 0.5);
    band(cg, (z) => -wNavy(z) / 2, wNavy, L.stripe1);
    band(cg, (z) => wNavy(z) / 2 + 0.022, () => 0.03, L.stripe2, -1.95, 5.95);
    band(cg, (z) => -wNavy(z) / 2 - 0.028, () => 0.012, L.stripe2, -1.2, 5.95);
    // registration
    physText(cg, A, side, L.reg, 3.35, 0.255, 0.26, { color: L.stripe1, weight: '700', stretch: 0.92 });
    // exhaust soot on lower cowl (right side mostly)
    const soot = cg.createRadialGradient(-0.9, -0.55, 0.02, -0.7, -0.55, 0.5);
    soot.addColorStop(0, side === 'fusR' ? 'rgba(40,36,30,0.35)' : 'rgba(40,36,30,0.12)'); soot.addColorStop(1, 'rgba(40,36,30,0)');
    cg.fillStyle = soot; cg.fillRect(-1.2, -0.7, 1.4, 0.4);
    // door handle + step plate
    cg.fillStyle = '#2a2d31'; cg.fillRect(0.16, 0.02, 0.09, 0.022);
    cg.fillStyle = 'rgba(30,30,30,0.5)'; cg.fillRect(-1.55, 0.18, 0.12, 0.05); // oil door latch hint
    // windows: dark seal + transparent hole
    for (const k in C172_WINDOWS) {
      polyPath(cg, C172_WINDOWS[k], 0.045);
      cg.lineWidth = 0.028; cg.strokeStyle = '#2b2e33'; cg.stroke();
    }
    cg.globalCompositeOperation = 'destination-out';
    for (const k in C172_WINDOWS) { polyPath(cg, C172_WINDOWS[k], 0.045); cg.fill(); }
    cg.globalCompositeOperation = 'source-over';
    cg.restore();

    // height map: panel lines & rivets
    hg.save(); A.begin(hg, side);
    const seam = (pts, w = 0.006, v = 70) => { hg.beginPath(); pts.forEach((p, i) => (i ? hg.lineTo(p[0], p[1]) : hg.moveTo(p[0], p[1]))); hg.lineWidth = w; hg.strokeStyle = `rgb(${v},${v},${v})`; hg.stroke(); };
    const rivets = (z0, y0, z1, y1, step = 0.035) => {
      const n = Math.max(1, Math.round(Math.hypot(z1 - z0, y1 - y0) / step));
      hg.fillStyle = 'rgb(160,160,160)';
      for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, y = y0 + (y1 - y0) * i / n; hg.fillRect(z - 0.003, y - 0.003, 0.006, 0.006); }
    };
    seam([[-1.0, -0.62], [-1.0, 0.37]]); seam([[-1.93, -0.02], [-1.0, -0.02]]); // firewall + cowl split
    seam([[-1.75, 0.3], [-1.35, 0.33]], 0.004);
    polyPath(hg, [[-0.62, -0.57], [-0.62, 0.9], [0.33, 0.9], [0.33, -0.57]], 0.05); hg.lineWidth = 0.009; hg.strokeStyle = 'rgb(55,55,55)'; hg.stroke();
    for (const z of [1.62, 2.4, 3.2, 4.0, 4.8, 5.45]) { seam([[z, -0.7], [z, 0.96]], 0.004, 96); rivets(z, -0.6, z, 0.9); }
    for (const y of [-0.3, 0.12]) { seam([[0.33, y], [5.8, y + (y < 0 ? 0.35 : 0.2)]], 0.004, 100); }
    for (const z of [-0.65, 0.36, 1.5]) rivets(z, -0.6, z, 0.12);
    rivets(-0.95, -0.25, 5.7, 0.05, 0.05);
    hg.restore();
  }
  // ---- fin & rudder
  for (const side of ['finL', 'finR']) {
    cg.save(); A.begin(cg, side);
    cg.beginPath();
    cg.moveTo(4.15, 0.1); cg.lineTo(6.15, 0.1); cg.lineTo(6.15, 0.42);
    cg.bezierCurveTo(5.6, 0.45, 5.2, 0.62, 4.95, 1.05); cg.lineTo(4.85, 1.05); cg.bezierCurveTo(5.05, 0.6, 5.3, 0.42, 4.15, 0.36); cg.closePath();
    cg.fillStyle = L.stripe1; cg.fill();
    cg.beginPath(); cg.moveTo(6.15, 0.47); cg.bezierCurveTo(5.62, 0.5, 5.28, 0.68, 5.06, 1.08); cg.lineTo(5.0, 1.1);
    cg.bezierCurveTo(5.22, 0.66, 5.6, 0.47, 6.15, 0.44); cg.closePath(); cg.fillStyle = L.stripe2; cg.fill();
    cg.restore();
    hg.save(); A.begin(hg, side);
    for (let y = 0.45; y < 1.6; y += 0.16) { hg.fillStyle = 'rgb(150,150,150)'; for (let z = 4.4; z < 6.0; z += 0.035) hg.fillRect(z, y, 0.005, 0.005); }
    hg.restore();
  }
  // ---- wings: fuel caps, rivet lines, walk-free; wingtip accent
  for (const p of ['wTR', 'wTL', 'wBR', 'wBL']) {
    hg.save(); A.begin(hg, p);
    hg.fillStyle = 'rgb(150,150,150)';
    for (let x = 0.3; x < 5.5; x += 0.305) for (let z = -0.45; z < 1.25; z += 0.04) hg.fillRect(x, -z, 0.006, 0.006);
    for (const z of [-0.05, 0.62]) { hg.fillStyle = 'rgb(150,150,150)'; for (let x = 0.5; x < 5.4; x += 0.04) hg.fillRect(x, -z, 0.006, 0.006); }
    hg.restore();
    if (p[1] === 'T') {
      cg.save(); A.begin(cg, p);
      cg.fillStyle = '#9ea3a8'; cg.beginPath(); cg.arc(1.05, -0.1, 0.045, 0, Math.PI * 2); cg.fill();
      cg.fillStyle = '#5b6066'; cg.beginPath(); cg.arc(1.05, -0.1, 0.028, 0, Math.PI * 2); cg.fill();
      cg.restore();
    }
  }
  // ---- stabiliser rivets
  for (const p of ['stT', 'stB']) {
    hg.save(); A.begin(hg, p); hg.fillStyle = 'rgb(150,150,150)';
    for (let x = 0.2; x < 1.8; x += 0.2) for (let z = 4.75; z < 6.0; z += 0.035) hg.fillRect(x, -z, 0.005, 0.005);
    hg.restore();
  }
  // ---- wheel pants stripe
  for (const p of ['pantL', 'pantR']) {
    cg.save(); A.begin(cg, p);
    cg.fillStyle = L.stripe1; cg.fillRect(-0.5, -0.045, 1.2, 0.05);
    cg.fillStyle = L.stripe2; cg.fillRect(-0.5, 0.018, 1.2, 0.018);
    cg.restore();
  }
  // ---- propeller: front (b 0.5..1) grey with tip bands; back (b 0..0.5) matte black
  cg.save(); A.begin(cg, 'prop');
  cg.fillStyle = '#8f959b'; cg.fillRect(0, 0.5, 1, 0.5);
  cg.fillStyle = '#161718'; cg.fillRect(0, 0, 1, 0.5);
  for (const [r0, r1, c] of [[0.955, 1.01, '#d11f2a'], [0.91, 0.955, '#f2f2f2'], [0.865, 0.91, '#d11f2a']]) { cg.fillStyle = c; cg.fillRect(r0, 0, r1 - r0, 1); }
  cg.restore();
  og.save(); og.setTransform(512 / W, 0, 0, 512 / H, 0, 0);
  A.begin(og, 'prop', 512 / W);
  og.fillStyle = 'rgb(255,60,120)'; og.fillRect(0, 0.5, 1, 0.5);
  og.fillStyle = 'rgb(255,200,0)'; og.fillRect(0, 0, 1, 0.5);
  og.restore();
  // swatches (albedo + orm)
  A.paintSwatches(cg, 1, (s) => s.color);
  A.paintSwatches(og, 512 / W, (s) => (s.metal ? 'rgb(255,90,255)' : s.rough ? `rgb(255,${s.rough},0)` : 'rgb(255,82,0)'));
  void sw; void R;
  return { col, hgt, orm };
}

// ------------------------------------------------------------------------------ interior shell texture
function paintInterior() {
  const A = new Atlas(1024, 512);
  A.panel('fusL', [0, 0, 1024, 256], FUS.z0, FUS.z1, FUS.y0, FUS.y1, false);
  A.panel('fusR', [0, 256, 1024, 256], FUS.z0, FUS.z1, FUS.y0, FUS.y1, true);
  const c = makeCanvas(1024, 512), g = c.getContext('2d');
  for (const side of ['fusL', 'fusR']) {
    g.save(); A.begin(g, side);
    const gr = g.createLinearGradient(0, -0.65, 0, 0.95);
    gr.addColorStop(0, '#2a2927'); gr.addColorStop(0.18, '#3a3834'); gr.addColorStop(0.2, '#8d8578'); gr.addColorStop(0.62, '#a39a8c'); gr.addColorStop(0.66, '#b9b3aa'); gr.addColorStop(1, '#c9c4bc');
    g.fillStyle = gr; g.fillRect(-2.1, -0.7, 8, 1.7);
    g.fillStyle = '#5c574f'; g.fillRect(-0.55, -0.02, 0.75, 0.06);   // armrest
    g.fillStyle = '#2f2d2a'; g.fillRect(0.02, 0.0, 0.1, 0.03);       // handle
    for (const k in C172_WINDOWS) { polyPath(g, C172_WINDOWS[k], 0.045); g.lineWidth = 0.035; g.strokeStyle = '#2b2a28'; g.stroke(); }
    g.globalCompositeOperation = 'destination-out';
    for (const k in C172_WINDOWS) { polyPath(g, C172_WINDOWS[k], 0.045); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    g.restore();
  }
  return { atlas: A, canvas: c };
}

// ------------------------------------------------------------------------------ build
export function buildC172(def, engine) {
  const G = def.geometry;
  const A = makeAtlas();
  const B = new ModelBuilder();
  const sec = sectionFromLines(LINES);
  const white = A.swatch('white', def.livery.base);
  const navy = A.swatch('navy', def.livery.stripe1);
  const red = A.swatch('red', def.livery.stripe2);
  const blackS = A.swatch('black', '#101112');
  const redLens = A.swatch('redLens', '#b0141c');
  const greenLens = A.swatch('greenLens', '#1a9a44');
  const clearLens = A.swatch('clearLens', '#dfe6ea');
  A._sw.map.clearLens.rough = 20; A._sw.map.redLens.rough = 30; A._sw.map.greenLens.rough = 30;

  // ---- fuselage shell (alpha-tested windows)
  const zs = stations([
    { a: -1.99, b: -1.84, n: 9, cluster: 'a' }, { a: -1.84, b: -1.0, n: 12 }, { a: -1.0, b: -0.3, n: 14 },
    { a: -0.3, b: 1.15, n: 14 }, { a: 1.15, b: 2.35, n: 14 }, { a: 2.35, b: 5.76, n: 22 },
  ]);
  B.add('paint', loft({ zs, section: sec, seg: 14, uv: A.loftUV('fusL', 'fusR'), capStart: true, capEnd: true }));
  // glass (inset) and interior shell
  const inset = (d) => (z) => { const s = sec(z); return { ...s, w: s.w - d, yt: s.yt - d, yb: s.yb + d }; };
  const gz = stations([{ a: -1.02, b: 2.18, n: 40 }]);
  B.add('glass', loft({ zs: gz, section: inset(0.004), seg: 14 }));
  const IN = paintInterior();
  const iz = stations([{ a: -0.97, b: 2.25, n: 36 }]);
  const ishell = loft({ zs: iz, section: inset(0.016), seg: 14, uv: IN.atlas.loftUV('fusL', 'fusR'), capEnd: true });
  B.add('interior', ishell);

  // ---- spinner + prop
  B.addBone('prop', { pivot: [0, 0.02, -2.18], axis: [0, 0, -1] });
  const spin = lathe([[0.0005, -2.305], [0.05, -2.29], [0.1, -2.255], [0.14, -2.205], [0.172, -2.14], [0.193, -2.075], [0.203, -2.02], [0.205, -1.995, true], [0.19, -1.99], [0.0005, -1.99]],
    { segs: 32, uv: () => white });
  spin.translate(0, 0.02, 0);
  B.add('paint', spin, 'prop');
  const blades = [];
  const bladeSt = [];
  const Rp = G.props[0].diameter / 2;
  for (const [f, ch, pitch, t] of [[0.12, 0.07, 58, 0.5], [0.2, 0.115, 45, 0.24], [0.35, 0.155, 30, 0.13], [0.55, 0.15, 21, 0.1], [0.75, 0.13, 16.5, 0.085], [0.9, 0.105, 14, 0.075], [0.975, 0.07, 13, 0.07]]) {
    const r = f * Rp, tw = -(90 - pitch);
    const C = new THREE.Vector3(Math.sin(tw * DEG), 0, Math.cos(tw * DEG));
    bladeSt.push({ le: [-0.3 * ch * C.x, r, -2.18 - 0.3 * ch * C.z], chord: ch, twist: tw, t, m: 0.03, p: 0.35 });
  }
  const bs = new Surface(bladeSt, { side: 1 });
  const bl = patchFrames([...framesBetween(bs, 0, bs.n - 1), ...tipFrames(bs.frame(bs.n - 1), { k: 4, r: 0.03, trimLE: 0.3, trimTE: 0.2 })],
    (fr) => sectionLoop(fr, 10), { capA: true, uv: (P, tag, fr, x) => A.uv('prop', Math.hypot(P.x, P.y - 0.02) / Rp, tag >= 0 ? 0.55 + x * 0.4 : 0.05 + x * 0.4) });
  bl.translate(0, 0.02, 0);
  blades.push(bl, bl.clone().rotateZ(Math.PI).translate(0, 0.04, 0));
  B.addBone('blades', { parent: 'prop', pivot: [0, 0.02, -2.18], axis: [0, 0, -1] });
  for (const b of blades) B.add('paint', b, 'blades');

  // ---- cowl details
  for (const s of [-1, 1]) B.add('black', ellipsoid([s * 0.255, 0.05, -1.925], [0.095, 0.07, 0.035], 16, 10));
  B.add('black', ellipsoid([0, -0.235, -1.905], [0.085, 0.035, 0.03], 14, 8));
  B.add('dark', tube([[0.2, -0.46, -1.08], [0.21, -0.57, -1.02], [0.23, -0.63, -0.93]], 0.024, { segs: 10 }));

  // ---- wings
  const dih = Math.tan(G.wing.dihedralDeg * DEG), inc = G.wing.incidenceDeg, wo = G.wing.washoutDeg;
  const wingSt = (s) => [
    { le: [0, 0.95, -0.42], chord: 1.63, twist: inc, t: 0.12 },
    { le: [s * 2.55, 0.95 + 2.55 * dih, -0.42], chord: 1.63, twist: inc - wo * 2.55 / 5.35, t: 0.12 },
    { le: [s * 5.35, 0.95 + 5.35 * dih, 0.09], chord: 1.12, twist: inc - wo, t: 0.12 },
  ];
  const flapLen = 0.3 * 1.63, ailLen = 0.37;
  const wingParts = {};
  for (const s of [1, -1]) {
    const S = new Surface(wingSt(s), { side: s, m: 0.02, p: 0.4 });
    const nm = s > 0 ? 'R' : 'L';
    const uvW = (P, tag) => A.uv(tag < 0 ? 'wB' + nm : 'wT' + nm, Math.abs(P.x), -P.z);
    const uF0 = S.uAt(0.6), uF1 = S.uAt(3.1), uA1 = S.uAt(5.3);
    const bL = 1 - flapLen / 1.63, bU = bL + 0.075;
    B.add('paint', patch(S, 0, uF0, (fr) => sectionLoop(fr, 22), { uv: uvW, capB: true }));
    B.add('paint', patch(S, uF0, uF1, (fr) => sectionLoop(fr, 22, { b: bU, bL, close: 'cove' }), { uv: uvW, capA: true, capB: true }));
    B.add('paint', patch(S, uF1, uA1, (fr) => sectionLoop(fr, 22, { b: 1 - ailLen / fr.chord - 0.012 }), { uv: uvW, capA: true, capB: true }));
    B.add('paint', patch(S, uA1, S.n - 1, (fr) => sectionLoop(fr, 22), { uv: uvW, capA: true }));
    B.add('paint', patchFrames([S.frame(S.n - 1), ...tipFrames(S.frame(S.n - 1), { k: 6, r: 0.16, droop: 0.075, trimLE: 0.1, trimTE: 0.05 })],
      (fr) => sectionLoop(fr, 22), { uv: uvW }));
    // flap (Fowler) & aileron
    const hf = hinge(S, uF0, uF1, () => bL + 0.02, 0);
    B.addBone('flap' + nm, { pivot: hf.pivot, axis: hf.axis, up: hf.up });
    B.add('paint', patch(S, uF0 + 0.002, uF1 - 0.002, (fr) => flapLoop(fr, 16, bL, bU, 0.008), { uv: uvW, capA: true, capB: true }), 'flap' + nm);
    const ha = hinge(S, uF1, uA1, (fr) => 1 - ailLen / fr.chord + yt0(fr), 0);
    B.addBone('ail' + nm, { pivot: ha.pivot, axis: ha.axis, up: ha.up });
    B.add('paint', patch(S, uF1 + 0.003, uA1 - 0.003, (fr) => sectionLoop(fr, 14, { a: 1 - ailLen / fr.chord }), { uv: uvW, capA: true, capB: true }), 'ail' + nm);
    wingParts[nm] = { S, hf };
    // wingtip light housing + lens
    const tipFr = S.frame(S.n - 1);
    const lensP = [s * 5.5, 0.985, -0.03];
    B.add('paint', setUV(ellipsoid([s * 5.47, 0.99, 0.0], [0.05, 0.035, 0.12], 12, 8), s > 0 ? greenLens : redLens));
    B.add('lens', ellipsoid(lensP, [0.035, 0.03, 0.05], 10, 8));
    void tipFr;
    // strut
    const wa = [s * 2.5, 0.9, -0.07], fa = [s * 0.54, -0.43, 0.04];
    const pts = [];
    for (let i = 0; i <= 8; i++) pts.push([fa[0] + (wa[0] - fa[0]) * i / 8, fa[1] + (wa[1] - fa[1]) * i / 8, fa[2] + (wa[2] - fa[2]) * i / 8]);
    B.add('paint', setUV(tube(pts, (f) => [0.052 * (1 - 0.15 * Math.abs(f - 0.5)), 0.019], { side: [0, 0, 1], segs: 12 }), white));
    B.add('paint', setUV(ellipsoid(wa, [0.07, 0.035, 0.11]), white));
    B.add('paint', setUV(ellipsoid(fa, [0.06, 0.05, 0.1]), white));
    // step on strut / main gear leg area
  }
  function yt0() { return 0; }
  // landing / taxi light lens in left LE
  B.add('lens', ellipsoid([-2.2, 0.935, -0.43], [0.16, 0.05, 0.035], 14, 8));
  B.add('paint', setUV(ellipsoid([-2.2, 0.935, -0.405], [0.15, 0.045, 0.02], 12, 6), clearLens));
  // pitot tube under left wing
  B.add('metal', tube([[-3.4, 0.97, -0.18], [-3.4, 0.9, -0.2], [-3.4, 0.9, -0.52]], 0.009, { segs: 8, caps: true }));

  // ---- horizontal stabiliser + elevator (single bone, straight hinge)
  const elevLen = 0.5;
  for (const s of [1, -1]) {
    const S = new Surface([
      { le: [0, 0.28, 4.75], chord: 1.25, t: 0.09 },
      { le: [s * 1.725, 0.28, 5.15], chord: 0.85, t: 0.09 },
    ], { side: s });
    const nm = s > 0 ? 'R' : 'L';
    const uvS = (P, tag) => A.uv(tag < 0 ? 'stB' : 'stT', Math.abs(P.x), -P.z);
    B.add('paint', patch(S, 0, 1, (fr) => sectionLoop(fr, 16, { b: 1 - elevLen / fr.chord - 0.01 }), { uv: uvS, capB: true }));
    B.add('paint', patchFrames([S.frame(1), ...tipFrames(S.frame(1), { k: 5, r: 0.07, trimLE: 0.12, trimTE: 0.03 })], (fr) => sectionLoop(fr, 16, { b: 1 - elevLen / fr.chord - 0.01 }), { uv: uvS }));
    if (s > 0) {
      const he = hinge(S, 0.05, 1, (fr) => 1 - elevLen / fr.chord, 0);
      B.addBone('elev', { pivot: [0, he.pivot.y, he.pivot.z], axis: [1, 0, 0] });
    }
    B.add('paint', patch(S, 0.07, 1, (fr) => sectionLoop(fr, 12, { a: 1 - elevLen / fr.chord }), { uv: uvS, capA: true, capB: true }), 'elev');
    void nm;
  }
  // ---- vertical fin + rudder + dorsal
  const fin = new Surface([
    { le: [0, 0.12, 4.34], chord: 1.62, t: 0.09 },
    { le: [0, 0.38, 4.47], chord: 1.48, t: 0.09 },
    { le: [0, 1.56, 5.22], chord: 0.72, t: 0.09 },
  ], { side: 1 });
  const rudLen = 0.42;
  const uvF = (P, tag) => A.uv(tag >= 0 ? 'finL' : 'finR', P.z, P.y);
  B.add('paint', patch(fin, 0, 2, (fr) => sectionLoop(fr, 16, { b: 1 - rudLen / fr.chord - 0.012 }), { uv: uvF }));
  B.add('paint', patchFrames([fin.frame(2), ...tipFrames(fin.frame(2), { k: 5, r: 0.06, trimLE: 0.08, trimTE: 0.0 })], (fr) => sectionLoop(fr, 16, { b: 1 - rudLen / fr.chord - 0.012 }), { uv: uvF }));
  const hr = hinge(fin, 0, 2, (fr) => 1 - rudLen / fr.chord, 0);
  B.addBone('rudder', { pivot: hr.pivot, axis: hr.axis, up: [-1, 0, 0] });
  B.add('paint', patch(fin, 0, 2, (fr) => sectionLoop(fr, 12, { a: 1 - rudLen / fr.chord }), { uv: uvF, capA: true }), 'rudder');
  B.add('paint', patchFrames([fin.frame(2), ...tipFrames(fin.frame(2), { k: 5, r: 0.06, trimLE: 0.0, trimTE: 0.02 })], (fr) => sectionLoop(fr, 12, { a: 1 - rudLen / fr.chord }), { uv: uvF }), 'rudder');
  const dorsal = new Surface([{ le: [0, 0.44, 3.05], chord: 1.35, t: 0.05 }, { le: [0, 0.62, 4.42], chord: 0.22, t: 0.12 }], { side: 1 });
  B.add('paint', patch(dorsal, 0, 1, (fr) => sectionLoop(fr, 10), { uv: uvF, capB: true }));
  B.add('paint', setUV(ellipsoid([0, 1.585, 5.3], [0.035, 0.03, 0.06], 10, 8), redLens));   // beacon
  B.add('paint', setUV(ellipsoid([0, 0.62, 5.965], [0.02, 0.025, 0.03], 8, 6), clearLens)); // tail nav

  // ---- antennas
  B.add('black', tube([[0, 0.9, 1.3], [0, 1.02, 1.36], [0, 1.18, 1.6], [0, 1.24, 1.78]], 0.006, { segs: 6 }));
  B.add('black', tube([[0.18, 0.84, 1.62], [0.18, 0.96, 1.7], [0.18, 1.1, 1.92]], 0.005, { segs: 6 }));
  B.add('black', tube([[0, -0.6, 0.7], [0, -0.7, 0.76]], 0.006, { segs: 6, caps: true }));
  B.add('dark', ellipsoid([0, 0.55, 2.45], [0.05, 0.02, 0.09], 10, 6));

  // ---- main gear (spring steel legs + pants) & nose gear
  const cfg = GEAR_CFG.c172;
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'R' : 'L';
    const c = s > 0 ? G.gear.mainR.contact : G.gear.mainL.contact;
    const rT = G.gear.mainR.tireRadius;
    const axle = [c[0], c[1] + rT, c[2]];
    const attach = [s * 0.38, -0.58, 0.4];
    B.addBone('leg' + nm, { pivot: attach, axis: [0, 0, 1] });
    const lp = [];
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      lp.push([attach[0] + (axle[0] - s * 0.1 - attach[0]) * f, attach[1] + (axle[1] + 0.06 - attach[1]) * (f * 0.8 + 0.2 * f * f), attach[2] + (axle[2] - attach[2]) * f]);
    }
    B.add('gear', tube(lp, (f) => [0.036 - 0.01 * f, 0.016 - 0.004 * f], { side: [0, 0, 1], segs: 10 }), 'leg' + nm);
    B.addBone('wheel' + nm, { parent: 'leg' + nm, pivot: axle, axis: [1, 0, 0] });
    const wh = wheel(axle, rT, 0.14, { rim: 0.11 });
    B.add('rubber', wh.tire, 'wheel' + nm);
    B.add('hub', wh.hub, 'wheel' + nm);
    // wheel pant
    const pz = stations([{ a: -0.42, b: 0.62, n: 18, cluster: 'ab' }]);
    const pant = loft({
      zs: pz, seg: 8, uv: A.loftUV('pantL', 'pantR'),
      section: (z) => {
        const f = (z + 0.42) / 1.04;
        const env = Math.pow(Math.sin(Math.PI * Math.pow(f, 0.72)), 0.62);
        return { w: 0.125 * env + 0.001, yt: 0.2 * env + 0.001, yb: -0.14 * env - 0.001, ym: 0.0, nt: 2.2, nb: 2.6 };
      },
    });
    pant.translate(axle[0], axle[1], axle[2]);
    B.add('paint', pant, 'leg' + nm);
    B.add('black', ellipsoid([axle[0], axle[1] - 0.12, axle[2] + 0.02], [0.08, 0.03, 0.2], 10, 6), 'leg' + nm); // opening shadow
  }
  // nose gear
  const nc = G.gear.nose.contact, nr = G.gear.nose.tireRadius;
  const nAxle = [0, nc[1] + nr, nc[2]];
  const top = [0, -0.42, -1.2];
  const axisN = new THREE.Vector3(nAxle[0] - top[0], nAxle[1] - top[1], nAxle[2] - top[2]).normalize().negate(); // pointing up
  B.addBone('noseSteer', { pivot: top, axis: axisN, up: [0, 0, -1] });
  B.addBone('noseOleo', { parent: 'noseSteer', pivot: top, axis: axisN, up: [0, 0, -1] });
  B.addBone('noseWheel', { parent: 'noseOleo', pivot: nAxle, axis: [1, 0, 0] });
  const along = (d) => [top[0] - axisN.x * d, top[1] - axisN.y * d, top[2] - axisN.z * d];
  B.add('gear', cylinder(along(0.0), along(0.26), 0.042, 0.042, 14), 'noseSteer');
  B.add('chrome', cylinder(along(0.2), along(0.4), 0.03, 0.03, 12), 'noseOleo');
  B.add('gear', mergeGeoms([
    tube([along(0.36), [0.075, nAxle[1] + 0.13, nAxle[2] - 0.01], [0.075, nAxle[1], nAxle[2]]], [0.016, 0.03][0], { segs: 8 }),
    tube([along(0.36), [-0.075, nAxle[1] + 0.13, nAxle[2] - 0.01], [-0.075, nAxle[1], nAxle[2]]], 0.016, { segs: 8 }),
    cylinder([-0.08, nAxle[1], nAxle[2]], [0.08, nAxle[1], nAxle[2]], 0.012, 0.012, 8),
  ]), 'noseOleo');
  const nwh = wheel(nAxle, nr, 0.12, { rim: 0.095 });
  B.add('rubber', nwh.tire, 'noseWheel');
  B.add('hub', nwh.hub, 'noseWheel');
  const npz = stations([{ a: -0.3, b: 0.36, n: 14, cluster: 'ab' }]);
  const npant = loft({
    zs: npz, seg: 8, section: (z) => {
      const f = (z + 0.3) / 0.66, env = Math.pow(Math.sin(Math.PI * Math.pow(f, 0.8)), 0.6);
      return { w: 0.1 * env + 0.001, yt: 0.2 * env + 0.001, yb: -0.02 * env - 0.001, ym: 0, nt: 2.2, nb: 2.2 };
    },
  });
  npant.translate(nAxle[0], nAxle[1], nAxle[2]);
  B.add('paint', setUV(npant, white), 'noseOleo');

  // ---- materials
  const aniso = maxAniso(engine);
  const tex = paintLivery(A, def);
  const map = canvasTex(tex.col, { aniso });
  const normalMap = heightToNormal(tex.hgt, 1.6, aniso);
  const ormTex = canvasTex(tex.orm, { srgb: false, aniso });
  const intTex = canvasTex(IN.canvas, { aniso });
  const cm = commonMaterials({ gear: 0xe9ebec, hub: 0xc9cdd1 });
  const mats = {
    paint: paintMaterial({ map, normalMap, orm: ormTex, alphaTest: 0.5, clearcoat: 0.9, clearcoatRoughness: 0.09, normalScale: 0.6 }),
    glass: glassMaterial({ color: 0x1a2a30, opacity: 0.16, env: 1.2 }),
    interior: new THREE.MeshStandardMaterial({ map: intTex, alphaTest: 0.5, side: THREE.BackSide, roughness: 0.85, metalness: 0 }),
    ...cm,
  };
  const built = B.build(mats, { radius: 7, shadow: { interior: false, glass: false, lens: false } });
  built.meshes.interior && (built.meshes.interior.castShadow = false);

  // ---- prop disc
  const disc = makePropDisc({
    radius: Rp, hub: 0.2, blades: 2, position: [0, 0.02, -2.18], front: [143, 149, 155], back: [22, 23, 24],
    chord: (f) => (f < 0.2 ? 0.08 : 0.15 - 0.07 * Math.max(0, f - 0.5) * 2),
    tipBands: [[0.955, 1.01, [209, 31, 42]], [0.91, 0.955, [242, 242, 242]], [0.865, 0.91, [209, 31, 42]]],
  });
  built.group.add(disc.group);

  // ---- lights
  const Lg = G.lights;
  const lights = new LightRig(engine, [
    { kind: 'nav', pos: Lg.navLeft, color: 'red', size: 0.16, intensity: 14, dir: [-0.82, 0, -0.57], cos: 0.5 },
    { kind: 'nav', pos: Lg.navRight, color: 'green', size: 0.16, intensity: 14, dir: [0.82, 0, -0.57], cos: 0.5 },
    { kind: 'nav', pos: Lg.navTail, color: 'white', size: 0.14, intensity: 10, dir: [0, 0, 1], cos: 0.35 },
    { kind: 'strobe', pos: Lg.strobeLeft, color: 'strobe', size: 0.5, intensity: 55, pattern: { period: 1.25, pulses: [[0, 0.035], [0.15, 0.035]] } },
    { kind: 'strobe', pos: Lg.strobeRight, color: 'strobe', size: 0.5, intensity: 55, pattern: { period: 1.25, pulses: [[0, 0.035], [0.15, 0.035]], phase: 0.02 } },
    { kind: 'beacon', pos: Lg.beacon, color: 'beacon', size: 0.35, intensity: 35, pattern: { period: 1.1, pulses: [[0, 0.08]] } },
    { kind: 'landing', pos: [-2.12, 0.93, -0.47], color: 'landing', size: 0.45, intensity: 60, dir: [0, -0.04, -1], cos: 0.75 },
    { kind: 'taxi', pos: [-2.3, 0.93, -0.47], color: 'landing', size: 0.35, intensity: 35, dir: [-0.15, -0.08, -1], cos: 0.7 },
  ], {
    radius: 7,
    spots: [
      { kind: 'landing', pos: Lg.landing, dir: [0, -0.07, -1], intensity: 42000, angle: 11, penumbra: 0.5 },
      { kind: 'taxi', pos: Lg.taxi, dir: [-0.12, -0.16, -1], intensity: 14000, angle: 24, penumbra: 0.6 },
    ],
  });
  lights.attach(built.group);

  // ---- animation
  const bones = built.bones;
  let propAngle = 0;
  const wheelAng = { nose: 0, mainL: 0, mainR: 0 };
  const flapDet = def.flaps.detents, flapDeg = def.flaps.anglesDeg;
  const legLen = 0.95;
  return {
    group: built.group, bones, meshes: built.meshes, lights,
    materials: mats, textures: [map, normalMap, ormTex, intTex],
    windows: C172_WINDOWS, section: sec,
    animate(state, dt, t) {
      const sf = state.surfaces || {};
      const ail = num(sf.aileron), elev = num(sf.elevator), rud = num(sf.rudder);
      setRot(bones.ailR, -ail); setRot(bones.ailL, ail);
      setRot(bones.elev, -elev);
      setRot(bones.rudder, rud);
      const f = Math.min(1, Math.max(0, num(sf.flaps, num(state.controls?.flapsPos))));
      const fa = interpDetents(f, flapDet, flapDeg) * DEG;
      const aft = 0.2 * smoothstep(0, 0.55, f), down = 0.035 * smoothstep(0, 0.8, f);
      for (const b of [bones.flapR, bones.flapL]) { setRot(b, fa); setOffset(b, 0, -down, aft); }
      // prop
      const rpm = num(state.engine?.rpm);
      propAngle = (propAngle + rpm / 60 * Math.PI * 2 * dt) % (Math.PI * 2000);
      setRot(bones.prop, propAngle);
      setScale(bones.blades, rpm > 650 ? 0 : 1);
      disc.update(rpm, propAngle);
      // gear
      const W = state.wheels || [];
      for (const w of W) {
        if (!w) continue;
        wheelAng[w.name] = (wheelAng[w.name] - num(w.spin) * dt) % (Math.PI * 2);
      }
      const wn = W.find((w) => w?.name === 'nose'), wl = W.find((w) => w?.name === 'mainL'), wr = W.find((w) => w?.name === 'mainR');
      setOffset(bones.noseOleo, wheelLift(cfg.nose, wn), 0, 0);
      setRot(bones.noseSteer, -num(sf.steer));
      setRot(bones.noseWheel, wheelAng.nose);
      setRot(bones.legR, wheelLift(cfg.main, wr) / legLen);
      setRot(bones.legL, -wheelLift(cfg.main, wl) / legLen);
      setRot(bones.wheelR, wheelAng.mainR);
      setRot(bones.wheelL, wheelAng.mainL);
      lights.update(state, t, built.group);
    },
    dispose() {
      disc.dispose();
      lights.dispose();
      for (const m of Object.values(built.meshes)) m.geometry.dispose();
      for (const m of Object.values(mats)) m.dispose();
      for (const t of [map, normalMap, ormTex, intTex]) t.dispose();
      built.skeleton.dispose();
    },
  };
}

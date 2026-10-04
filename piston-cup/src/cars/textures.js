// Shared procedural textures: tiling noise, per-archetype material mask + panel-line normal map, contact shadow.
import * as THREE from 'three';
import { AtlasPainter } from './atlasPainter.js';
import { getBodyLayout } from './bodyGeometry.js';
import { rng } from './util.js';

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

export function makeCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

// ------------------------------------------------------------------ tiling noise (RGBA): r white, g fbm, b coarse fbm, a streaks
export function noiseTexture() {
  return memo('noise', () => {
    const N = 256, data = new Uint8Array(N * N * 4);
    const r = rng('car-noise');
    const lattice = (n) => { const L = new Float32Array(n * n); for (let i = 0; i < n * n; i++) L[i] = r(); return L; };
    const vnoise = (L, n, x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const s = (t) => t * t * (3 - 2 * t);
      const g = (i, j) => L[((j % n + n) % n) * n + ((i % n + n) % n)];
      const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1);
      return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy);
    };
    const Ls = [4, 8, 16, 32, 64].map((n) => [n, lattice(n)]);
    const fbm = (x, y, o0, o1) => { let v = 0, amp = 0.5, tot = 0; for (let o = o0; o <= o1; o++) { const [n, L] = Ls[o]; v += vnoise(L, n, (x * n) / N, (y * n) / N) * amp; tot += amp; amp *= 0.5; } return v / tot; };
    const Lstreak = lattice(64);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      data[i] = Math.floor(r() * 255);
      data[i + 1] = Math.floor(fbm(x, y, 2, 4) * 255);
      data[i + 2] = Math.floor(fbm(x, y, 0, 2) * 255);
      data[i + 3] = Math.floor(vnoise(Lstreak, 64, (x * 64) / N, (y * 4) / N) * 255);
    }
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  });
}

// ------------------------------------------------------------------ contact shadow (soft blob under the car)
export function contactShadowTexture() {
  return memo('contact', () => {
    const c = makeCanvas(128, 256), g = c.getContext('2d');
    const img = g.createImageData(128, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) {
      const u = (x + 0.5) / 128 * 2 - 1, v = (y + 0.5) / 256 * 2 - 1;
      // rounded-rectangle distance falloff
      const dx = Math.max(0, Math.abs(u) - 0.55) / 0.45, dy = Math.max(0, Math.abs(v) - 0.72) / 0.28;
      const d = Math.min(1, Math.hypot(dx, dy));
      const a = Math.pow(1 - d, 1.6) * (0.75 + 0.25 * (1 - Math.abs(u)));
      const i = (y * 128 + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 0; img.data[i + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
    return t;
  });
}

// canvas (top row first) -> DataTexture with matching v orientation (flipY like CanvasTexture)
function toData(c, chan) {
  const W = c.width, H = c.height;
  const src = c.getContext('2d').getImageData(0, 0, W, H).data;
  return { W, H, src };
}

// ------------------------------------------------------------------ per archetype: material mask + panel normal map
// mask RGBA: r = glass, g = matte black/rubber/opening, b = window-net strands, a = lamp (emissive) mask
// normal RGBA: xyz tangent-space normal from panel-line height, a = cavity (1 = open surface, 0 = deep gap)
export function archetypeMaps(archName, res = 'hi') {
  return memo('arch:' + archName + ':' + res, () => buildArchetypeMaps(archName, res));
}

export function archDetails(lay) {
  const a = lay.a;
  const fz = a.arch.axles[0].z, rz = a.arch.axles[1].z, ar = a.arch.rz;
  const d = {
    doorF: Math.min(fz - ar - 0.2, a.zCowl - 0.02),
    doorR: Math.max(rz + ar + 0.22, a.zRoofBack + 0.12),
    bPillar: a.zRoofBack + 0.2,
    hoodFront: a.zF - (a.name === 'superbird' ? 0.62 : a.name === 'hicks' ? 0.12 : 0.3),
    trunkRear: a.zR + (a.name === 'hicks' ? 0.06 : 0.12),
    fuel: [rz + ar + 0.16, 0.12],
  };
  return d;
}

function sidePolys(P, lay, fnZ) { return fnZ; }

function buildArchetypeMaps(archName, res) {
  const t0 = performance.now(); const tl = []; const mark = (n) => tl.push(n + ':' + Math.round(performance.now() - t0));
  const lay = getBodyLayout(archName);
  const a = lay.a;
  const W = res === 'hi' ? 2048 : 1024, H = W / 2;
  const det = archDetails(lay);
  // ---------------- mask channels drawn separately (white on black), then packed
  const chan = (rf = false) => { const c = makeCanvas(W, H); const g = c.getContext('2d', rf ? { willReadFrequently: true } : undefined); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; return { c, g, p: new AtlasPainter(g, W, H, lay) }; };
  const R = chan(), G = chan(), B = chan(), Hh = chan(true);
  const A = B; // lamp mask shares the blue channel (only on the end faces; the shader separates by normal)
  Hh.g.fillStyle = '#808080'; Hh.g.fillRect(0, 0, W, H);

  // side window opening (DLO) polygon in (z, s)
  const dlo = (inset = 0) => {
    const top = [], bot = [];
    const z1 = det.bPillar, steps = 40;
    let zStart = null;
    for (let i = 0; i <= steps; i++) {
      const z = a.zCowl + 0.3 - ((a.zCowl + 0.3 - z1) * i) / steps;
      const r = lay.at(z);
      const t = r.s.E + 0.035 + inset, b = r.s.G1 - 0.03 - inset;
      if (b - t < 0.05) continue;
      if (zStart === null) zStart = z;
      top.push([z, t]); bot.push([z, b]);
    }
    const rb = lay.at(z1 - 0.12);
    bot.push([z1 - 0.13 - inset * 0.5, rb.s.G1 - 0.03 - inset]);
    return [...top, ...bot.reverse()];
  };
  for (const side of ['left', 'right']) {
    const poly = dlo(0);
    if (side === 'right') {
      R.p.pathSide(side, poly); R.g.fill();
      G.p.pathSide(side, poly); G.g.lineWidth = 0.022 * R.p.sy; G.g.stroke(); // rubber seal
    } else {
      G.p.pathSide(side, poly); G.g.fill(); // open window: dark cabin
      // window net (diagonal mesh) clipped to the opening
      B.g.save(); B.p.pathSide(side, dlo(0.012)); B.g.clip();
      const [x0, y0] = B.p.side(side, a.zCowl + 0.3, -0.7), [x1, y1] = B.p.side(side, det.bPillar - 0.2, 0.1);
      const minx = Math.min(x0, x1), maxx = Math.max(x0, x1), miny = Math.min(y0, y1), maxy = Math.max(y0, y1);
      const step = 0.055 * B.p.sx;
      B.g.lineWidth = Math.max(1.2, 0.009 * B.p.sx);
      for (let x = minx - (maxy - miny) * 2; x < maxx + 10; x += step) {
        B.g.beginPath(); B.g.moveTo(x, miny); B.g.lineTo(x + (maxy - miny) * 0.9, maxy); B.g.stroke();
        B.g.beginPath(); B.g.moveTo(x, maxy); B.g.lineTo(x + (maxy - miny) * 0.9, miny); B.g.stroke();
      }
      // net border strap
      B.p.pathSide(side, dlo(0.012)); B.g.lineWidth = 0.02 * B.p.sy; B.g.stroke();
      B.g.restore();
    }
    // window frame groove
    Hh.p.pathSide(side, poly); Hh.g.strokeStyle = '#3a3a3a'; Hh.g.lineWidth = 0.008 * Hh.p.sx; Hh.g.stroke();
  }
  mark('dlo');
  // rear window
  {
    const pts = [], z0 = a.zBackBase + 0.05, z1 = a.zRoofBack - 0.04, n = 24;
    for (let i = 0; i <= n; i++) { const z = z0 + ((z1 - z0) * i) / n; const r = lay.at(z); pts.push([z, r.w.E1 - 0.05]); }
    for (let i = n; i >= 0; i--) { const z = z0 + ((z1 - z0) * i) / n; const r = lay.at(z); pts.push([z, -(r.w.E1 - 0.05)]); }
    R.p.pathTop(pts); R.g.fill();
    G.p.pathTop(pts); G.g.lineWidth = 0.02 * G.p.sx; G.g.stroke();
    Hh.p.pathTop(pts); Hh.g.strokeStyle = '#404040'; Hh.g.lineWidth = 0.008 * Hh.p.sx; Hh.g.stroke();
  }
  // cowl / windshield base strip (matte black)
  {
    const z0 = a.zCowl, pts = [];
    for (const w of [-0.75, 0.75]) pts.push([z0 + 0.005, w]);
    for (const w of [0.75, -0.75]) pts.push([z0 + 0.05, w]);
    G.p.pathTop(pts); G.g.fill();
    // cowl vent slots
    Hh.g.fillStyle = '#505050';
    for (let i = -6; i <= 6; i++) { Hh.p.pathTop([[z0 + 0.012, i * 0.09 - 0.03], [z0 + 0.012, i * 0.09 + 0.03], [z0 + 0.04, i * 0.09 + 0.03], [z0 + 0.04, i * 0.09 - 0.03]]); Hh.g.fill(); }
  }
  mark('glass');
  // ---------------- panel lines (height map: dark = groove)
  const groove = (draw, w = 0.006) => { Hh.g.strokeStyle = '#2a2a2a'; Hh.g.lineWidth = Math.max(1.5, w * Hh.p.sx); Hh.g.lineCap = 'round'; Hh.g.lineJoin = 'round'; draw(); Hh.g.stroke(); };
  for (const side of ['left', 'right']) {
    // doors
    const rF = lay.at(det.doorF), rR = lay.at(det.doorR);
    const yTopF = rF.s.G1 - 0.02, yTopR = rR.s.G1 - 0.02;
    const yBot = Math.max(rF.s.R2, rR.s.R2) - 0.06;
    groove(() => Hh.p.pathSide(side, [[det.doorF, yTopF], [det.doorF + 0.02, yBot], [det.doorR - 0.02, yBot], [det.doorR, yTopR]], false));
    // fender / quarter seams along the rocker
    groove(() => { const pts = []; for (let z = a.arch.axles[1].z + 0.45; z < a.arch.axles[0].z - 0.45; z += 0.05) pts.push([z, lay.at(z).s.R2 - 0.025]); Hh.p.pathSide(side, pts, false); }, 0.005);
    // hood edge (runs along the fender top, near the greenhouse base line)
    groove(() => { const pts = []; for (let z = a.zCowl + 0.04; z <= det.hoodFront; z += 0.04) { const r = lay.at(z); pts.push([z, (r.s.G + r.s.D) * 0.5 - 0.01]); } Hh.p.pathSide(side, pts, false); }, 0.005);
    // trunk edge
    groove(() => { const pts = []; for (let z = det.trunkRear; z <= a.zBackBase - 0.04; z += 0.04) { const r = lay.at(z); pts.push([z, (r.s.G + r.s.D) * 0.5 - 0.01]); } Hh.p.pathSide(side, pts, false); }, 0.005);
  }
  // fuel filler (left side)
  {
    const [fz, fs] = det.fuel; const r = lay.at(fz); const s = r.s.B + fs;
    const [px, py] = Hh.p.side('left', fz, s);
    Hh.g.strokeStyle = '#2a2a2a'; Hh.g.lineWidth = 0.006 * Hh.p.sx;
    Hh.g.beginPath(); Hh.g.ellipse(px, py, 0.075 * Hh.p.sx, 0.075 * Hh.p.sy, 0, 0, Math.PI * 2); Hh.g.stroke();
    Hh.g.fillStyle = '#6a6a6a'; Hh.g.beginPath(); Hh.g.ellipse(px, py, 0.05 * Hh.p.sx, 0.05 * Hh.p.sy, 0, 0, Math.PI * 2); Hh.g.fill();
  }
  // hood front + cowl seams + trunk lid (top region)
  const acrossTop = (z, inset = 0.0) => { const r = lay.at(z); const w = Math.max(0.2, r.w.E - inset); return [[z, w], [z, -w]]; };
  groove(() => Hh.p.pathTop(acrossTop(det.hoodFront, -0.2), false));
  groove(() => Hh.p.pathTop(acrossTop(a.zCowl + 0.06, -0.2), false));
  groove(() => Hh.p.pathTop(acrossTop(det.trunkRear, -0.2), false));
  groove(() => Hh.p.pathTop(acrossTop(a.zBackBase - 0.04, -0.2), false));
  // hood / trunk pins (raised discs with dark ring)
  const pin = (z, w) => {
    const [px, py] = Hh.p.top(z, w);
    Hh.g.fillStyle = '#3a3a3a'; Hh.g.beginPath(); Hh.g.ellipse(px, py, 0.022 * Hh.p.sx, 0.022 * Hh.p.ty, 0, 0, 7); Hh.g.fill();
    Hh.g.fillStyle = '#b8b8b8'; Hh.g.beginPath(); Hh.g.ellipse(px, py, 0.014 * Hh.p.sx, 0.014 * Hh.p.ty, 0, 0, 7); Hh.g.fill();
  };
  for (const s of [1, -1]) { pin(det.hoodFront - 0.12, s * 0.42); pin(a.zCowl + 0.16, s * 0.5); pin(det.trunkRear + 0.12, s * 0.5); }
  // NASCAR roof flaps (two panels near the back of the roof, one angled) + roof rails
  {
    const zc = a.zRoofBack + 0.32;
    const flap = (cz, cw, ang) => {
      const c = Math.cos(ang), s = Math.sin(ang), L = 0.18, Wd = 0.11;
      const pts = [[-L, -Wd], [L, -Wd], [L, Wd], [-L, Wd]].map(([u, v]) => [cz + u * c - v * s, cw + u * s + v * c]);
      groove(() => Hh.p.pathTop(pts), 0.007);
    };
    flap(zc, 0.13, 0.0); flap(zc - 0.02, -0.15, -0.35);
    // roof rails (raised fins along the roof edges)
    Hh.g.strokeStyle = '#c8c8c8'; Hh.g.lineWidth = 0.012 * Hh.p.ty;
    for (const s of [1, -1]) { const pts = []; for (let z = a.zRoofBack + 0.05; z <= a.zHeader - 0.08; z += 0.05) pts.push([z, s * (lay.at(z).w.E1 - 0.035)]); Hh.p.pathTop(pts, false); Hh.g.stroke(); }
  }
  mark('panels');
  // ---------------- front & rear ends
  const L = a.lamps;
  const lampPoly = (end, l, sgn) => {
    const x0 = sgn * (l.x - l.w / 2), x1 = sgn * (l.x + l.w / 2), y0 = l.y - l.h / 2, y1 = l.y + l.h / 2;
    const sl = (l.slant || 0) * sgn;
    return [[x0, y0], [x1, y0 + sl], [x1, y1 + sl], [x0, y1]];
  };
  for (const sgn of [1, -1]) {
    if (L.head.w > 0) { A.p.pathEnd('front', lampPoly('front', L.head, sgn)); A.g.fill(); }
    A.p.pathEnd('rear', lampPoly('rear', L.tail, sgn)); A.g.fill();
    // brake-duct openings low on the front fascia
    const by = a.name === 'superbird' ? 0.25 : 0.16;
    G.p.pathEnd('front', [[sgn * 0.62, by - 0.03], [sgn * 0.8, by - 0.03], [sgn * 0.78, by + 0.03], [sgn * 0.64, by + 0.03]]); G.g.fill();
  }
  // rear valance / diffuser opening (dark) and rear bumper seam
  {
    const r0 = lay.rearOutline; let ymin = 1e9; for (const p of r0) ymin = Math.min(ymin, p[1]);
    G.p.pathEnd('rear', [[-0.85, ymin - 0.05], [0.85, ymin - 0.05], [0.8, ymin + 0.07], [-0.8, ymin + 0.07]]); G.g.fill();
    const f0 = lay.frontOutline; let fmin = 1e9; for (const p of f0) fmin = Math.min(fmin, p[1]);
    G.p.pathEnd('front', [[-0.9, fmin - 0.05], [0.9, fmin - 0.05], [0.9, fmin + 0.03], [-0.9, fmin + 0.03]]); G.g.fill();
  }
  mark('ends');
  // ---------------- combine the mask channels with native compositing (white -> channel colour, then additive)
  const M = makeCanvas(W, H), mg = M.getContext('2d');
  mg.fillStyle = '#000'; mg.fillRect(0, 0, W, H); mg.globalCompositeOperation = 'lighter';
  for (const [C, colr] of [[R, '#ff0000'], [G, '#00ff00'], [B, '#0000ff']]) {
    C.g.save(); C.g.globalCompositeOperation = 'multiply'; C.g.fillStyle = colr; C.g.fillRect(0, 0, W, H); C.g.restore();
    mg.drawImage(C.c, 0, 0);
  }
  const mask = new THREE.CanvasTexture(M);
  mask.colorSpace = THREE.NoColorSpace;
  mask.generateMipmaps = true; mask.minFilter = THREE.LinearMipmapLinearFilter; mask.magFilter = THREE.LinearFilter; mask.anisotropy = 8;
  // ---------------- normal map from height (Sobel), with slight pre-blur
  mark('mask');
  const hg = Hh.g;
  mark('blur');
  const hd = hg.getImageData(0, 0, W, H).data;
  mark('getImage');
  const nd = new Uint8Array(W * H * 4);
  const k = (res === 'hi' ? 3.0 : 1.6) / 255;
  const W4 = W * 4;
  for (let y = 0; y < H; y++) {
    const dO = (H - 1 - y) * W4, row = y * W4;
    const up = (y > 0 ? y - 1 : 0) * W4, dn = (y < H - 1 ? y + 1 : H - 1) * W4;
    for (let x = 0; x < W; x++) {
      const xl = (x > 0 ? x - 1 : 0) * 4, xr = (x < W - 1 ? x + 1 : W - 1) * 4, x4 = x * 4;
      const dx = (hd[row + xr] - hd[row + xl]) * k, dy = (hd[dn + x4] - hd[up + x4]) * k;
      const il = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = dO + x4, hv = hd[row + x4];
      nd[i] = (0.5 - dx * il * 0.5) * 255; nd[i + 1] = (0.5 + dy * il * 0.5) * 255; nd[i + 2] = (0.5 + il * 0.5) * 255;
      const cav = 89 + hv * 1.27; nd[i + 3] = cav > 255 ? 255 : cav;
    }
  }
  mark('sobel');
  const normal = new THREE.DataTexture(nd, W, H, THREE.RGBAFormat);
  normal.generateMipmaps = true; normal.minFilter = THREE.LinearMipmapLinearFilter; normal.magFilter = THREE.LinearFilter; normal.anisotropy = 8; normal.needsUpdate = true;
  return { mask, normal, W, H, details: det };
}

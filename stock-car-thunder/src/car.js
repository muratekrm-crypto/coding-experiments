import * as THREE from 'three';
import { TAU, clamp, lerp, makeCanvas, canvasTex } from './util.js';

// Cup-car proportions (meters)
export const CAR_LEN = 5.30, CAR_W = 1.95, WHEELBASE = 2.79;
export const AXLE_F = 1.40, AXLE_R = -1.39, TIRE_R = 0.335;

export const ROSTER = [
  { num: 24, sponsor: 'VOLT ENERGY', team: 'Apex Motorsports', driver: 'Riley Vance', make: 'FALCON GT', style: 'stripes', primary: '#1450d8', secondary: '#ffd214', accent: '#ffffff', stats: { top: 0.92, acc: 0.78, han: 0.85, dra: 0.80 } },
  { num: 7, sponsor: 'NIGHTHAWK TOOLS', team: 'Midnight Racing', driver: 'Dana Cole', make: 'STALLION V8', style: 'slash', primary: '#131317', secondary: '#e8342a', accent: '#c8ccd4', stats: { top: 0.97, acc: 0.72, han: 0.80, dra: 0.88 } },
  { num: 48, sponsor: 'POWERPRO', team: 'Summit Racing', driver: 'Marcus Webb', make: 'FALCON GT', style: 'wave', primary: '#16368f', secondary: '#f2f4f8', accent: '#7ec3f0', stats: { top: 0.88, acc: 0.85, han: 0.92, dra: 0.72 } },
  { num: 11, sponsor: 'SWIFTSHIP', team: 'Meridian Racing', driver: 'Kai Tanaka', make: 'COMET SS', style: 'block', primary: '#38176e', secondary: '#f26f0d', accent: '#ffffff', stats: { top: 0.90, acc: 0.88, han: 0.82, dra: 0.78 } },
  { num: 3, sponsor: 'TRUESOUTH BANK', team: 'Boone Bros. Racing', driver: 'Wyatt Boone', make: 'STALLION V8', style: 'block', primary: '#0d5f34', secondary: '#f2e3c2', accent: '#d8a625', stats: { top: 0.94, acc: 0.75, han: 0.88, dra: 0.75 } },
  { num: 90, sponsor: 'BOLT COLA', team: 'Vantage Motorsports', driver: 'Elena Cruz', make: 'COMET SS', style: 'wave', primary: '#7a1020', secondary: '#ffe9a8', accent: '#e8342a', stats: { top: 0.86, acc: 0.92, han: 0.86, dra: 0.70 } },
  { num: 17, sponsor: 'SKYWAY AIR', team: 'Horizon Racing', driver: 'Jesse Hart', make: 'FALCON GT', style: 'slash', primary: '#1279c2', secondary: '#f2f4f8', accent: '#0d2c4a', stats: { top: 0.89, acc: 0.82, han: 0.90, dra: 0.74 } },
  { num: 55, sponsor: 'APEX FUEL', team: 'Redline Racing', driver: 'Nova Reyes', make: 'STALLION V8', style: 'stripes', primary: '#c8102e', secondary: '#f2f4f8', accent: '#15151a', stats: { top: 0.95, acc: 0.80, han: 0.78, dra: 0.85 } },
  { num: 31, sponsor: 'MEADOW FRESH', team: 'Prairie Motorsports', driver: 'Colt Maddox', make: 'COMET SS', style: 'block', primary: '#2f9e41', secondary: '#f6f7f2', accent: '#ffd214', stats: { top: 0.85, acc: 0.86, han: 0.94, dra: 0.68 } },
  { num: 66, sponsor: 'GOLDEN GRILL', team: 'Blue Ridge Racing', driver: 'Sam Whitaker', make: 'FALCON GT', style: 'slash', primary: '#f2a007', secondary: '#241408', accent: '#fff4d8', stats: { top: 0.91, acc: 0.84, han: 0.83, dra: 0.82 } },
];

// Longitudinal stations: x, floor, beltline, top, body half-width, top half-width
const STATIONS = [
  { x: -2.65, yB: 0.30, yM: 0.74, yT: 0.92, wB: 0.84, wT: 0.60 },
  { x: -2.38, yB: 0.17, yM: 0.80, yT: 0.975, wB: 0.93, wT: 0.72 },
  { x: -1.90, yB: 0.11, yM: 0.83, yT: 1.00, wB: 0.965, wT: 0.76 },
  { x: -1.30, yB: 0.095, yM: 0.845, yT: 1.19, wB: 0.975, wT: 0.68 },
  { x: -0.80, yB: 0.09, yM: 0.85, yT: 1.325, wB: 0.975, wT: 0.625 },
  { x: -0.15, yB: 0.09, yM: 0.855, yT: 1.34, wB: 0.975, wT: 0.635 },
  { x: 0.45, yB: 0.09, yM: 0.86, yT: 1.29, wB: 0.97, wT: 0.62 },
  { x: 1.05, yB: 0.095, yM: 0.855, yT: 1.06, wB: 0.965, wT: 0.80 },
  { x: 1.45, yB: 0.10, yM: 0.81, yT: 0.95, wB: 0.95, wT: 0.81 },
  { x: 1.95, yB: 0.13, yM: 0.72, yT: 0.875, wB: 0.91, wT: 0.80 },
  { x: 2.38, yB: 0.16, yM: 0.62, yT: 0.80, wB: 0.84, wT: 0.71 },
  { x: 2.65, yB: 0.20, yM: 0.48, yT: 0.66, wB: 0.66, wT: 0.52 },
];

// Fixed ring topology: 23 points per half, mirrored → 44-pt ring.
function halfRing(st) {
  const pts = [];
  const rB = 0.07, rSh = 0.10, rT = 0.09;
  const bulge = st.yT > 1.1 ? 0.012 : 0.006;
  pts.push([0, st.yB]);
  for (let i = 0; i < 4; i++) { // bottom corner
    const a = (i + 1) / 4 * Math.PI / 2;
    pts.push([st.wB - rB + Math.sin(a) * rB, st.yB + rB - Math.cos(a) * rB]);
  }
  for (let i = 0; i < 4; i++) { // door side, slight barrel bulge
    const t = (i + 1) / 5;
    const y = lerp(st.yB + rB, st.yM - rSh, t);
    pts.push([st.wB + Math.sin(t * Math.PI) * bulge, y]);
  }
  for (let i = 0; i < 5; i++) { // shoulder roll-in
    const a = (i + 1) / 5 * Math.PI / 2;
    pts.push([st.wB - rSh + Math.cos(a) * rSh, st.yM - rSh + Math.sin(a) * rSh]);
  }
  const shx = st.wB - rSh, shy = st.yM;
  const rex = st.wT + rT * 0.5, rey = st.yT - rT;
  for (let i = 0; i < 3; i++) { // greenhouse / hood slope
    const t = (i + 1) / 4;
    pts.push([lerp(shx, rex, t), lerp(shy, rey, t)]);
  }
  for (let i = 0; i < 4; i++) { // roof-edge round
    const t = (i + 1) / 4;
    pts.push([lerp(rex, st.wT * 0.62, t), lerp(rey, st.yT, Math.sin(t * Math.PI / 2))]);
  }
  pts.push([st.wT * 0.30, st.yT]);
  pts.push([0, st.yT]);
  return pts; // 23 points
}

function buildBodyGeometry() {
  const rings = STATIONS.map(st => {
    const half = halfRing(st);
    const ring = [];
    for (let i = 0; i < half.length; i++) ring.push([half[i][0], half[i][1]]);
    for (let i = half.length - 2; i >= 1; i--) ring.push([-half[i][0], half[i][1]]);
    return ring; // 44 points
  });
  const R = rings[0].length, S = rings.length;
  const pos = [], uv = [], idx = [];
  for (let s = 0; s < S; s++) {
    const st = STATIONS[s];
    for (let r = 0; r <= R; r++) {
      const p = rings[s][r % R];
      pos.push(st.x, p[1], p[0]);
      uv.push((st.x + 2.65) / 5.3, r / R);
    }
  }
  const C = R + 1;
  for (let s = 0; s < S - 1; s++)
    for (let r = 0; r < R; r++) {
      const a = s * C + r, b = a + 1, e = a + C, f = e + 1;
      idx.push(a, b, e, b, f, e);
    }
  // end caps (fans)
  const capCenter = st => { pos.push(st.x, (st.yB + st.yT) / 2, 0); uv.push(st.x > 0 ? 0.999 : 0.001, 0.5); return pos.length / 3 - 1; };
  const c0 = capCenter(STATIONS[0]);
  for (let r = 0; r < R; r++) idx.push(c0, (r + 1) % R, r);
  const cN = capCenter(STATIONS[S - 1]);
  const base = (S - 1) * C;
  for (let r = 0; r < R; r++) idx.push(cN, base + r, base + (r + 1) % R);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let _bodyGeo = null;

// ---------------------------------------------------------------------------
// Livery painting. Texture X = tail→nose, Y = around the ring (0 = underbody
// seam right, ~0.09-0.28 right door, 0.5 = roof center, mirrored above).
const X = x => (x + 2.65) / 5.3 * 1024;
const Yr = v => v * 1024;

function paintLivery(def) {
  const { cv, ctx } = makeCanvas(1024, 1024);
  const P = def.primary, S = def.secondary, A = def.accent;
  ctx.fillStyle = P; ctx.fillRect(0, 0, 1024, 1024);

  const sideBands = [[Yr(0.055), Yr(0.30)], [Yr(0.70), Yr(0.945)]];

  // paint scheme per style, drawn on both side bands + roof/hood accents
  for (const [y0, y1] of sideBands) {
    const h = y1 - y0;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, y0, 1024, h); ctx.clip();
    if (def.style === 'slash') {
      ctx.fillStyle = S;
      ctx.beginPath();
      ctx.moveTo(X(-0.1), y0); ctx.lineTo(X(1.15), y0); ctx.lineTo(X(0.05), y1); ctx.lineTo(X(-1.2), y1);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = A;
      ctx.beginPath();
      ctx.moveTo(X(1.3), y0); ctx.lineTo(X(1.62), y0); ctx.lineTo(X(0.52), y1); ctx.lineTo(X(0.2), y1);
      ctx.closePath(); ctx.fill();
    } else if (def.style === 'wave') {
      ctx.fillStyle = S;
      ctx.beginPath();
      ctx.moveTo(0, y0 + h * 0.55);
      ctx.bezierCurveTo(X(-0.8), y0 + h * 0.1, X(0.6), y1 + h * 0.2, 1024, y0 + h * 0.62);
      ctx.lineTo(1024, y1); ctx.lineTo(0, y1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = A; ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(0, y0 + h * 0.52);
      ctx.bezierCurveTo(X(-0.8), y0 + h * 0.07, X(0.6), y1 + h * 0.17, 1024, y0 + h * 0.59);
      ctx.stroke();
    } else if (def.style === 'block') {
      ctx.fillStyle = S; ctx.fillRect(0, y0 + h * 0.55, 1024, h * 0.45);
      ctx.fillStyle = A; ctx.fillRect(0, y0 + h * 0.50, 1024, h * 0.07);
    } else { // stripes
      ctx.fillStyle = S; ctx.fillRect(0, y0 + h * 0.80, 1024, h * 0.2);
      ctx.fillStyle = A; ctx.fillRect(0, y0 + h * 0.74, 1024, h * 0.05);
    }
    ctx.restore();
  }
  // roof / hood / deck accent stripes
  if (def.style === 'stripes') {
    ctx.fillStyle = S;
    ctx.fillRect(0, Yr(0.435), 1024, Yr(0.13));
    ctx.fillStyle = A;
    ctx.fillRect(0, Yr(0.425), 1024, Yr(0.012)); ctx.fillRect(0, Yr(0.563), 1024, Yr(0.012));
  }

  // rocker panels dark
  ctx.fillStyle = 'rgba(16,16,18,0.96)';
  ctx.fillRect(0, 0, 1024, Yr(0.052)); ctx.fillRect(0, Yr(0.948), 1024, 1024 - Yr(0.948));

  // wheel arches
  ctx.fillStyle = '#0c0c0e';
  for (const ax of [AXLE_F, AXLE_R]) {
    for (const yc of [Yr(0.048), Yr(0.952)]) {
      ctx.beginPath();
      ctx.ellipse(X(ax), yc, 88, 62, 0, 0, TAU);
      ctx.fill();
    }
  }

  // glass ------------------------------------------------------------------
  const glass = '#18222e';
  const glassZone = (x0, x1, v0, v1) => {
    ctx.fillStyle = glass;
    ctx.fillRect(X(x0), Yr(v0), X(x1) - X(x0), Yr(v1) - Yr(v0));
    const grd = ctx.createLinearGradient(0, Yr(v0), 0, Yr(v1));
    grd.addColorStop(0, 'rgba(140,165,195,0.25)');
    grd.addColorStop(0.4, 'rgba(140,165,195,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(X(x0), Yr(v0), X(x1) - X(x0), Yr(v1) - Yr(v0));
    ctx.strokeStyle = '#c6ccd6'; ctx.lineWidth = 5;
    ctx.strokeRect(X(x0), Yr(v0), X(x1) - X(x0), Yr(v1) - Yr(v0));
  };
  // windshield (cowl→A-pillar across the whole top)
  glassZone(0.45, 1.08, 0.30, 0.70);
  // rear glass
  glassZone(-1.85, -1.28, 0.33, 0.67);
  // side windows
  glassZone(-1.10, 0.50, 0.295, 0.385);
  glassZone(-1.10, 0.50, 0.615, 0.705);
  // pillar paint between windshield and side glass stays body color: repaint A/C pillars
  ctx.fillStyle = P;
  ctx.fillRect(X(0.30), Yr(0.385), X(0.60) - X(0.30), Yr(0.615) - Yr(0.385));
  ctx.fillRect(X(-1.42), Yr(0.385), X(-1.08) - X(-1.42), Yr(0.615) - Yr(0.385));
  // window net (left side = driver)
  ctx.strokeStyle = 'rgba(58,60,66,0.9)'; ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const x = X(-1.05) + i * 22;
    ctx.beginPath(); ctx.moveTo(x, Yr(0.618)); ctx.lineTo(x + 18, Yr(0.700)); ctx.stroke();
  }
  // windshield banner
  ctx.fillStyle = '#0e1116';
  ctx.fillRect(X(0.86), Yr(0.40), X(1.08) - X(0.86), Yr(0.60) - Yr(0.40));
  ctx.save();
  ctx.translate(X(0.97), Yr(0.5)); ctx.rotate(Math.PI / 2); ctx.scale(1, -1);
  ctx.fillStyle = '#ffd214'; ctx.font = '900 italic 30px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('THUNDER SERIES', 0, 0);
  ctx.restore();
  // panel cut lines
  ctx.strokeStyle = 'rgba(10,10,14,0.32)'; ctx.lineWidth = 3;
  for (const px of [1.98, -2.12]) {
    ctx.beginPath(); ctx.moveTo(X(px), Yr(0.05)); ctx.lineTo(X(px), Yr(0.95)); ctx.stroke();
  }

  // numbers. Top-surface text needs a reflection (not just rotation) to read
  // correctly from outside the car — `flip` mirrors across the baseline.
  const drawNum = (x, y, size, ang, flip = false) => {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    if (flip) ctx.scale(1, -1);
    ctx.font = `900 italic ${size}px "Arial Black", Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = size * 0.11; ctx.strokeStyle = A === '#ffffff' ? '#0e0e12' : '#ffffff';
    ctx.strokeText(def.num, 0, 0);
    ctx.fillStyle = A;
    ctx.fillText(def.num, 0, 0);
    ctx.restore();
  };
  drawNum(X(-0.18), Yr(0.175), 140, Math.PI / 2);           // right door
  drawNum(X(-0.18), Yr(0.825), 140, -Math.PI / 2);          // left door
  drawNum(X(-0.62), Yr(0.5), 150, 0, true);                 // roof (reads from the right)
  // small nose / tail numbers
  drawNum(X(2.30), Yr(0.28), 44, Math.PI / 2, true);
  drawNum(X(-2.52), Yr(0.5), 56, -Math.PI / 2, true);

  // sponsor text -----------------------------------------------------------
  const spTxt = (x, y, size, ang, txt, col, flip = false) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    if (flip) ctx.scale(1, -1);
    ctx.font = `900 italic ${size}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = size * 0.14; ctx.strokeStyle = 'rgba(10,10,14,0.85)';
    ctx.strokeText(txt, 0, 0);
    ctx.fillStyle = col; ctx.fillText(txt, 0, 0);
    ctx.restore();
  };
  // hood sponsor (readable from the front)
  spTxt(X(1.58), Yr(0.5), 56, Math.PI / 2, def.sponsor, A, true);
  // rear quarter sponsors
  spTxt(X(-1.78), Yr(0.155), 34, Math.PI / 2, def.sponsor, '#ffffff');
  spTxt(X(-1.78), Yr(0.845), 34, -Math.PI / 2, def.sponsor, '#ffffff');
  // deck lid (readable from behind)
  spTxt(X(-2.20), Yr(0.5), 44, -Math.PI / 2, def.sponsor, A, true);
  // make badge on nose
  spTxt(X(2.47), Yr(0.5), 30, Math.PI / 2, def.make, '#e8ecf2', true);
  // door name rail above rocker
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '700 22px Arial';
  ctx.save(); ctx.translate(X(0.62), Yr(0.083)); ctx.rotate(Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText(def.driver.toUpperCase(), 0, 0); ctx.restore();
  ctx.save(); ctx.translate(X(0.62), Yr(0.917)); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText(def.driver.toUpperCase(), 0, 0); ctx.restore();
  // contingency decal rows behind front wheels
  const conCols = ['#ffd214', '#e8342a', '#1279c2', '#2f9e41', '#f2f4f8', '#f26f0d'];
  for (const [vy, flip] of [[0.085, 1], [0.915, -1]]) {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = conCols[i];
      const yy = Yr(vy) + (flip > 0 ? Math.floor(i / 3) * 26 : -22 - Math.floor(i / 3) * 26);
      ctx.fillRect(X(0.80) + (i % 3) * 27, yy, 20, 20);
    }
  }
  return cv;
}

function paintRoughness(def) {
  const { cv, ctx } = makeCanvas(512, 512);
  const Y2 = v => v * 512, X2 = x => (x + 2.65) / 5.3 * 512;
  ctx.fillStyle = 'rgb(105,105,105)'; ctx.fillRect(0, 0, 512, 512); // glossy paint
  for (let i = 0; i < 2600; i++) { // orange-peel speckle
    const v = 92 + Math.random() * 26;
    ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.fillStyle = 'rgb(28,28,28)'; // glass = near-mirror
  ctx.fillRect(X2(0.45), Y2(0.30), X2(1.08) - X2(0.45), Y2(0.70) - Y2(0.30));
  ctx.fillRect(X2(-1.85), Y2(0.33), X2(-1.28) - X2(-1.85), Y2(0.67) - Y2(0.33));
  ctx.fillRect(X2(-1.10), Y2(0.295), X2(0.50) - X2(-1.10), Y2(0.385) - Y2(0.295));
  ctx.fillRect(X2(-1.10), Y2(0.615), X2(0.50) - X2(-1.10), Y2(0.705) - Y2(0.615));
  ctx.fillStyle = 'rgb(215,215,215)'; // rockers + arches matte
  ctx.fillRect(0, 0, 512, Y2(0.052)); ctx.fillRect(0, Y2(0.948), 512, 512);
  for (const ax of [AXLE_F, AXLE_R]) for (const yc of [Y2(0.048), Y2(0.952)]) {
    ctx.beginPath(); ctx.ellipse(X2(ax), yc, 44, 31, 0, 0, TAU); ctx.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false;
  return t;
}

// ---------------------------------------------------------------------------
function tireSidewall() {
  const { cv, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#151517'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#0c0c0e'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(128, 128, 96, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#d8d9dd';
  ctx.font = '900 26px Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let k = 0; k < 2; k++) {
    ctx.save(); ctx.translate(128, 128); ctx.rotate(k * Math.PI);
    const txt = 'IRONHIDE';
    for (let i = 0; i < txt.length; i++) {
      const a = (i - (txt.length - 1) / 2) * 0.16 - Math.PI / 2;
      ctx.save(); ctx.rotate(a); ctx.translate(0, -100); ctx.fillText(txt[i], 0, 0); ctx.restore();
    }
    ctx.restore();
  }
  return canvasTex(cv);
}

let _sidewallTex = null, _shadowTex = null;

function buildWheel(defAccent) {
  const g = new THREE.Group();
  if (!_sidewallTex) _sidewallTex = tireSidewall();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.92 });
  const wallMat = new THREE.MeshStandardMaterial({ map: _sidewallTex, roughness: 0.9 });
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(TIRE_R, TIRE_R, 0.305, 24, 1, false), [tireMat, wallMat, wallMat]);
  tire.rotation.x = Math.PI / 2;
  g.add(tire);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x484c55, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.2 });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.2, metalness: 1.0, envMapIntensity: 1.3 });
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.232, 0.30, 20), rimMat);
  dish.rotation.x = Math.PI / 2;
  g.add(dish);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.02, 6, 20), lipMat);
  lip.position.z = 0.152;
  g.add(lip);
  const spokeG = new THREE.BoxGeometry(0.075, 0.21, 0.045);
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Mesh(spokeG, lipMat);
    const a = i / 7 * TAU;
    sp.position.set(Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0.155);
    sp.rotation.z = a + Math.PI / 2;
    sp.scale.y = 1.15;
    g.add(sp);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.36, 12), lipMat);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  return g;
}

function noseDecal(def) {
  const { cv, ctx } = makeCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);
  // grille slot
  ctx.fillStyle = 'rgba(8,8,10,0.94)';
  ctx.beginPath(); ctx.roundRect(96, 78, 320, 34, 10); ctx.fill();
  // headlight decals
  for (const [x, flip] of [[70, 1], [442, -1]]) {
    ctx.save(); ctx.translate(x, 40); ctx.scale(flip, 1);
    const grd = ctx.createLinearGradient(-52, 0, 60, 0);
    grd.addColorStop(0, '#e9eef6'); grd.addColorStop(0.7, '#c9d4e4'); grd.addColorStop(1, '#8593ab');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.moveTo(-56, -18); ctx.lineTo(58, -26); ctx.lineTo(46, 22); ctx.lineTo(-56, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-20, -2, 16, 12, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(10,10,14,0.8)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#f2f4f8'; ctx.font = '900 italic 30px Arial'; ctx.textAlign = 'center';
  ctx.fillText(String(def.num), 256, 52);
  return canvasTex(cv);
}

function tailDecal(def) {
  const { cv, ctx } = makeCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);
  for (const x of [26, 396]) {
    const grd = ctx.createLinearGradient(x, 0, x + 90, 0);
    grd.addColorStop(0, '#5f0a10'); grd.addColorStop(0.5, '#c81420'); grd.addColorStop(1, '#5f0a10');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.roundRect(x, 24, 90, 34, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,180,0.5)';
    ctx.fillRect(x + 8, 30, 74, 6);
  }
  ctx.fillStyle = '#f2f4f8'; ctx.font = '900 italic 42px Arial'; ctx.textAlign = 'center';
  ctx.fillText(def.make, 256, 56);
  ctx.font = '700 24px Arial'; ctx.fillStyle = '#d0d5de';
  ctx.fillText(def.team.toUpperCase(), 256, 96);
  return canvasTex(cv);
}

function contactShadowTex() {
  if (_shadowTex) return _shadowTex;
  const { cv, ctx } = makeCanvas(128, 64);
  const g = ctx.createRadialGradient(64, 32, 4, 64, 32, 58);
  g.addColorStop(0, 'rgba(0,0,0,0.46)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.save(); ctx.translate(64, 32); ctx.scale(1, 0.62); ctx.translate(-64, -32);
  ctx.fillRect(0, 0, 128, 64);
  ctx.restore();
  _shadowTex = canvasTex(cv);
  return _shadowTex;
}

export function buildCar(def) {
  if (!_bodyGeo) _bodyGeo = buildBodyGeometry();
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: canvasTex(paintLivery(def), { aniso: 8, flipY: false }),
    roughnessMap: paintRoughness(def),
    roughness: 1.0,
    metalness: 0.16,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.05,
  });
  const body = new THREE.Mesh(_bodyGeo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = false;
  group.add(body);

  // splitter + floor
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.7, metalness: 0.2 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.06, 1.70), darkMat);
  floor.position.set(0, 0.09, 0);
  group.add(floor);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 1.5), darkMat);
  splitter.position.set(2.55, 0.125, 0);
  splitter.castShadow = true;
  group.add(splitter);
  // diffuser hint
  const diff = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 1.8), darkMat);
  diff.position.set(-2.45, 0.16, 0);
  diff.rotation.z = -0.18;
  group.add(diff);

  // spoiler
  const spoCol = new THREE.Color(def.secondary).multiplyScalar(0.8);
  const spoMat = new THREE.MeshPhysicalMaterial({ color: spoCol, roughness: 0.38, metalness: 0.35, clearcoat: 0.5, envMapIntensity: 0.9, side: THREE.DoubleSide });
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.23, 1.50), spoMat);
  spoiler.position.set(-2.55, 1.04, 0);
  spoiler.rotation.z = 0.32;
  spoiler.castShadow = true;
  group.add(spoiler);
  for (const z of [-0.74, 0.74]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.015), darkMat);
    ep.position.set(-2.56, 1.04, z);
    group.add(ep);
  }

  // nose / tail decals
  const noseM = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.30),
    new THREE.MeshStandardMaterial({ map: noseDecal(def), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -1 }));
  noseM.position.set(2.66, 0.42, 0);
  noseM.rotation.y = Math.PI / 2; noseM.rotation.x = -0.12;
  group.add(noseM);
  const tailM = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.40),
    new THREE.MeshStandardMaterial({ map: tailDecal(def), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -1 }));
  tailM.position.set(-2.655, 0.62, 0);
  tailM.rotation.y = -Math.PI / 2; tailM.rotation.x = 0.1;
  group.add(tailM);

  // mirror + antenna + exhaust
  const mir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.20), darkMat);
  mir.position.set(0.62, 0.99, -0.97);
  group.add(mir);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 4), darkMat);
  ant.position.set(-1.3, 1.42, 0.3);
  group.add(ant);
  const exMat = new THREE.MeshStandardMaterial({ color: 0x6a6e76, roughness: 0.3, metalness: 0.9 });
  for (const z of [0.94, -0.94]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.22, 8), exMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(-0.35, 0.145, z);
    group.add(ex);
  }

  // wheels
  const wheels = [];
  const wPos = [
    [AXLE_F, 0.80], [AXLE_F, -0.80], [AXLE_R, 0.82], [AXLE_R, -0.82],
  ];
  for (let i = 0; i < 4; i++) {
    const steer = new THREE.Group();
    steer.position.set(wPos[i][0], TIRE_R, wPos[i][1]);
    const spin = buildWheel(def.accent);
    spin.rotation.y = wPos[i][1] > 0 ? 0 : Math.PI;
    const spinWrap = new THREE.Group();
    spinWrap.add(spin);
    steer.add(spinWrap);
    group.add(steer);
    wheels.push({ steer, spin: spinWrap });
  }

  // contact shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.7, 2.5),
    new THREE.MeshBasicMaterial({ map: contactShadowTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.rotation.z = Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.renderOrder = 2;
  group.add(shadow);

  group.traverse(o => { if (o.isMesh && o !== shadow) o.castShadow = true; });
  return { group, wheels, body, def };
}

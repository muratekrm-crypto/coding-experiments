// A320 glass cockpit (agent M): PFD, ND (ARC), E/WD, SD (ENG/CRUISE), ISIS drawn with Canvas2D into
// CanvasTextures on the FG screen meshes (pfd1/pfd2/nd1/nd2/ewd/sd/iesi). MSFS/Airbus-style colours.
// Redraws round-robin (one display per frame => each ~12-20 Hz). Brightness follows day/night (R's HDR units).
import * as THREE from 'three';

const S = 512;
const C = { sky: '#1f7fd6', gnd: '#8b5a2b', white: '#f4f4f4', green: '#29e43c', amber: '#ffb000', cyan: '#2ee6f0', magenta: '#ff4ff3', yellow: '#fff200', grey: '#595e66', red: '#ff3333', tape: '#4b5058' };
const MAGVAR = 12.9;

function mkDisplay(mats) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  for (const { material: m } of mats) {
    m.map = null;
    m.color.setRGB(0.01, 0.01, 0.012);
    m.emissive.setRGB(1, 1, 1);
    m.emissiveMap = tex;
    m.emissiveIntensity = 1;
    m.roughness = 0.18; m.metalness = 0;
    m.transparent = false; m.alphaTest = 0; m.depthWrite = true;
    m.needsUpdate = true;
  }
  return { canvas, g, tex, mats };
}

const f0 = (v) => Math.round(v).toString();
const pad = (v, n) => String(Math.max(0, Math.round(v))).padStart(n, '0');

function text(g, s, x, y, col, size = 22, align = 'center', weight = '') {
  g.fillStyle = col; g.font = `${weight} ${size}px "DejaVu Sans Mono", "Consolas", monospace`; g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(s, x, y);
}

// ------------------------------------------------------------------------------------------ PFD
function drawPFD(g, d) {
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const cx = 236, cy = 262, R = 150;
  const pitch = d.pitch, roll = d.roll, ppd = 5.2;   // px per degree
  // attitude sphere (clipped)
  g.save();
  g.beginPath(); g.rect(cx - 132, cy - 142, 264, 284); g.clip();
  g.translate(cx, cy); g.rotate(-roll * Math.PI / 180);
  g.fillStyle = C.sky; g.fillRect(-400, -800 + pitch * ppd, 800, 800);
  g.fillStyle = C.gnd; g.fillRect(-400, pitch * ppd, 800, 800);
  g.strokeStyle = C.white; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-400, pitch * ppd); g.lineTo(400, pitch * ppd); g.stroke();
  for (let p = -30; p <= 30; p += 2.5) {
    if (p === 0) continue;
    const y = (pitch - p) * ppd, w = p % 10 === 0 ? 46 : p % 5 === 0 ? 26 : 12;
    if (Math.abs(y) > 150) continue;
    g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke();
    if (p % 10 === 0) { text(g, String(Math.abs(p)), -w - 18, y, C.white, 17); text(g, String(Math.abs(p)), w + 18, y, C.white, 17); }
  }
  g.restore();
  // roll scale
  g.strokeStyle = C.white; g.lineWidth = 2.5;
  g.beginPath(); g.arc(cx, cy, R - 16, Math.PI * (1.5 - 1 / 4), Math.PI * (1.5 + 1 / 4)); g.stroke();
  for (const a of [-45, -30, -20, -10, 10, 20, 30, 45]) {
    const r = (a - 90) * Math.PI / 180, l = Math.abs(a) % 30 === 0 || a === 45 || a === -45 ? 14 : 8;
    g.beginPath(); g.moveTo(cx + Math.cos(r) * (R - 16), cy + Math.sin(r) * (R - 16)); g.lineTo(cx + Math.cos(r) * (R - 16 - l), cy + Math.sin(r) * (R - 16 - l)); g.stroke();
  }
  g.fillStyle = C.yellow;
  g.beginPath(); g.moveTo(cx, cy - R + 16); g.lineTo(cx - 9, cy - R); g.lineTo(cx + 9, cy - R); g.closePath(); g.fill();
  g.save(); g.translate(cx, cy); g.rotate(-roll * Math.PI / 180);
  g.beginPath(); g.moveTo(0, -R + 20); g.lineTo(-10, -R + 34); g.lineTo(10, -R + 34); g.closePath(); g.fill();
  g.restore();
  // aircraft symbol
  g.fillStyle = '#000'; g.strokeStyle = C.yellow; g.lineWidth = 4;
  for (const s of [-1, 1]) { g.fillRect(cx + s * 70 - (s > 0 ? 0 : 50), cy - 4, 50, 8); g.strokeRect(cx + s * 70 - (s > 0 ? 0 : 50), cy - 4, 50, 8); }
  g.fillRect(cx - 5, cy - 5, 10, 10); g.strokeRect(cx - 5, cy - 5, 10, 10);
  // speed tape
  const sx = 44, sw = 62, spx = 4.2;
  g.fillStyle = C.tape; g.fillRect(sx, cy - 140, sw, 280);
  g.save(); g.beginPath(); g.rect(sx, cy - 140, sw + 30, 280); g.clip();
  g.strokeStyle = C.white; g.lineWidth = 2;
  const ias = Math.max(30, d.ias);
  for (let v = Math.floor((ias - 40) / 10) * 10; v <= ias + 40; v += 10) {
    if (v < 30) continue;
    const y = cy - (v - ias) * spx;
    g.beginPath(); g.moveTo(sx + sw - 12, y); g.lineTo(sx + sw, y); g.stroke();
    if (v % 20 === 0) text(g, pad(v, 3), sx + 24, y, C.white, 19);
  }
  // trend arrow
  if (Math.abs(d.iasTrend) > 1) { g.strokeStyle = C.yellow; g.beginPath(); g.moveTo(sx + sw + 2, cy); g.lineTo(sx + sw + 2, cy - d.iasTrend * spx); g.stroke(); }
  g.restore();
  g.fillStyle = C.yellow; g.fillRect(sx - 6, cy - 2, sw + 22, 4);
  text(g, pad(d.ias < 30 ? 0 : d.ias, 3), sx + 28, cy - 160, C.cyan, 18);
  // altitude tape
  const ax = 382, aw = 70, apx = 0.62;
  g.fillStyle = C.tape; g.fillRect(ax, cy - 140, aw, 280);
  g.save(); g.beginPath(); g.rect(ax, cy - 140, aw, 280); g.clip();
  g.strokeStyle = C.white;
  for (let a = Math.floor((d.alt - 250) / 100) * 100; a <= d.alt + 250; a += 100) {
    const y = cy - (a - d.alt) * apx;
    g.beginPath(); g.moveTo(ax, y); g.lineTo(ax + 10, y); g.stroke();
    if (a % 500 === 0) text(g, pad(a / 100, 3), ax + 40, y, C.white, 18);
  }
  g.restore();
  g.fillStyle = '#000'; g.fillRect(ax + 6, cy - 18, aw + 8, 36);
  g.strokeStyle = C.yellow; g.lineWidth = 2; g.strokeRect(ax + 6, cy - 18, aw + 8, 36);
  text(g, pad(Math.floor(d.alt / 100), 3), ax + 32, cy, C.green, 22);
  text(g, pad(Math.abs(Math.round(d.alt)) % 100, 2), ax + 66, cy, C.green, 17);
  text(g, pad(d.selAlt / 100, 3) === '000' ? 'FL050' : String(d.selAlt), ax + 36, cy - 160, C.cyan, 18);
  // VS
  const vx = 468;
  g.fillStyle = C.tape; g.fillRect(vx, cy - 110, 26, 220);
  g.strokeStyle = C.white;
  for (const v of [-6, -2, -1, 1, 2, 6]) { const y = cy - Math.sign(v) * Math.min(100, Math.abs(v) <= 2 ? Math.abs(v) * 40 : 80 + (Math.abs(v) - 2) * 5); g.beginPath(); g.moveTo(vx, y); g.lineTo(vx + 8, y); g.stroke(); }
  const vs = d.vs / 1000, vy = cy - Math.sign(vs) * Math.min(100, Math.abs(vs) <= 2 ? Math.abs(vs) * 40 : 80 + (Math.abs(vs) - 2) * 5);
  g.strokeStyle = Math.abs(d.vs) > 6000 ? C.amber : C.green; g.lineWidth = 3;
  g.beginPath(); g.moveTo(vx + 26, cy); g.lineTo(vx + 4, vy); g.stroke();
  if (Math.abs(d.vs) >= 200) text(g, pad(Math.abs(d.vs) / 100, 2), vx + 13, vy + (vs > 0 ? -12 : 12), C.green, 14);
  // heading tape
  const hy = 452;
  g.fillStyle = C.tape; g.fillRect(cx - 132, hy - 18, 264, 40);
  g.save(); g.beginPath(); g.rect(cx - 132, hy - 18, 264, 40); g.clip();
  g.strokeStyle = C.white; g.lineWidth = 2;
  for (let h = Math.floor(d.hdg / 5) * 5 - 25; h <= d.hdg + 25; h += 5) {
    const x = cx + (h - d.hdg) * 5.5, hh = ((h % 360) + 360) % 360;
    g.beginPath(); g.moveTo(x, hy - 18); g.lineTo(x, hy - (h % 10 === 0 ? 6 : 12)); g.stroke();
    if (h % 10 === 0) text(g, String(hh / 10), x, hy + 8, C.white, 17);
  }
  g.restore();
  g.fillStyle = C.yellow; g.fillRect(cx - 1.5, hy - 26, 3, 16);
  // FMA
  g.strokeStyle = C.grey; g.lineWidth = 2;
  for (const x of [98, 196, 294, 392]) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x, 70); g.stroke(); }
  const fma = d.onGround ? ['MAN', 'SRS', 'RWY', '', 'A/THR'] : [d.ap ? 'SPEED' : '', d.ap ? 'ALT' : '', d.ap ? 'HDG' : '', '', d.ap ? 'AP1' : ''];
  if (d.onGround) { text(g, 'FLX', 50, 20, C.white, 18); text(g, '+60', 50, 44, C.cyan, 16); } else text(g, fma[0], 50, 22, C.green, 18);
  text(g, fma[1], 147, 22, C.green, 18); text(g, fma[2], 245, 22, C.green, 18);
  text(g, d.ap ? 'AP1' : '', 450, 16, C.white, 17); text(g, '1FD2', 450, 38, C.white, 17); text(g, fma[4] === 'A/THR' ? 'A/THR' : (d.ap ? 'A/THR' : ''), 450, 60, C.white, 16);
  // QNH
  text(g, 'STD', ax + 36, cy + 172, C.cyan, 18);
}

// ------------------------------------------------------------------------------------------ ND (ARC)
function drawND(g, d) {
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const cx = 256, cy = 404, R = 330;
  const hdg = d.hdg;
  g.save(); g.beginPath(); g.rect(0, 50, S, S - 50); g.clip();
  g.strokeStyle = C.white; g.lineWidth = 2.5;
  g.beginPath(); g.arc(cx, cy, R, Math.PI * 1.18, Math.PI * 1.82); g.stroke();
  g.lineWidth = 1.5; g.setLineDash([8, 10]);
  g.beginPath(); g.arc(cx, cy, R / 2, Math.PI * 1.18, Math.PI * 1.82); g.stroke(); g.setLineDash([]);
  for (let h = 0; h < 360; h += 5) {
    const rel = ((h - hdg + 540) % 360) - 180;
    if (Math.abs(rel) > 58) continue;
    const a = (rel - 90) * Math.PI / 180, l = h % 10 === 0 ? 16 : 8;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a) * (R - l), cy + Math.sin(a) * (R - l)); g.stroke();
    if (h % 30 === 0) text(g, String(h / 10), cx + Math.cos(a) * (R - 32), cy + Math.sin(a) * (R - 32), C.white, h % 90 === 0 ? 22 : 19);
  }
  // track diamond, route line to "SFO"
  const tr = ((d.trk - hdg + 540) % 360) - 180;
  const ta = (tr - 90) * Math.PI / 180;
  g.strokeStyle = C.green; g.lineWidth = 2;
  g.beginPath(); g.moveTo(cx + Math.cos(ta) * (R + 2), cy + Math.sin(ta) * (R + 2)); g.lineTo(cx + Math.cos(ta) * (R - 14), cy + Math.sin(ta) * (R - 14)); g.stroke();
  // waypoint
  const wr = ((d.brgWpt - hdg + 540) % 360) - 180, wa = (wr - 90) * Math.PI / 180, wd = Math.min(R - 20, d.distWpt * (R / 2) / 10);
  const wx = cx + Math.cos(wa) * wd, wy = cy + Math.sin(wa) * wd;
  g.strokeStyle = C.green; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(wx, wy); g.stroke();
  g.strokeStyle = C.white; g.lineWidth = 2; g.beginPath(); g.moveTo(wx, wy - 9); g.lineTo(wx + 9, wy); g.lineTo(wx, wy + 9); g.lineTo(wx - 9, wy); g.closePath(); g.stroke();
  text(g, d.wpt, wx + 16, wy - 14, C.white, 17, 'left');
  g.restore();
  // heading index + aircraft symbol
  g.fillStyle = C.yellow; g.fillRect(cx - 2, cy - R - 22, 4, 26);
  g.strokeStyle = C.yellow; g.lineWidth = 4;
  g.beginPath(); g.moveTo(cx, cy - 26); g.lineTo(cx, cy + 22); g.moveTo(cx - 26, cy - 6); g.lineTo(cx + 26, cy - 6); g.moveTo(cx - 10, cy + 16); g.lineTo(cx + 10, cy + 16); g.stroke();
  // data
  text(g, 'GS', 12, 20, C.white, 17, 'left'); text(g, f0(d.gs), 46, 20, C.green, 20, 'left');
  text(g, 'TAS', 100, 20, C.white, 17, 'left'); text(g, f0(d.tas), 146, 20, C.green, 20, 'left');
  text(g, `${pad(d.windDir, 3)}/${f0(d.windKt)}`, 12, 46, C.green, 18, 'left');
  text(g, d.wpt, 500, 20, C.white, 19, 'right'); text(g, `${pad(d.brgWpt, 3)}°`, 500, 44, C.green, 18, 'right');
  text(g, `${d.distWpt.toFixed(1)} NM`, 500, 68, C.green, 18, 'right');
  text(g, '20', cx + R / 2 * 0.72 + 6, cy - R / 2 * 0.68, C.cyan, 16);
  text(g, 'VOR1', 12, S - 40, C.white, 16, 'left'); text(g, 'SFO', 12, S - 18, C.white, 16, 'left');
  text(g, 'ADF2', 500, S - 40, C.white, 16, 'right'); text(g, 'OSI', 500, S - 18, C.white, 16, 'right');
}

// ------------------------------------------------------------------------------------------ E/WD
function gauge(g, x, y, r, frac, val, label) {
  g.lineWidth = 3; g.strokeStyle = C.white;
  const a0 = Math.PI * 0.8, a1 = Math.PI * 2.05;
  g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke();
  g.strokeStyle = C.red; g.beginPath(); g.arc(x, y, r, a1 - 0.18, a1 + 0.1); g.stroke();
  for (let k = 0; k <= 5; k++) { const a = a0 + (a1 - a0) * k / 5; g.strokeStyle = C.white; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8)); g.stroke(); }
  const a = a0 + (a1 - a0) * Math.max(0, Math.min(1.05, frac));
  g.strokeStyle = C.green; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); g.stroke();
  g.fillStyle = '#000'; g.fillRect(x + 4, y + 6, 68, 30); g.strokeStyle = C.grey; g.lineWidth = 1.5; g.strokeRect(x + 4, y + 6, 68, 30);
  text(g, val, x + 38, y + 22, C.green, 22);
  if (label) text(g, label, x - 20, y + 60, C.white, 16);
}
function drawEWD(g, d) {
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  text(g, 'N1', 256, 70, C.white, 20); text(g, '%', 256, 94, C.cyan, 17);
  gauge(g, 118, 92, 62, d.n1[0] / 104, d.n1[0].toFixed(1));
  gauge(g, 360, 92, 62, d.n1[1] / 104, d.n1[1].toFixed(1));
  text(g, 'EGT', 256, 176, C.white, 20); text(g, '°C', 256, 198, C.cyan, 17);
  gauge(g, 118, 196, 44, d.egt[0] / 950, f0(d.egt[0]));
  gauge(g, 360, 196, 44, d.egt[1] / 950, f0(d.egt[1]));
  text(g, 'N2', 256, 262, C.white, 20); text(g, '%', 256, 282, C.cyan, 16);
  text(g, d.n2[0].toFixed(1), 118, 262, C.green, 24); text(g, d.n2[1].toFixed(1), 380, 262, C.green, 24);
  text(g, 'FF', 256, 306, C.white, 20); text(g, 'KG/H', 256, 326, C.cyan, 15);
  text(g, f0(d.ff[0]), 118, 306, C.green, 24); text(g, f0(d.ff[1]), 380, 306, C.green, 24);
  // flaps
  text(g, 'FOB :', 300, 352, C.white, 17, 'left'); text(g, `${f0(d.fob)} KG`, 365, 352, C.green, 18, 'left');
  text(g, 'S', 330, 390, C.white, 16); text(g, 'F', 470, 390, C.white, 16);
  g.fillStyle = C.green; const fx = 350 + d.flaps * 100; g.fillRect(350, 380, fx - 350, 6);
  text(g, d.flapTxt, 400, 410, C.cyan, 20);
  g.strokeStyle = C.white; g.lineWidth = 2; g.beginPath(); g.moveTo(20, 430); g.lineTo(492, 430); g.stroke();
  const memo = d.onGround ? ['T.O', 'AUTO BRK MAX', 'SIGNS ON', 'CABIN CHECK', 'SPLRS ARM', 'FLAPS T.O', 'T.O CONFIG NORM'] : ['SEAT BELTS', 'NO SMOKING'];
  for (let i = 0; i < Math.min(4, memo.length); i++) text(g, memo[i], 30, 450 + i * 18, i === 0 && d.onGround ? C.white : C.green, 16, 'left');
  if (!d.onGround && d.gearDown) text(g, 'LDG INHIBIT', 330, 450, C.magenta, 16, 'left');
}

// ------------------------------------------------------------------------------------------ SD (ENGINE / CRUISE)
function drawSD(g, d) {
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  text(g, d.onGround ? 'WHEEL' : 'CRUISE', 256, 26, C.white, 22); g.strokeStyle = C.white; g.beginPath(); g.moveTo(206, 42); g.lineTo(306, 42); g.stroke();
  if (d.onGround) {
    text(g, 'BRAKES', 256, 150, C.white, 18);
    for (const [x, t] of [[120, 1], [190, 2], [322, 3], [392, 4]]) { text(g, String(t), x, 180, C.white, 16); text(g, f0(20 + d.brakeT), x, 206, C.green, 20); }
    text(g, '°C', 256, 206, C.cyan, 16);
    text(g, 'AUTO BRK', 256, 280, C.green, 18); text(g, 'MAX', 256, 302, C.green, 18);
    g.strokeStyle = C.green; g.lineWidth = 3;
    for (const [x, y] of [[256, 100], [150, 250], [362, 250]]) { g.beginPath(); g.moveTo(x - 20, y); g.lineTo(x, y + 18); g.lineTo(x + 20, y); g.stroke(); }
  } else {
    text(g, 'ENG', 70, 80, C.white, 18); text(g, 'F.USED', 256, 110, C.white, 17); text(g, 'KG', 256, 132, C.cyan, 15);
    text(g, f0(d.fused / 2), 150, 120, C.green, 22); text(g, f0(d.fused / 2), 362, 120, C.green, 22);
    text(g, 'OIL', 256, 170, C.white, 17); text(g, 'QT', 256, 190, C.cyan, 15);
    text(g, '15.5', 150, 180, C.green, 22); text(g, '15.5', 362, 180, C.green, 22);
    text(g, 'VIB N1', 256, 232, C.white, 16); text(g, '0.8', 150, 232, C.green, 20); text(g, '0.8', 362, 232, C.green, 20);
    text(g, 'AIR', 70, 300, C.white, 18); text(g, 'CKPT 22  FWD 22  AFT 23', 256, 330, C.green, 17);
  }
  g.strokeStyle = C.white; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 420); g.lineTo(S, 420); g.moveTo(170, 420); g.lineTo(170, S); g.moveTo(342, 420); g.lineTo(342, S); g.stroke();
  text(g, 'TAT', 20, 444, C.white, 16, 'left'); text(g, `${d.tat > 0 ? '+' : ''}${f0(d.tat)}`, 80, 444, C.green, 17, 'left'); text(g, '°C', 140, 444, C.cyan, 15, 'left');
  text(g, 'SAT', 20, 470, C.white, 16, 'left'); text(g, `${d.sat > 0 ? '+' : ''}${f0(d.sat)}`, 80, 470, C.green, 17, 'left'); text(g, '°C', 140, 470, C.cyan, 15, 'left');
  text(g, `${pad(d.utcH, 2)} H ${pad(d.utcM, 2)}`, 256, 456, C.green, 22);
  text(g, 'GW', 360, 444, C.white, 16, 'left'); text(g, `${f0(d.gw)} KG`, 400, 444, C.green, 17, 'left');
}

// ------------------------------------------------------------------------------------------ ISIS
function drawISIS(g, d) {
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const cx = 256, cy = 256;
  g.save(); g.beginPath(); g.rect(110, 90, 290, 330); g.clip();
  g.translate(cx, cy); g.rotate(-d.roll * Math.PI / 180);
  g.fillStyle = C.sky; g.fillRect(-400, -800 + d.pitch * 6, 800, 800);
  g.fillStyle = C.gnd; g.fillRect(-400, d.pitch * 6, 800, 800);
  g.strokeStyle = C.white; g.lineWidth = 2;
  for (let p = -20; p <= 20; p += 10) { if (!p) continue; const y = (d.pitch - p) * 6; g.beginPath(); g.moveTo(-40, y); g.lineTo(40, y); g.stroke(); }
  g.restore();
  g.strokeStyle = C.yellow; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 80, cy); g.lineTo(cx - 30, cy); g.moveTo(cx + 30, cy); g.lineTo(cx + 80, cy); g.stroke();
  g.fillStyle = C.tape; g.fillRect(20, 90, 84, 330); g.fillRect(408, 90, 90, 330);
  text(g, pad(d.ias, 3), 62, cy, C.white, 26); text(g, f0(d.alt), 453, cy, C.green, 22);
  text(g, 'STD', 453, 460, C.cyan, 20);
}

export function createA320Displays({ displayMats, props }) {
  const byId = {};
  for (const dm of displayMats) (byId[dm.id] ||= []).push(dm);
  const list = [];
  const add = (id, fn) => { if (byId[id]) list.push({ id, fn, disp: mkDisplay(byId[id]) }); };
  add('pfd1', drawPFD); add('pfd2', drawPFD); add('nd1', drawND); add('nd2', drawND);
  add('ewd', drawEWD); add('sd', drawSD); add('iesi', drawISIS);
  if (!list.length) return null;
  // redraw schedule: captain PFD/ND most often (~18 / 12 Hz at 60 fps), the rest ~6 Hz
  const weight = { pfd1: 3, nd1: 2 };
  const sched = [];
  for (let r = 0; r < 3; r++) for (const it of list) if ((weight[it.id] || 1) > r) sched.push(it);
  const d = { pitch: 0, roll: 0, ias: 0, iasTrend: 0, alt: 0, vs: 0, hdg: 0, trk: 0, gs: 0, tas: 0, onGround: true, ap: false, selAlt: 5000,
    n1: [0, 0], n2: [0, 0], egt: [0, 0], ff: [0, 0], flaps: 0, flapTxt: '', fob: 0, gearDown: true, windDir: 290, windKt: 8,
    wpt: 'SFO', brgWpt: 0, distWpt: 0, tat: 15, sat: 15, utcH: 0, utcM: 0, gw: 64000, brakeT: 0, fused: 0 };
  let k = 0, prevIas = 0, acc = 0;
  const SFO = { x: -1400, z: 12500 };   // approx. SFO VOR in world metres (ORIGIN frame) for the ND
  return {
    update(player, dt, P, night) {
      const V = P.V, st = player?.state || {};
      acc += dt;
      if (acc < 1 / 75) return;             // at most one display per frame
      d.pitch = V.aiPitch; d.roll = V.aiRoll; d.ias = V.asi; d.alt = V.alt; d.vs = V.vsi; d.hdg = V.hdgInd;
      d.iasTrend = d.iasTrend + ((V.asi - prevIas) / Math.max(acc, 1e-3) * 10 - d.iasTrend) * 0.1; prevIas = V.asi;
      d.gs = V.gsKt; d.tas = V.tas; d.onGround = !!st.onGround; d.ap = !!player?.autopilot?.engaged;
      d.trk = d.hdg; d.gearDown = st.gearDown !== false;
      for (let i = 0; i < 2; i++) {
        d.n1[i] = st.n1?.[i] ?? V.n1[i]; d.n2[i] = st.n2?.[i] ?? V.n2[i];
        d.egt[i] = d.n1[i] > 5 ? 380 + d.n1[i] * 4.2 : 20; d.ff[i] = d.n1[i] > 5 ? 250 + Math.pow(d.n1[i] / 100, 3) * 2800 : 0;
      }
      d.flaps = st.flapsPos ?? 0;
      d.flapTxt = d.flaps < 0.05 ? '' : d.flaps < 0.3 ? '1+F' : d.flaps < 0.55 ? '2' : d.flaps < 0.8 ? '3' : 'FULL';
      d.fob = st.fuelKg ?? 8000; d.fused = Math.max(0, 8000 - d.fob);
      const pos = player?.pose?.position;
      if (pos) { const dx = SFO.x - pos.x, dz = SFO.z - pos.z; d.brgWpt = ((Math.atan2(dx, -dz) * 180 / Math.PI - MAGVAR) + 360) % 360; d.distWpt = Math.hypot(dx, dz) / 1852; }
      d.sat = 15 - V.alt * 0.00198; d.tat = d.sat + (V.tas / 100) ** 2 * 0.5;
      const tod = P.env?.timeOfDay ?? 12; const utc = (tod + 7) % 24; d.utcH = Math.floor(utc); d.utcM = Math.floor((utc % 1) * 60);
      // one display per call, round robin
      const it = sched[k % sched.length]; k++; acc = 0;
      it.fn(it.disp.g, d);
      it.disp.tex.needsUpdate = true;
      const bright = 1.1 * (1 - night) + 0.12 * night;       // HDR radiance (R: exposure ~1 day, ~13 night)
      for (const { material } of it.disp.mats) material.emissiveIntensity = bright;
    },
    dispose() { for (const it of list) it.disp.tex.dispose(); },
  };
}

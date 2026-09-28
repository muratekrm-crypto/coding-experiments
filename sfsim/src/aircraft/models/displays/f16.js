// F-16 HUD (green symbology on the combiner, additive) + basic MFD pages (agent M).
import * as THREE from 'three';

const MAGVAR = 12.9;
const G = '#39ff5a';

function mk(size, mats, hud) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false;
  const out = [];
  for (const dm of mats) {
    let m;
    if (hud) {
      m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: true, side: THREE.DoubleSide });
      m.color.setRGB(1, 1, 1);
      dm.mesh.material = m; dm.mesh.renderOrder = 5; dm.mesh.castShadow = false;
    } else {
      m = dm.material;
      m.map = null; m.color.setRGB(0.01, 0.01, 0.012); m.emissive.setRGB(1, 1, 1); m.emissiveMap = tex;
      m.roughness = 0.2; m.metalness = 0; m.transparent = false; m.alphaTest = 0; m.depthWrite = true; m.needsUpdate = true;
    }
    out.push(m);
  }
  return { canvas, g, tex, mats: out };
}

function t(g, s, x, y, size = 20, align = 'center', col = G) {
  g.fillStyle = col; g.font = `${size}px "DejaVu Sans Mono", monospace`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
}

function drawHUD(g, d, S) {
  g.clearRect(0, 0, S, S);
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  g.strokeStyle = G; g.fillStyle = G; g.lineWidth = 2.5;
  const cx = S / 2, cy = S * 0.42, ppd = S / 32;
  // pitch ladder (rotates with roll)
  g.save(); g.translate(cx, cy); g.rotate(-d.roll * Math.PI / 180);
  for (let p = -30; p <= 30; p += 5) {
    const y = (d.pitch - p) * ppd;
    if (Math.abs(y) > S * 0.4) continue;
    if (p === 0) { g.beginPath(); g.moveTo(-S * 0.42, y); g.lineTo(-S * 0.06, y); g.moveTo(S * 0.06, y); g.lineTo(S * 0.42, y); g.stroke(); continue; }
    g.setLineDash(p < 0 ? [10, 8] : []);
    g.beginPath(); g.moveTo(-S * 0.2, y); g.lineTo(-S * 0.07, y); g.lineTo(-S * 0.07, y + (p > 0 ? 10 : -10));
    g.moveTo(S * 0.2, y); g.lineTo(S * 0.07, y); g.lineTo(S * 0.07, y + (p > 0 ? 10 : -10)); g.stroke();
    g.setLineDash([]);
    t(g, String(Math.abs(p)), -S * 0.24, y, 18); t(g, String(Math.abs(p)), S * 0.24, y, 18);
  }
  g.restore();
  // flight path marker (offset by alpha / beta)
  const fx = cx - d.beta * ppd, fy = cy + d.alpha * ppd * 0.8;
  g.beginPath(); g.arc(fx, fy, 9, 0, Math.PI * 2); g.moveTo(fx - 26, fy); g.lineTo(fx - 9, fy); g.moveTo(fx + 9, fy); g.lineTo(fx + 26, fy); g.moveTo(fx, fy - 9); g.lineTo(fx, fy - 20); g.stroke();
  // gun cross
  g.beginPath(); g.moveTo(cx - 12, S * 0.18); g.lineTo(cx + 12, S * 0.18); g.moveTo(cx, S * 0.18 - 12); g.lineTo(cx, S * 0.18 + 12); g.stroke();
  // speed / altitude boxes
  g.strokeRect(S * 0.06, cy - 16, 90, 32); t(g, String(Math.round(d.ias)), S * 0.06 + 45, cy, 22);
  g.strokeRect(S * 0.94 - 100, cy - 16, 100, 32); t(g, Math.round(d.alt).toLocaleString('en-US'), S * 0.94 - 50, cy, 22);
  // speed / altitude scales
  for (let k = -4; k <= 4; k++) {
    const ys = cy + k * 22;
    g.beginPath(); g.moveTo(S * 0.06 + 92, ys); g.lineTo(S * 0.06 + 104, ys); g.moveTo(S * 0.94 - 102, ys); g.lineTo(S * 0.94 - 114, ys); g.stroke();
  }
  // heading tape
  const hy = S * 0.08;
  for (let h = Math.floor(d.hdg / 5) * 5 - 20; h <= d.hdg + 20; h += 5) {
    const x = cx + (h - d.hdg) * 7;
    g.beginPath(); g.moveTo(x, hy); g.lineTo(x, hy + (h % 10 === 0 ? 14 : 8)); g.stroke();
    if (h % 10 === 0) t(g, String(((h % 360) + 360) % 360 / 10 | 0).padStart(2, '0'), x, hy - 12, 17);
  }
  g.beginPath(); g.moveTo(cx, hy + 18); g.lineTo(cx - 7, hy + 28); g.lineTo(cx + 7, hy + 28); g.closePath(); g.stroke();
  // data block
  t(g, `M ${d.mach.toFixed(2)}`, S * 0.08, S * 0.66, 20, 'left');
  t(g, `G ${d.g.toFixed(1)}`, S * 0.08, S * 0.71, 20, 'left');
  t(g, d.gearDown ? 'GEAR' : 'NAV', S * 0.08, S * 0.76, 20, 'left');
  t(g, `AOA ${d.alpha.toFixed(1)}`, S * 0.92, S * 0.66, 20, 'right');
  t(g, `VV ${Math.round(d.vs)}`, S * 0.92, S * 0.71, 20, 'right');
  if (d.ab) t(g, 'AB', S * 0.92, S * 0.76, 20, 'right');
}

function drawMFD(g, d, S) {
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const cx = S / 2, cy = S * 0.62, R = S * 0.36;
  g.strokeStyle = '#6aa8ff'; g.lineWidth = 2;
  for (const r of [R, R * 0.66, R * 0.33]) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
  for (let h = 0; h < 360; h += 30) {
    const a = ((h - d.hdg) - 90) * Math.PI / 180;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a) * (R + 10), cy + Math.sin(a) * (R + 10)); g.stroke();
    t(g, h === 0 ? 'N' : h === 90 ? 'E' : h === 180 ? 'S' : h === 270 ? 'W' : String(h / 10), cx + Math.cos(a) * (R + 26), cy + Math.sin(a) * (R + 26), 18, 'center', '#e8e8e8');
  }
  g.fillStyle = '#e8e8e8'; g.beginPath(); g.moveTo(cx, cy - 14); g.lineTo(cx - 9, cy + 10); g.lineTo(cx + 9, cy + 10); g.closePath(); g.fill();
  t(g, 'HSD', cx, 26, 22, 'center', '#e8e8e8');
  t(g, 'DEP', S * 0.12, 60, 18, 'left', '#e8e8e8'); t(g, 'CNTL', S * 0.88, 60, 18, 'right', '#e8e8e8');
  t(g, `${Math.round(d.ias)} KCAS  ${Math.round(d.alt)} FT`, cx, S - 30, 18, 'center', G);
}

export function createF16Displays({ displayMats, object3d }) {
  const hudM = displayMats.filter((m) => m.id === 'hud'), mfdM = displayMats.filter((m) => m.id === 'mfd');
  const hud = hudM.length ? mk(512, hudM, true) : null;
  const mfd = mfdM.length ? mk(384, mfdM, false) : null;
  const d = { pitch: 0, roll: 0, ias: 0, alt: 0, hdg: 0, vs: 0, mach: 0, g: 1, alpha: 0, beta: 0, gearDown: true, ab: false };
  let k = 0, acc = 0;
  return {
    update(player, dt, P, night) {
      acc += dt; if (acc < 1 / 30) return; acc = 0;
      const V = P.V, st = player?.state || {};
      d.pitch = V.aiPitch; d.roll = V.aiRoll; d.ias = V.asi; d.alt = V.alt; d.hdg = V.hdgInd; d.vs = V.vsi;
      d.mach = V.mach; d.g = V.g; d.alpha = st.alpha || 0; d.beta = st.beta || 0; d.gearDown = st.gearDown !== false; d.ab = !!st.afterburner;
      if (hud && (k++ % 2 === 0 || !mfd)) {
        drawHUD(hud.g, d, 512); hud.tex.needsUpdate = true;
        for (const m of hud.mats) m.color.setRGB(1, 1, 1).multiplyScalar(1.6 * (1 - night) + 0.15 * night);
      } else if (mfd) {
        drawMFD(mfd.g, d, 384); mfd.tex.needsUpdate = true;
        for (const m of mfd.mats) m.emissiveIntensity = 1.0 * (1 - night) + 0.1 * night;
      }
    },
    dispose() { hud?.tex.dispose(); mfd?.tex.dispose(); },
  };
}

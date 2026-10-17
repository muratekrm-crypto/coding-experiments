// Drawn faces: an RGBA "ink" texture painted in head space and projected onto the
// sculpted head from the front. RGB is the colour laid over the skin, A how much of it.
// Eyes (sclera, iris, catchlight), lid lines, brows, lips, folds, age lines and stubble.
import * as THREE from "../vendor/three.module.min.js";
import { FACE } from "./anatomy.js";
import { rng, hashStr } from "./util.js";

export const FACE_MAP = { size: 0.24, y0: -0.15, h: 0.28 };   // head-space window covered by the map
const cache = new Map();

function col(c, a = 1) {
  const k = new THREE.Color(c);
  return `rgba(${Math.round(k.r * 255)},${Math.round(k.g * 255)},${Math.round(k.b * 255)},${a})`;
}

// look: { face, hairColor, beardColor, eyeColor, age, stubble, fem, brows }
export function faceTexture(look = {}) {
  const f = { ...FACE, ...(look.face || {}) };
  const key = JSON.stringify([f, look.hairColor, look.beardColor, look.eyeColor, look.stubble, look.mustache, look.beard, look.brows, look.sex]);
  if (cache.has(key)) return cache.get(key);
  const N = 512;
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const S = N / FACE_MAP.size;
  // head space (metres) → canvas pixels
  const X = (x) => (0.5 + x / FACE_MAP.size) * N;
  const Y = (y) => N - ((y - FACE_MAP.y0) / FACE_MAP.h) * N;
  const W = f.width, L = f.long, fem = look.sex === "f" ? 1 : f.fem || 0;
  const age = f.age || 0;
  const R = rng(hashStr(key));
  const ink = "rgba(10,8,8,";
  const hair = look.hairColor ?? 0x2a211b;
  const browC = new THREE.Color(hair).multiplyScalar(0.55);
  g.lineCap = "round"; g.lineJoin = "round";

  const stroke = (pts, w0, w1, color) => {
    // tapered stroke through points (head space), width in mm
    for (let i = 0; i < pts.length - 1; i++) {
      const t0 = i / (pts.length - 1), t1 = (i + 1) / (pts.length - 1);
      const wa = w0 + (w1 - w0) * t0, wb = w0 + (w1 - w0) * t1;
      g.strokeStyle = color;
      g.lineWidth = ((wa + wb) / 2) * S / 1000;
      g.beginPath(); g.moveTo(X(pts[i][0]), Y(pts[i][1])); g.lineTo(X(pts[i + 1][0]), Y(pts[i + 1][1])); g.stroke();
    }
  };
  const curve = (a, c, b, n = 12) => {
    const out = [];
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
    return out;
  };

  // ---- stubble / shaved-beard shadow (men)
  if (!fem && look.stubble !== false) {
    const amt = look.stubble ?? 0.55;
    const sc = new THREE.Color(hair).lerp(new THREE.Color(0x3a4450), 0.5);
    for (let i = 0; i < 2600 * amt; i++) {
      const x = (R() - 0.5) * 0.13, y = -0.03 - R() * 0.1;
      const ax = Math.abs(x);
      // jaw, chin and upper lip; not the cheekbones
      const top = -0.03 - Math.max(0, 0.035 - ax) * 0.0 - (ax > 0.03 ? 0.012 : 0.012);
      if (y > top || (ax < 0.022 && y > -0.047 * L && y < -0.066 * L)) continue;
      if (ax > 0.06) continue;
      g.fillStyle = col(sc, 0.05 + R() * 0.07);
      g.fillRect(X(x), Y(y), 1.4, 1.4);
    }
  }

  // ---- painted depth under the line work: deep-set eye sockets, cheek hollows under the
  // cheekbones, the shadow side of the nose and under its tip, the dip below the lower lip
  const soft = (cx, cy, rx, ry, a, rot = 0) => {
    g.save();
    g.translate(X(cx), Y(cy)); g.rotate(rot); g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx * S);
    gr.addColorStop(0, `rgba(40,24,20,${a})`); gr.addColorStop(0.55, `rgba(40,24,20,${a * 0.55})`); gr.addColorStop(1, "rgba(40,24,20,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx * S, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  const deep = fem ? 0.6 : 1;
  for (const s of [1, -1]) {
    soft(0.026 * s * W, 0.0175, 0.021, 0.0125, 0.28 * deep, -0.12 * s);        // orbit under the brow
    soft(0.016 * s * W, 0.012, 0.009, 0.011, 0.24 * deep);                       // inner corner beside the bridge
    soft(0.033 * s * W, 0.0015, 0.017, 0.007, 0.12 * deep);                      // under the eye
    soft(0.047 * s * W, -0.031 * L, 0.014, 0.024, (0.13 + 0.16 * age) * deep, 0.35 * s);  // cheek hollow
    soft(0.058 * s * W, 0.03, 0.012, 0.03, 0.11 * deep);                         // temple
  }
  soft(-0.0085, -0.006 * L, 0.006, 0.02, 0.26);                                  // shadow side of the nose
  soft(0, -0.033 * L, 0.013, 0.0055, 0.3);                                       // under the nose tip
  soft(0, -0.067 * L, 0.012, 0.005, 0.24);                                       // below the lower lip

  // ---- eyes
  for (const s of [1, -1]) {
    const ex = 0.031 * s * W, ey = 0.0105;
    const inner = [ex - 0.0122 * s, ey + 0.0004], outer = [ex + 0.0132 * s, ey + 0.0022];
    // almond: upper and lower lid curves
    const up = curve(inner, [ex + 0.001 * s, ey + 0.0092], outer, 14);
    const lo = curve(outer, [ex - 0.001 * s, ey - 0.0044], inner, 14);
    g.save();
    g.beginPath();
    g.moveTo(X(up[0][0]), Y(up[0][1]));
    for (const p of up) g.lineTo(X(p[0]), Y(p[1]));
    for (const p of lo) g.lineTo(X(p[0]), Y(p[1]));
    g.closePath();
    g.fillStyle = "rgba(188,180,166,0.96)";
    g.fill();
    g.clip();
    // iris, pupil, lid shadow, catchlight
    const ic = new THREE.Color(look.eyeColor ?? 0x3a2a1c);
    const ir = 0.0056;
    g.fillStyle = col(ic, 1); g.beginPath(); g.arc(X(ex), Y(ey + 0.0008), ir * S, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(8,6,6,0.9)"; g.lineWidth = 0.0009 * S; g.beginPath(); g.arc(X(ex), Y(ey + 0.0008), ir * S, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "rgba(6,5,5,1)"; g.beginPath(); g.arc(X(ex), Y(ey + 0.0008), 0.0025 * S, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(20,16,14,0.55)"; g.fillRect(X(ex - 0.016), Y(ey + 0.012), 0.032 * S, 0.0042 * S);
    g.fillStyle = "rgba(255,255,255,1)"; g.beginPath(); g.arc(X(ex + 0.0022 * s * 0 + 0.0019), Y(ey + 0.0032), 0.0011 * S, 0, Math.PI * 2); g.fill();
    g.restore();
    // upper lid line (heavy toward the outer corner), lashes flick, crease
    stroke(up, 0.8, 1.6, ink + "0.95)");
    stroke([[outer[0], outer[1]], [outer[0] + 0.0028 * s, outer[1] + 0.0016]], 1.6, 0.5, ink + "0.9)");
    stroke(curve([inner[0] + 0.001 * s, inner[1] + 0.006], [ex, ey + 0.0152], [outer[0] - 0.001 * s, outer[1] + 0.0058], 10), 0.5, 0.8, ink + "0.55)");
    // lower lid
    stroke(lo.slice(1, 11), 0.35, 0.8, ink + "0.55)");
    // bags under the eyes (age)
    if (age > 0.2) stroke(curve([ex - 0.009 * s, ey - 0.008], [ex, ey - 0.0125], [ex + 0.011 * s, ey - 0.007], 8), 0.5, 0.3, ink + `${0.25 + age * 0.3})`);
    if (age > 0.4) for (let k = 0; k < 3; k++) stroke([[outer[0] + 0.004 * s, outer[1] + 0.002 - k * 0.003], [outer[0] + 0.011 * s, outer[1] + 0.004 - k * 0.0048]], 0.45, 0.2, ink + `${0.2 + age * 0.25})`);
    // brows
    if (look.brows !== "none") {
      const bw = (look.brows === "bushy" ? 3.8 : fem ? 1.7 : 3.0) * (0.85 + 0.3 * (f.brow - 1) + 0.15);
      const b0 = [0.011 * s * W, 0.027], b1 = [0.03 * s * W, 0.0345 + (fem ? 0.002 : 0)], b2 = [0.049 * s * W, 0.0305];
      const pts = curve(b0, b1, b2, 12);
      stroke(pts, bw, bw * 0.45, col(browC, 0.92));
      for (let k = 0; k < 14; k++) {
        const t = k / 13, p = pts[Math.round(t * 12)];
        stroke([[p[0], p[1] - 0.0018], [p[0] + 0.004 * s, p[1] + 0.0014]], 0.45, 0.2, col(browC.clone().multiplyScalar(0.7), 0.8));
      }
    }
    // cheekbone shadow hatching (comic style)
    for (let k = 0; k < 4; k++) stroke([[0.046 * s * W - k * 0.002 * s, -0.026 - k * 0.004], [0.056 * s * W - k * 0.002 * s, -0.015 - k * 0.004]], 0.5, 0.25, ink + `${0.06 + 0.12 * age})`);
  }

  // ---- nose
  const nl = f.nose, nw = f.noseW;
  for (const s of [1, -1]) {
    // nostril and ala crease
    stroke(curve([0.0065 * s * nw, -0.029 * L], [0.011 * s * nw, -0.031 * L], [0.0155 * s * nw, -0.026 * L], 8), 0.9, 0.5, ink + "0.7)");
    stroke(curve([0.0165 * s * nw, -0.024 * L], [0.019 * s * nw, -0.02 * L], [0.016 * s * nw, -0.014 * L], 8), 0.55, 0.25, ink + "0.45)");
    // nasolabial fold
    const fold = 0.25 + 0.5 * age + (fem ? -0.15 : 0.1);
    stroke(curve([0.018 * s * nw, -0.024 * L], [0.03 * s, -0.04 * L], [0.028 * s, -0.064 * L], 12), 0.8 * fold + 0.3, 0.2, ink + `${0.25 + fold * 0.45})`);
  }
  // bridge side line (reads as the nose's shadow edge)
  stroke(curve([-0.006, 0.02], [-0.0075, 0.0], [-0.009, -0.018 * L], 10), 0.5, 0.25, ink + "0.35)");

  // ---- mouth
  const my = -0.0565 * L, mw = 0.019 * (fem ? 0.95 : 1);
  const lipC = new THREE.Color(fem ? 0x9a4a44 : 0x8a5a4c);
  g.fillStyle = col(lipC, fem ? 0.55 : 0.35);
  g.beginPath();
  const upperLip = [[-mw, my], [-0.008, my + 0.006], [0, my + 0.0045], [0.008, my + 0.006], [mw, my]];
  g.moveTo(X(upperLip[0][0]), Y(upperLip[0][1]));
  for (const p of upperLip) g.lineTo(X(p[0]), Y(p[1]));
  g.lineTo(X(0.012), Y(my - 0.0075)); g.lineTo(X(-0.012), Y(my - 0.0075)); g.closePath(); g.fill();
  stroke(curve([-mw, my - 0.0006], [0, my + 0.0012], [mw, my - 0.0006], 14), 1.2, 1.2, ink + "0.92)");
  for (const s of [1, -1]) stroke([[mw * s, my - 0.0006], [(mw + 0.0035) * s, my - 0.0025]], 0.9, 0.3, ink + "0.7)");
  // under-lip shadow and chin
  stroke(curve([-0.009, -0.07 * L], [0, -0.0735 * L], [0.009, -0.07 * L], 8), 0.9, 0.4, ink + "0.4)");
  if (!fem && (f.chin ?? 1) > 1.05) stroke([[0, -0.098 * L], [0, -0.108 * L]], 0.7, 0.3, ink + "0.35)");

  // ---- age: forehead lines
  if (age > 0.25) for (let k = 0; k < 3; k++) {
    const y = 0.052 + k * 0.009;
    stroke(curve([-0.034, y + 0.002], [0, y - 0.002 + R() * 0.002], [0.034, y + 0.002], 10), 0.35 + age * 0.2, 0.2, ink + `${0.12 + age * 0.25})`);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

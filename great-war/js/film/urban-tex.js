// Canvas textures for architecture: a window atlas (glazing patterns x interior variants, in a
// day version tinted by vertex colour and a lit night version) and wrought-iron railing panels.
// Textures are mipmapped, so thin glazing bars and railing bars stay clean at any distance.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial } from "./ink.js";
import { rng } from "./util.js";

export const WIN_ROWS = { T: 0, sash: 1, french: 2, cross: 3, grille: 4, lattice: 5, none: 4 };
export const WIN_VARIANTS = 8;
const CW = 128, CH = 256, COLS = 8, ROWS = 6;

function drawFrames(g, x0, y0, type, col, lit) {
  const W = CW, H = CH;
  g.fillStyle = col;
  const fr = 9, bar = 4;
  // outer frame
  g.fillRect(x0, y0, W, fr); g.fillRect(x0, y0 + H - fr, W, fr); g.fillRect(x0, y0, fr, H); g.fillRect(x0 + W - fr, y0, fr, H);
  if (type === "T") {
    const ty = y0 + H * 0.28;
    g.fillRect(x0, ty - 4, W, 9);
    g.fillRect(x0 + W / 2 - 4, ty, 8, H - (ty - y0));
    g.fillRect(x0 + W / 2 - 2, y0, 4, ty - y0);
    // inner sash edges
    g.fillRect(x0 + fr + 4, ty, 3, H - (ty - y0) - fr); g.fillRect(x0 + W - fr - 7, ty, 3, H - (ty - y0) - fr);
    g.fillRect(x0, y0 + H * 0.64, W, 3);
  } else if (type === "sash") {
    g.fillRect(x0, y0 + H / 2 - 5, W, 10);
    for (const u of [1 / 3, 2 / 3]) g.fillRect(x0 + W * u - bar / 2, y0, bar, H);
    for (const v of [0.25, 0.75]) g.fillRect(x0, y0 + H * v - bar / 2, W, bar);
  } else if (type === "french") {
    g.fillRect(x0 + W / 2 - 5, y0, 10, H);
    for (let i = 1; i <= 3; i++) g.fillRect(x0, y0 + (H * i) / 4 - 2, W, 4);
    g.fillRect(x0, y0 + H - 34, W, 6);
  } else if (type === "cross") {
    g.fillRect(x0 + W / 2 - 4, y0, 8, H);
    g.fillRect(x0, y0 + H * 0.38 - 4, W, 8);
    g.fillRect(x0 + W / 4 - 1.5, y0 + H * 0.38, 3, H * 0.62); g.fillRect(x0 + (3 * W) / 4 - 1.5, y0 + H * 0.38, 3, H * 0.62);
  } else if (type === "grille") {
    g.fillStyle = lit ? "#000" : "#2a2a2a";
    for (let i = 1; i < 6; i++) g.fillRect(x0 + (W * i) / 6 - 3, y0, 6, H);
    g.fillRect(x0, y0 + H * 0.35, W, 5); g.fillRect(x0, y0 + H * 0.7, W, 5);
  } else if (type === "lattice") {
    g.fillStyle = lit ? "#000" : col;
    for (let i = 1; i < 10; i++) g.fillRect(x0 + (W * i) / 10 - 1.5, y0, 3, H);
    for (let j = 1; j < 18; j++) g.fillRect(x0, y0 + (H * j) / 18 - 1.5, W, 3);
  }
}

// Window atlas: returns { day: {tex, mat}, lit: {tex, mat}, uv(type, variant) → [u0,v0,u1,v1] }
let atlas = null;
export function windowAtlas() {
  if (atlas) return atlas;
  const mk = (lit) => {
    const cv = document.createElement("canvas");
    cv.width = CW * COLS; cv.height = 2048;
    const g = cv.getContext("2d", { willReadFrequently: true });
    const r = rng(lit ? 91 : 17);
    g.fillStyle = "#000"; g.fillRect(0, 0, cv.width, cv.height);
    const types = ["T", "sash", "french", "cross", "grille", "lattice"];
    types.forEach((type, row) => {
      for (let v = 0; v < COLS; v++) {
        const x0 = v * CW, y0 = row * CH;
        if (!lit) {
          // dark glass with a faint sky reflection and a diagonal glint
          const gr = g.createLinearGradient(x0, y0, x0, y0 + CH);
          gr.addColorStop(0, v % 2 ? "#2c323a" : "#20252c"); gr.addColorStop(0.5, "#15181d"); gr.addColorStop(1, "#0e1014");
          g.fillStyle = gr; g.fillRect(x0, y0, CW, CH);
          if (v === 1 || v === 6) { g.fillStyle = "rgba(160,170,180,0.18)"; g.beginPath(); g.moveTo(x0 + CW * 0.2, y0); g.lineTo(x0 + CW * 0.55, y0); g.lineTo(x0 + CW * 0.1, y0 + CH * 0.7); g.lineTo(x0, y0 + CH * 0.7); g.closePath(); g.fill(); }
          if (v === 2 || v === 3) {
            // lace curtains, gathered to the sides, scalloped hems and folds
            for (const side of [0, 1]) {
              const cw = CW * (v === 2 ? 0.42 : 0.3), cx0 = side ? x0 + CW - cw : x0;
              g.fillStyle = "#b8b2a4"; g.fillRect(cx0, y0, cw, CH * 0.97);
              for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(60,55,50,${0.12 + r() * 0.12})`; g.fillRect(cx0 + (k / 7) * cw, y0, 2 + r() * 3, CH); }
              g.fillStyle = "rgba(255,255,250,0.25)"; for (let k = 0; k < 40; k++) g.fillRect(cx0 + r() * cw, y0 + r() * CH, 2, 2);
            }
            if (v === 3) { g.fillStyle = "#5a4636"; g.fillRect(x0, y0, CW * 0.14, CH); g.fillRect(x0 + CW * 0.86, y0, CW * 0.14, CH); g.fillRect(x0, y0, CW, 14); }
          }
          if (v === 4 || v === 5) {
            // roller blind pulled part way (or right down)
            const bh = v === 4 ? CH * 0.45 : CH * 0.92;
            g.fillStyle = "#cfc6ae"; g.fillRect(x0, y0, CW, bh);
            g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x0, y0 + bh - 6, CW, 6);
            g.fillStyle = "#6a5a40"; g.beginPath(); g.arc(x0 + CW / 2, y0 + bh + 8, 5, 0, Math.PI * 2); g.fill();
          }
          if (v === 7) { // shutters closed inside: louvres
            g.fillStyle = "#4a4a40"; g.fillRect(x0, y0, CW, CH);
            g.fillStyle = "#2a2a24"; for (let yy = 6; yy < CH; yy += 10) g.fillRect(x0, y0 + yy, CW, 4);
          }
          drawFrames(g, x0, y0, type, "#ffffff", false);
        } else {
          // lit interior: warm, uneven, with curtains and silhouettes
          const gr = g.createRadialGradient(x0 + CW * (0.3 + r() * 0.4), y0 + CH * 0.55, 10, x0 + CW / 2, y0 + CH / 2, CH * 0.75);
          gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.6, "#e6d2b0"); gr.addColorStop(1, "#8a7050");
          g.fillStyle = gr; g.fillRect(x0, y0, CW, CH);
          if (v === 2 || v === 3) {
            for (const side of [0, 1]) {
              const cw = CW * (v === 2 ? 0.4 : 0.28), cx0 = side ? x0 + CW - cw : x0;
              g.fillStyle = v === 2 ? "rgba(255,236,200,0.85)" : "#3a2414"; g.fillRect(cx0, y0, cw, CH);
              for (let k = 0; k < 6; k++) { g.fillStyle = "rgba(90,60,30,0.35)"; g.fillRect(cx0 + (k / 6) * cw, y0, 3, CH); }
            }
          }
          if (v === 4 || v === 5) { const bh = v === 4 ? CH * 0.45 : CH * 0.92; g.fillStyle = "#b07840"; g.fillRect(x0, y0, CW, bh); g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(x0, y0 + bh - 5, CW, 5); }
          if (v === 6) {
            // a figure standing at the window (head and shoulders in silhouette)
            g.fillStyle = "#1a120c";
            const hx = x0 + CW * (0.35 + r() * 0.3), hy = y0 + CH * 0.42;
            g.beginPath(); g.ellipse(hx, hy, 15, 19, 0, 0, Math.PI * 2); g.fill();
            g.beginPath(); g.moveTo(hx - 42, y0 + CH); g.quadraticCurveTo(hx - 40, hy + 30, hx, hy + 22); g.quadraticCurveTo(hx + 40, hy + 30, hx + 42, y0 + CH); g.fill();
          }
          if (v === 7) { // lamp shade and a table edge
            g.fillStyle = "#2a1a0e"; g.fillRect(x0, y0 + CH * 0.8, CW, CH * 0.2);
            g.fillStyle = "#3a5a2a"; g.beginPath(); g.moveTo(x0 + CW * 0.35, y0 + CH * 0.62); g.lineTo(x0 + CW * 0.65, y0 + CH * 0.62); g.lineTo(x0 + CW * 0.58, y0 + CH * 0.52); g.lineTo(x0 + CW * 0.42, y0 + CH * 0.52); g.fill();
          }
          drawFrames(g, x0, y0, type, "#050403", true);
        }
      }
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.generateMipmaps = true;
    return tex;
  };
  const dayTex = mk(false), litTex = mk(true);
  const dayMat = inkMaterial({ name: "u_windows", color: 0xffffff, map: dayTex, vertexColors: true, roughness: 0.18, metalness: 0.35, hatch: 0.6, hatchAmt: 0.7, paint: 0.0, lineW: 0.4 });
  const litMat = new THREE.MeshBasicMaterial({ map: litTex, vertexColors: true, color: new THREE.Color(2.2, 2.2, 2.2), toneMapped: false, fog: true });
  const uv = (type, v) => {
    const row = WIN_ROWS[type] ?? 0;
    const u0 = (v % COLS) * CW / (CW * COLS), u1 = ((v % COLS) + 1) * CW / (CW * COLS);
    const vt = 1 - (row * CH) / 2048, vb = 1 - ((row + 1) * CH) / 2048;
    return [u0 + 0.002, vb + 0.001, u1 - 0.002, vt - 0.001];
  };
  atlas = { dayTex, litTex, dayMat, litMat, uv };
  return atlas;
}

// Wrought-iron railing panel (repeats along u every 0.6 m); alpha-tested.
let railTex = null;
export function railingMaterial() {
  if (railTex) return railTex;
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 128;
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.clearRect(0, 0, 256, 128);
  g.strokeStyle = "#fff"; g.fillStyle = "#fff"; g.lineCap = "round";
  // rails
  g.fillRect(0, 2, 256, 7); g.fillRect(0, 118, 256, 7); g.fillRect(0, 34, 256, 4);
  // bars
  for (let x = 8; x < 256; x += 21) g.fillRect(x - 2, 38, 4, 80);
  // scrolls in the frieze band
  g.lineWidth = 3.2;
  for (let x = 0; x < 256; x += 64) {
    g.beginPath(); g.arc(x + 16, 22, 10, Math.PI * 0.1, Math.PI * 1.9); g.stroke();
    g.beginPath(); g.arc(x + 48, 22, 10, Math.PI * 1.1, Math.PI * 0.9); g.stroke();
    g.beginPath(); g.moveTo(x + 32, 9); g.lineTo(x + 32, 34); g.stroke();
  }
  // lower panel: a lozenge every other bay
  for (let x = 0; x < 256; x += 64) { g.beginPath(); g.moveTo(x + 32, 60); g.lineTo(x + 50, 80); g.lineTo(x + 32, 100); g.lineTo(x + 14, 80); g.closePath(); g.stroke(); }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  const m = inkMaterial({ name: "u_railing", color: 0xffffff, map: tex, vertexColors: true, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide, lineW: 0.4 });
  m.alphaTest = 0.45;
  m.transparent = false;
  railTex = m;
  return m;
}

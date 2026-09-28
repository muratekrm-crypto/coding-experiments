// Canvas textures for interiors: parquet, marble, damask, rugs, kilims, wall maps, window views,
// painted ceilings, calligraphy roundels, tiles, mirror reflections, blackboards, portraits.
// Self-contained (no imports from props.js) so props.js can use these without a cycle.
import * as THREE from "../vendor/three.module.min.js";
import { rng, fbm2, noise2, clamp, lerp } from "./util.js";

const cache = new Map();
// Cached canvas texture. repeat: wrap for tiling (materials use world-space UVs, see Kit).
export function canvasTex(key, w, h, draw, repeat = false) {
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d", { willReadFrequently: true });
  draw(g, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}
const hex = (c) => "#" + new THREE.Color(c).getHexString();
function shade(c, k) { const col = new THREE.Color(c); col.multiplyScalar(k); return "#" + col.getHexString(); }
function rgba(c, a) { const col = new THREE.Color(c); return `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},${a})`; }

// ---------------------------------------------------------------- floors
// Herringbone parquet (planks 6:1). One tile covers `PARQUET_M` metres; seamless.
export const PARQUET_M = 1.19;
export function parquetTex(color = 0x6a4a30, kind = "herringbone") {
  return canvasTex("parquet:" + kind + color, 1024, 1024, (g, W, H) => {
    const r = rng(17);
    g.fillStyle = shade(color, 0.5); g.fillRect(0, 0, W, H);
    if (kind === "boards") {
      const bw = W / 8;
      for (let i = 0; i < 8; i++) {
        let y = -r() * 400;
        while (y < H) {
          const len = 300 + r() * 500;
          plank(g, i * bw, y, bw, len, color, r, false);
          y += len;
        }
      }
      return;
    }
    if (kind === "versailles") {
      // Versailles panels: a square frame with an interlaced diagonal lattice inside
      const S = W / 2;
      for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) {
        const x0 = cx * S, y0 = cy * S, b = S * 0.09;
        g.save(); g.beginPath(); g.rect(x0 + b, y0 + b, S - 2 * b, S - 2 * b); g.clip();
        g.translate(x0 + S / 2, y0 + S / 2);
        for (const a of [Math.PI / 4, -Math.PI / 4]) {
          g.save(); g.rotate(a);
          for (let k = -4; k <= 4; k++) {
            const off = k * S * 0.2;
            for (let seg = -3; seg < 3; seg++) plank(g, off - S * 0.035, seg * S * 0.2 + S * 0.035, S * 0.07, S * 0.13, color, r, true, 0.9);
          }
          g.restore();
        }
        g.restore();
        plank(g, x0, y0, S, b, color, r, false, 1.05); plank(g, x0, y0 + S - b, S, b, color, r, false, 1.05);
        plank(g, x0, y0, b, S, color, r, true, 1.05); plank(g, x0 + S - b, y0, b, S, color, r, true, 1.05);
      }
      return;
    }
    // herringbone: lattice (1,1)*k + (N,-N)*m in plank-width units, drawn rotated 45 degrees
    const N = 6, a = 2, b = N * a;
    const w = W / (Math.SQRT2 * N * a);
    g.save();
    g.translate(0, 0);
    g.rotate(Math.PI / 4);
    const col = (k, m, o) => { const kk = ((k % b) + b) % b, mm = ((m % a) + a) % a; return 0.78 + 0.34 * frac(Math.sin(kk * 12.9898 + mm * 78.233 + o * 3.1) * 43758.5453); };
    for (let k = -60; k < 60; k++) for (let m = -12; m < 12; m++) {
      const ox = (k + m * N) * w, oy = (k - m * N) * w;
      plankTone(g, ox, oy, N * w, w, color, col(k, m, 0), false);
      plankTone(g, ox + N * w, oy + (1 - N) * w, w, N * w, color, col(k, m, 1), true);
    }
    g.restore();
  }, true);
}
function frac(x) { return x - Math.floor(x); }
function plankTone(g, x, y, w, h, color, k, vertical) {
  g.fillStyle = shade(color, k);
  g.fillRect(x, y, w, h);
  // grain
  g.strokeStyle = rgba(0x000000, 0.1); g.lineWidth = 1;
  const n = 4;
  for (let i = 1; i < n; i++) {
    g.beginPath();
    if (vertical) { const xx = x + (i / n) * w + Math.sin(i * 7.1 + y) * 2; g.moveTo(xx, y); g.lineTo(xx + Math.sin(y + i) * 3, y + h); }
    else { const yy = y + (i / n) * h + Math.sin(i * 5.3 + x) * 2; g.moveTo(x, yy); g.lineTo(x + w, yy + Math.sin(x + i) * 3); }
    g.stroke();
  }
  g.strokeStyle = "rgba(10,6,3,0.85)"; g.lineWidth = 2.2;
  g.strokeRect(x, y, w, h);
}
function plank(g, x, y, w, h, color, r, vertical, k = 1) { plankTone(g, x, y, w, h, color, k * (0.8 + 0.3 * r()), vertical); }

// Marble checkerboard (tile size = half the texture). kind: "check" | "diamond"
export function marbleTex(c1 = 0xd8d2c4, c2 = 0x2a2624, kind = "check") {
  return canvasTex("marble:" + kind + c1 + ":" + c2, 1024, 1024, (g, W, H) => {
    const S = W / 2;
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const dark = (x + y) % 2 === 1;
      g.fillStyle = hex(dark ? c2 : c1); g.fillRect(x * S, y * S, S, S);
    }
    if (kind === "diamond") {
      g.fillStyle = hex(c2);
      g.beginPath(); g.moveTo(S, S - S * 0.25); g.lineTo(S + S * 0.25, S); g.lineTo(S, S + S * 0.25); g.lineTo(S - S * 0.25, S); g.fill();
    }
    // veins
    const r = rng(9);
    for (let i = 0; i < 40; i++) {
      let x = r() * W, y = r() * H;
      g.strokeStyle = r() < 0.5 ? "rgba(90,84,76,0.22)" : "rgba(230,224,210,0.12)";
      g.lineWidth = 0.8 + r() * 1.8;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 18; s++) { x += (r() - 0.3) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
    g.strokeStyle = "rgba(8,8,8,0.8)"; g.lineWidth = 3;
    for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * S, 0); g.lineTo(i * S, H); g.stroke(); g.beginPath(); g.moveTo(0, i * S); g.lineTo(W, i * S); g.stroke(); }
  }, true);
}

// Encaustic / cement tiles (Ottoman, Balkan, cafe floors): 4 tiles per texture
export function cementTileTex(c1 = 0x5a2c22, c2 = 0x7a6e5c, c3 = 0x2e2e34) {
  return canvasTex("ctile:" + c1 + c2 + c3, 512, 512, (g, W, H) => {
    const S = W / 2;
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const x0 = x * S, y0 = y * S;
      g.fillStyle = hex(c2); g.fillRect(x0, y0, S, S);
      g.fillStyle = hex(c1);
      g.beginPath(); g.moveTo(x0 + S / 2, y0 + S * 0.12); g.lineTo(x0 + S * 0.88, y0 + S / 2); g.lineTo(x0 + S / 2, y0 + S * 0.88); g.lineTo(x0 + S * 0.12, y0 + S / 2); g.fill();
      g.fillStyle = hex(c3);
      for (const [cx, cy] of [[0, 0], [S, 0], [0, S], [S, S]]) { g.beginPath(); g.arc(x0 + cx, y0 + cy, S * 0.22, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = hex(c2); g.beginPath(); g.arc(x0 + S / 2, y0 + S / 2, S * 0.13, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(10,10,10,0.7)"; g.lineWidth = 2; g.strokeRect(x0, y0, S, S);
    }
  }, true);
}

// ---------------------------------------------------------------- walls
// Damask wallpaper / silk hanging: ogee lattice with a stylised flower, tone on tone.
export function damaskTex(color = 0x3a4a3a, contrast = 0.22) {
  return canvasTex("damask:" + color + contrast, 512, 1024, (g, W, H) => {
    g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
    const lite = shade(color, 1 + contrast), dark = shade(color, 1 - contrast * 0.6);
    const motif = (cx, cy, s) => {
      g.fillStyle = lite;
      g.beginPath();
      g.moveTo(cx, cy - s);
      g.bezierCurveTo(cx + s * 0.55, cy - s * 0.55, cx + s * 0.5, cy + s * 0.1, cx, cy + s * 0.25);
      g.bezierCurveTo(cx - s * 0.5, cy + s * 0.1, cx - s * 0.55, cy - s * 0.55, cx, cy - s);
      g.fill();
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx, cy + s * 0.2);
        g.bezierCurveTo(cx + sx * s * 0.7, cy + s * 0.1, cx + sx * s * 0.8, cy + s * 0.6, cx + sx * s * 0.35, cy + s * 0.75);
        g.bezierCurveTo(cx + sx * s * 0.5, cy + s * 0.45, cx + sx * s * 0.3, cy + s * 0.35, cx, cy + s * 0.35);
        g.fill();
      }
      g.fillRect(cx - s * 0.03, cy + s * 0.2, s * 0.06, s * 0.7);
      g.fillStyle = dark;
      g.beginPath(); g.arc(cx, cy - s * 0.35, s * 0.12, 0, Math.PI * 2); g.fill();
    };
    // ogee lattice lines
    g.strokeStyle = lite; g.lineWidth = 7;
    for (let k = -1; k <= 2; k++) {
      g.beginPath();
      for (let y = 0; y <= H; y += 8) {
        const x = k * W / 2 + Math.sin((y / H) * Math.PI * 4) * W * 0.22 + W / 4;
        if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    motif(W / 4, H * 0.28, 110); motif(W * 0.75, H * 0.78, 110);
    motif(W * 0.75 - W, H * 0.78, 110); motif(W / 4 + W, H * 0.28, 110);
    motif(W * 0.75, H * 0.78 - H, 110); motif(W / 4, H * 0.28 + H, 110);
  }, true);
}

// Regency stripes
export function stripeTex(c1 = 0x5a4a3a, c2 = 0x4a3c30) {
  return canvasTex("stripe:" + c1 + c2, 256, 64, (g, W, H) => {
    g.fillStyle = hex(c1); g.fillRect(0, 0, W, H);
    g.fillStyle = hex(c2); g.fillRect(W * 0.5, 0, W * 0.5, H);
    g.fillStyle = shade(c2, 0.7); g.fillRect(W * 0.5, 0, 6, H); g.fillRect(W - 6, 0, 6, H);
  }, true);
}

// Iznik-style tile band: blue and turquoise floral motifs on white, 4 tiles across.
export function iznikTex() {
  return canvasTex("iznik", 512, 128, (g, W, H) => {
    const S = W / 4;
    for (let i = 0; i < 4; i++) {
      const x0 = i * S;
      g.fillStyle = "#d8d4c8"; g.fillRect(x0, 0, S, H);
      g.fillStyle = "#1f3f7a";
      g.beginPath(); g.ellipse(x0 + S / 2, H / 2, S * 0.36, H * 0.36, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#d8d4c8";
      for (let p = 0; p < 6; p++) { const a = (p / 6) * Math.PI * 2; g.beginPath(); g.ellipse(x0 + S / 2 + Math.cos(a) * S * 0.18, H / 2 + Math.sin(a) * H * 0.18, S * 0.08, H * 0.05, a, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = "#2a8a8a"; g.beginPath(); g.arc(x0 + S / 2, H / 2, H * 0.1, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#9a2a22"; for (const [dx, dy] of [[0, 0], [S, 0], [0, H], [S, H]]) { g.beginPath(); g.arc(x0 + dx, dy, H * 0.16, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = "rgba(20,20,30,0.6)"; g.lineWidth = 2; g.strokeRect(x0, 0, S, H);
    }
  }, true);
}

// ---------------------------------------------------------------- rugs
const RUG_PALETTES = {
  persian: { field: "#5a1c16", border: "#1e2234", guard: "#6e5c40", motif: "#8a6e4a", accent: "#2a3a44", dark: "#1a0e0c" },
  tabriz: { field: "#6a2a1e", border: "#5a4a34", guard: "#2a2a34", motif: "#34405a", accent: "#7a5a2a", dark: "#1c1010" },
  blue: { field: "#1e2638", border: "#5a1e18", guard: "#6a5a40", motif: "#7a6a4a", accent: "#5a3226", dark: "#0c0e16" },
  green: { field: "#22322a", border: "#4a1a16", guard: "#5e5236", motif: "#7a6a48", accent: "#5a4228", dark: "#0c140e" },
  kilim: { field: "#5e2418", border: "#4a1c14", guard: "#6a5234", motif: "#2a2a34", accent: "#7a4a24", dark: "#1a0e0a" },
  prayer: { field: "#5e1c18", border: "#2a2030", guard: "#6a5838", motif: "#8a6a44", accent: "#2a4a40", dark: "#1a0e0c" },
};
export function rugTex(kind = "persian", seed = 1) {
  const P = RUG_PALETTES[kind] || RUG_PALETTES.persian;
  return canvasTex("rug2:" + kind + seed, 512, 768, (g, W, H) => {
    const r = rng(seed * 31 + 7);
    g.fillStyle = P.field; g.fillRect(0, 0, W, H);
    if (kind === "kilim") {
      // bands of stepped diamonds, earthy and low in contrast
      const bands = 14;
      for (let b = 0; b < bands; b++) {
        const y0 = (b / bands) * H, bh = H / bands;
        g.fillStyle = b % 2 ? P.field : P.border; g.fillRect(0, y0, W, bh);
        const c = [P.motif, P.accent, P.guard][b % 3];
        for (let x = 0; x < W; x += bh) {
          g.fillStyle = c;
          for (let st = 0; st < 4; st++) { const s2 = (bh / 2 - 6) * (1 - st / 4); g.fillRect(x + bh / 2 - s2, y0 + bh / 2 - (st + 1) * bh / 10, s2 * 2, bh / 5); g.fillRect(x + bh / 2 - s2, y0 + bh / 2 + st * bh / 10, s2 * 2, bh / 5); }
          g.fillStyle = P.dark; g.fillRect(x + bh / 2 - 4, y0 + bh / 2 - 4, 8, 8);
        }
        g.fillStyle = P.guard; g.fillRect(0, y0, W, 3);
      }
      wear(g, W, H, r);
      return;
    }
    const ros = (x, y, s, c, c2) => { g.fillStyle = c; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.42, y + Math.sin(a) * s * 0.42, s * 0.24, s * 0.1, a, 0, Math.PI * 2); g.fill(); } g.fillStyle = c2; g.beginPath(); g.arc(x, y, s * 0.18, 0, Math.PI * 2); g.fill(); };
    const vine = (x0, y0, x1, y1, amp, c) => { g.strokeStyle = c; g.lineWidth = 2.5; g.beginPath(); const n = 40; for (let i = 0; i <= n; i++) { const u = i / n, x = lerp(x0, x1, u), y = lerp(y0, y1, u); const o = Math.sin(u * Math.PI * 12) * amp; if (x0 === x1) { if (i === 0) g.moveTo(x + o, y); else g.lineTo(x + o, y); } else { if (i === 0) g.moveTo(x, y + o); else g.lineTo(x, y + o); } } g.stroke(); };
    // borders: guard / main / guard, all mid tones
    const b1 = 10, b2 = 52, b3 = 9;
    g.fillStyle = P.guard; g.fillRect(0, 0, W, H);
    g.fillStyle = P.border; g.fillRect(b1, b1, W - 2 * b1, H - 2 * b1);
    g.fillStyle = P.guard; g.fillRect(b1 + b2, b1 + b2, W - 2 * (b1 + b2), H - 2 * (b1 + b2));
    const f0 = b1 + b2 + b3;
    g.fillStyle = P.field; g.fillRect(f0, f0, W - 2 * f0, H - 2 * f0);
    const bm = b1 + b2 / 2;
    vine(b1 + 6, bm, W - b1 - 6, bm, 9, P.accent); vine(b1 + 6, H - bm, W - b1 - 6, H - bm, 9, P.accent);
    vine(bm, b1 + 6, bm, H - b1 - 6, 9, P.accent); vine(W - bm, b1 + 6, W - bm, H - b1 - 6, 9, P.accent);
    for (let x = bm; x < W; x += 44) { ros(x, bm, 30, P.motif, P.dark); ros(x, H - bm, 30, P.motif, P.dark); }
    for (let y = bm + 44; y < H - 30; y += 44) { ros(bm, y, 30, P.motif, P.dark); ros(W - bm, y, 30, P.motif, P.dark); }
    for (let i = 0; i < 2; i++) { g.fillStyle = P.dark; for (let x = 0; x < W; x += 6) { g.fillRect(x, b1 - 3 + i * (b2 + 3), 3, 3); g.fillRect(x, H - b1 + i * -(b2 + 3), 3, 3); } }
    // field: dense herati-like repeat (lozenge with four leaves), low contrast against the ground
    g.save(); g.beginPath(); g.rect(f0, f0, W - 2 * f0, H - 2 * f0); g.clip();
    const fieldLite = shadeHex(P.field, 1.3), fieldDark = shadeHex(P.field, 0.62);
    for (let y = f0 + 12; y < H; y += 24) for (let x = f0 + 12 + ((Math.round((y - f0) / 24) % 2) * 12); x < W; x += 24) {
      g.fillStyle = fieldDark; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 5, y); g.lineTo(x, y + 7); g.lineTo(x - 5, y); g.fill();
      g.fillStyle = r() < 0.5 ? P.accent : fieldLite;
      for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.ellipse(x + Math.cos(a) * 8, y + Math.sin(a) * 8, 4.5, 1.8, a, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = P.motif; g.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    // central medallion: a lobed lozenge in the border colour, filled with its own small pattern
    const cx = W / 2, cy = H / 2, mw = W * 0.26, mh = H * 0.22;
    const lozenge = (sx, sy) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; const lob = 1 + 0.08 * Math.sin(a * 8); const x = cx + Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 1.4) * sx * lob, y = cy + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 1.4) * sy * lob; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.closePath(); };
    g.fillStyle = P.border; lozenge(mw, mh); g.fill();
    g.strokeStyle = P.guard; g.lineWidth = 4; lozenge(mw - 6, mh - 6); g.stroke();
    g.save(); lozenge(mw - 10, mh - 10); g.clip();
    for (let y = cy - mh; y < cy + mh; y += 18) for (let x = cx - mw; x < cx + mw; x += 18) { g.fillStyle = r() < 0.5 ? P.accent : shadeHex(P.border, 1.5); g.beginPath(); g.arc(x + (Math.round(y / 18) % 2) * 9, y, 3.5, 0, Math.PI * 2); g.fill(); }
    g.restore();
    g.fillStyle = P.field; lozenge(mw * 0.42, mh * 0.42); g.fill();
    ros(cx, cy, 44, P.motif, P.dark);
    for (const s2 of [-1, 1]) { g.fillStyle = P.border; g.beginPath(); g.moveTo(cx - 16, cy + s2 * mh * 0.95); g.lineTo(cx, cy + s2 * (mh + 34)); g.lineTo(cx + 16, cy + s2 * mh * 0.95); g.fill(); }
    // corner spandrels (quarter medallions)
    for (const [px, py] of [[f0, f0], [W - f0, f0], [f0, H - f0], [W - f0, H - f0]]) {
      g.fillStyle = P.border; g.beginPath(); g.ellipse(px, py, W * 0.18, H * 0.12, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = P.guard; g.lineWidth = 3; g.beginPath(); g.ellipse(px, py, W * 0.18 - 6, H * 0.12 - 6, 0, 0, Math.PI * 2); g.stroke();
      for (let k = 0; k < 10; k++) { g.fillStyle = P.accent; g.beginPath(); g.arc(px + (r() - 0.5) * W * 0.24, py + (r() - 0.5) * H * 0.16, 3, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
    wear(g, W, H, r);
  });
}
// Rows of prayer rugs (saf) for a mosque floor: one rug per tile, niche toward the top; tiles seamlessly.
export function prayerRowsTex() {
  return canvasTex("prayerrows", 256, 384, (g, W, H) => {
    const r = rng(19);
    g.fillStyle = "#4a1612"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#6a2a1e"; g.fillRect(8, 8, W - 16, H - 16);
    g.fillStyle = "#3a1410"; g.fillRect(20, 20, W - 40, H - 40);
    // the niche (mihrab) shape of the prayer rug
    g.fillStyle = "#5c1e16";
    g.beginPath(); g.moveTo(34, H - 34); g.lineTo(34, 130); g.quadraticCurveTo(34, 60, W / 2, 44); g.quadraticCurveTo(W - 34, 60, W - 34, 130); g.lineTo(W - 34, H - 34); g.closePath(); g.fill();
    g.strokeStyle = "#8a6a44"; g.lineWidth = 3; g.stroke();
    for (let y = 150; y < H - 40; y += 20) for (let x = 46; x < W - 40; x += 20) { g.fillStyle = r() < 0.5 ? "#2a3a40" : "#7a5a3a"; g.beginPath(); g.arc(x + (Math.round(y / 20) % 2) * 10, y, 3, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "#7a5a3a"; g.beginPath(); g.arc(W / 2, 90, 10, 0, Math.PI * 2); g.fill();
    for (let x = 0; x < W; x += 6) { g.fillStyle = "#2a0e0a"; g.fillRect(x, 2, 3, 3); g.fillRect(x, H - 5, 3, 3); }
    wear(g, W, H, r);
  }, true);
}
function shadeHex(c, k) { const col = new THREE.Color(c); col.multiplyScalar(k); return "#" + col.getHexString(); }
function wear(g, W, H, r) {
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,240,220"},${0.03 + r() * 0.04})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 2); }
  const gr = g.createRadialGradient(W / 2, H / 2, W * 0.1, W / 2, H / 2, H * 0.7);
  gr.addColorStop(0, "rgba(255,240,220,0.06)"); gr.addColorStop(1, "rgba(0,0,0,0.18)");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------- wall maps (generic staff maps)
// kind: "europe" | "balkans" | "front" | "sea" | "desert" | "generic"; pins: add coloured pins.
export function wallMapTex(kind = "generic", seed = 3) {
  return canvasTex("wmap:" + kind + seed, 1024, 768, (g, W, H) => {
    const r = rng(seed);
    g.fillStyle = "#c4b692"; g.fillRect(0, 0, W, H);
    const land = kind === "sea" ? 0.35 : kind === "desert" ? -0.4 : kind === "front" ? -0.6 : 0.0;
    const img = g.getImageData(0, 0, W, H);
    const d = img.data;
    const ox = seed * 13.7, oy = seed * 7.3;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
      const n = fbm2(x / 260 + ox, y / 260 + oy, 5) + (kind === "europe" ? (x - W * 0.6) / W * 0.4 - (y - H * 0.8) / H * 0.25 : 0) + land * 0.3;
      const sea = n < -0.02;
      const i = (y * W + x) * 4;
      let c;
      if (sea) { const depth = clamp(-n * 4); c = [lerp(150, 120, depth), lerp(158, 136, depth), lerp(146, 134, depth)]; }
      else { const h = clamp(n * 2); c = [lerp(196, 172, h), lerp(182, 154, h), lerp(144, 112, h)]; }
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const j = ((y + dy) * W + x + dx) * 4; d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255; }
    }
    g.putImageData(img, 0, 0);
    // coast outline: trace the zero contour with small marks
    g.fillStyle = "rgba(40,30,20,0.85)";
    for (let y = 2; y < H - 2; y += 2) for (let x = 2; x < W - 2; x += 2) {
      const a = fbm2(x / 260 + ox, y / 260 + oy, 5) + (kind === "europe" ? (x - W * 0.6) / W * 0.4 - (y - H * 0.8) / H * 0.25 : 0) + land * 0.3;
      const b = fbm2((x + 2) / 260 + ox, y / 260 + oy, 5) + (kind === "europe" ? (x + 2 - W * 0.6) / W * 0.4 - (y - H * 0.8) / H * 0.25 : 0) + land * 0.3;
      const c = fbm2(x / 260 + ox, (y + 2) / 260 + oy, 5) + (kind === "europe" ? (x - W * 0.6) / W * 0.4 - (y + 2 - H * 0.8) / H * 0.25 : 0) + land * 0.3;
      if ((a + 0.02) * (b + 0.02) < 0 || (a + 0.02) * (c + 0.02) < 0) g.fillRect(x - 1, y - 1, 3, 3);
    }
    // graticule
    g.strokeStyle = "rgba(60,50,40,0.35)"; g.lineWidth = 1;
    for (let x = 0; x < W; x += W / 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += H / 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // rivers
    g.strokeStyle = "rgba(50,70,90,0.7)"; g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      let x = r() * W, y = r() * H;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 30; s++) { x += (r() - 0.5) * 30 + 6; y += (r() - 0.4) * 22; g.lineTo(x, y); }
      g.stroke();
    }
    // borders
    g.strokeStyle = "rgba(120,30,30,0.6)"; g.lineWidth = 3; g.setLineDash([10, 6, 2, 6]);
    for (let i = 0; i < 4; i++) {
      let x = r() * W, y = 0;
      g.beginPath(); g.moveTo(x, y);
      while (y < H) { x += (r() - 0.5) * 50; y += 20 + r() * 20; g.lineTo(x, y); }
      g.stroke();
    }
    g.setLineDash([]);
    // front line (thick red and blue) for staff maps
    if (kind === "front" || kind === "generic" || kind === "europe") {
      for (const [col, off] of [["#8a1a14", 0], ["#1c2a5a", 14]]) {
        g.strokeStyle = col; g.lineWidth = 5;
        g.beginPath();
        let x = W * 0.35 + off, y = 10;
        g.moveTo(x, y);
        const rr = rng(seed + 5);
        while (y < H - 10) { x += (rr() - 0.5) * 40; y += 18; g.lineTo(x, y); }
        g.stroke();
      }
    }
    // towns
    g.font = "italic 18px 'IM Fell English', Georgia, serif"; g.fillStyle = "#2a2018";
    // town names from one theatre only (a staff map covers one front)
    const THEATRE = {
      west: ["Verdun", "Reims", "Arras", "Ypres", "Lille", "Metz", "Nancy", "Amiens", "Soissons", "Laon", "Péronne", "Bapaume", "Albert", "Cambrai", "St-Quentin", "Noyon"],
      east: ["Warschau", "Lodz", "Lublin", "Brest", "Wilna", "Grodno", "Kowno", "Lemberg", "Przemyśl", "Tarnów", "Krakau", "Pinsk", "Riga", "Dünaburg"],
      balkan: ["Belgrad", "Niš", "Sofia", "Skopje", "Monastir", "Salonika", "Kragujevac", "Valjevo", "Šabac", "Ohrid", "Durazzo", "Scutari"],
      ottoman: ["Erzurum", "Kars", "Sarıkamış", "Van", "Bitlis", "Erzincan", "Trabzon", "Muş", "Ardahan", "Batum", "Tiflis", "Hasankale"],
      south: ["Gaza", "Beersheba", "Jerusalem", "Jaffa", "El Arish", "Suez", "Ismailia", "Kantara", "Amman", "Maan", "Aqaba", "Nablus"],
      iraq: ["Bagdad", "Kut", "Basra", "Kurna", "Amara", "Ctesiphon", "Nasiriye", "Samarra", "Tikrit", "Mosul", "Hilla", "Kerbela"],
    };
    const names = THEATRE[kind] || THEATRE.west;
    for (let i = 0; i < 14; i++) {
      const x = 40 + r() * (W - 140), y = 40 + r() * (H - 80);
      g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
      g.fillText(names[Math.floor(r() * names.length)], x + 8, y + 5);
    }
    // coloured pins with little flags
    for (let i = 0; i < 26; i++) {
      const x = W * 0.25 + r() * W * 0.3, y = 30 + r() * (H - 60);
      g.fillStyle = r() < 0.5 ? "#9a1a14" : "#1c2a6a";
      g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(x + 2, y + 2, 6, 6);
    }
    // cartouche and neat line
    g.strokeStyle = "#2a2018"; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20);
    g.lineWidth = 2; g.strokeRect(22, 22, W - 44, H - 44);
    g.fillStyle = "#e0d6b6"; g.fillRect(W - 330, H - 120, 290, 82); g.strokeRect(W - 330, H - 120, 290, 82);
    g.fillStyle = "#2a2018"; g.font = "600 26px 'IM Fell English', Georgia, serif"; g.textAlign = "center";
    // a plain cartouche: no language-specific title, so the map suits any army's headquarters
    if (kind === "sea") g.fillText("CHART", W - 185, H - 84);
    else { g.fillRect(W - 290, H - 92, 210, 3); g.fillRect(W - 250, H - 84, 130, 2); }
    g.font = "italic 16px 'IM Fell English', Georgia, serif"; g.fillText("1 : 200 000", W - 185, H - 58);
    // age
    for (let i = 0; i < 20; i++) { const x = r() * W, y = r() * H, rad = 30 + r() * 120; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, "rgba(110,80,40,0.12)"); gr.addColorStop(1, "rgba(110,80,40,0)"); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    // folds
    g.strokeStyle = "rgba(60,40,20,0.25)"; g.lineWidth = 2;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo((i * W) / 4, 0); g.lineTo((i * W) / 4, H); g.stroke(); }
    g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  });
}

// ---------------------------------------------------------------- window views
// A painted view behind a window: sky and a silhouetted skyline. view: "city" | "river" | "harbour" |
// "trees" | "mountains" | "courtyard" | "snow" | "desert" | "sea" | "siding" | "forest" | "sky".
// Returns a texture meant for an unlit (glow) plane; time: "day" | "dusk" | "night" | "dawn".
export function viewTex(view = "city", time = "day", seed = 1, weather = "") {
  return canvasTex("view:" + view + time + seed + weather, 1024, 512, (g, W, H) => {
    const r = rng(seed * 7 + 3);
    const night = time === "night", dusk = time === "dusk" || time === "dawn";
    const overcast = weather === "overcast" || weather === "rain" || weather === "fog" || weather === "snow";
    // sky
    const sky = g.createLinearGradient(0, 0, 0, H);
    if (night) { sky.addColorStop(0, "#060a14"); sky.addColorStop(0.7, "#16223a"); sky.addColorStop(1, "#22304a"); }
    else if (dusk) { sky.addColorStop(0, "#2a3048"); sky.addColorStop(0.6, "#a0786a"); sky.addColorStop(1, "#e0a070"); }
    else if (overcast) { sky.addColorStop(0, "#a8acb0"); sky.addColorStop(1, "#d8d8d4"); }
    else { sky.addColorStop(0, "#b8c8dc"); sky.addColorStop(0.7, "#f0ece0"); sky.addColorStop(1, "#fff6e0"); }
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (night) for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(220,230,255,${0.2 + r() * 0.5})`; g.fillRect(r() * W, r() * H * 0.5, 1.5, 1.5); }
    if (night && view !== "courtyard") { g.fillStyle = "rgba(220,230,255,0.9)"; g.beginPath(); g.arc(W * 0.78, H * 0.18, 14, 0, Math.PI * 2); g.fill(); }
    // clouds
    for (let i = 0; i < 18; i++) {
      const x = r() * W, y = r() * H * 0.45, w = 80 + r() * 200;
      g.fillStyle = night ? "rgba(40,50,70,0.35)" : dusk ? "rgba(120,80,80,0.25)" : "rgba(255,255,255,0.35)";
      g.beginPath(); g.ellipse(x, y, w, 10 + r() * 16, 0, 0, Math.PI * 2); g.fill();
    }
    const sil = night ? "#05070c" : dusk ? "#2a2028" : overcast ? "#6a6c70" : "#9a9a98";
    const sil2 = night ? "#0a0e18" : dusk ? "#4a3a40" : overcast ? "#8a8c8e" : "#b8b6b0";
    const litWin = (x, y, w, h) => { if (night && r() < 0.35) { g.fillStyle = r() < 0.7 ? "#ffb35a" : "#ffd89a"; g.fillRect(x, y, w, h); } };
    const horizon = H * (view === "mountains" ? 0.62 : view === "sea" || view === "harbour" || view === "desert" ? 0.66 : 0.6);
    // distant hills
    if (view !== "courtyard") {
      g.fillStyle = sil2;
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) g.lineTo(x, horizon - (view === "mountains" ? 160 : 40) * (0.5 + 0.5 * fbm2(x / 180 + seed, 0.3, 3)) - (view === "mountains" ? 60 : 0));
      g.lineTo(W, H); g.fill();
    }
    const skyline = (base, hmin, hmax, domes) => {
      let x = 0;
      while (x < W) {
        const bw = 40 + r() * 90, bh = hmin + r() * (hmax - hmin);
        g.fillStyle = sil;
        g.fillRect(x, base - bh, bw + 1, H);
        // roof and chimneys
        if (r() < 0.5) { g.beginPath(); g.moveTo(x, base - bh); g.lineTo(x + bw / 2, base - bh - 18 - r() * 16); g.lineTo(x + bw, base - bh); g.fill(); }
        if (r() < 0.6) g.fillRect(x + r() * bw, base - bh - 14, 6, 14);
        for (let wy = base - bh + 12; wy < base - 8; wy += 18) for (let wx = x + 6; wx < x + bw - 8; wx += 14) litWin(wx, wy, 6, 9);
        if (domes && r() < 0.18) {
          const dx = x + bw / 2, dr = 16 + r() * 22;
          g.beginPath(); g.arc(dx, base - bh, dr, Math.PI, 0); g.fill();
          g.fillRect(dx - 2, base - bh - dr - 16, 4, 16);
          if (domes === "minaret") { const mx = x + bw + 6; g.fillRect(mx, base - bh - 90, 7, 90); g.beginPath(); g.moveTo(mx - 2, base - bh - 90); g.lineTo(mx + 3.5, base - bh - 118); g.lineTo(mx + 9, base - bh - 90); g.fill(); g.fillRect(mx - 3, base - bh - 60, 13, 4); }
        }
        x += bw + (r() < 0.2 ? 20 : 0);
      }
    };
    if (view === "city" || view === "river" || view === "harbour") {
      skyline(horizon + 10, 20, 70, "domes");
      if (view !== "city") {
        // water with reflections
        const wy = horizon + 30;
        const wg = g.createLinearGradient(0, wy, 0, H);
        wg.addColorStop(0, night ? "#0c1424" : dusk ? "#6a5058" : "#a8aeb0"); wg.addColorStop(1, night ? "#04060c" : dusk ? "#2a2028" : "#6a7274");
        g.fillStyle = wg; g.fillRect(0, wy, W, H - wy);
        for (let i = 0; i < 60; i++) { g.fillStyle = night ? `rgba(255,180,90,${r() * 0.5})` : `rgba(255,255,255,${r() * 0.3})`; g.fillRect(r() * W, wy + r() * (H - wy), 10 + r() * 30, 1.5); }
        if (view === "harbour") for (let i = 0; i < 4; i++) {
          const x = r() * W, y = wy + 10 + r() * 30, L = 120 + r() * 160;
          g.fillStyle = sil; g.fillRect(x, y - 10, L, 12); g.fillRect(x + L * 0.3, y - 30, L * 0.3, 20);
          g.fillRect(x + L * 0.45, y - 55, 8, 26); g.fillRect(x + L * 0.6, y - 50, 8, 22);
          g.fillRect(x + L * 0.2, y - 70, 2, 60); g.fillRect(x + L * 0.8, y - 65, 2, 55);
        }
      } else {
        skyline(H, 60, 160, "domes");
      }
    } else if (view === "minarets") {
      skyline(horizon + 20, 20, 60, "minaret");
      skyline(H, 40, 120, "minaret");
    } else if (view === "trees" || view === "forest" || view === "siding" || view === "snow") {
      const snow = view === "snow" || view === "siding";
      for (let layer = 0; layer < 2; layer++) {
        for (let x = -20; x < W + 20; x += 18 + r() * 26) {
          const base = H - layer * 40 + (layer ? -60 : 0), th = 140 + r() * 200 - layer * 60;
          g.fillStyle = layer ? sil2 : sil;
          if (view === "forest" || snow) { g.beginPath(); g.moveTo(x, base - th); g.lineTo(x + 26 + r() * 10, base); g.lineTo(x - 26 - r() * 10, base); g.fill(); }
          else { g.beginPath(); g.ellipse(x, base - th * 0.6, 30 + r() * 30, th * 0.5, 0, 0, Math.PI * 2); g.fill(); g.fillRect(x - 3, base - th * 0.3, 6, th * 0.3); }
        }
      }
      if (snow) { g.fillStyle = night ? "#2a3448" : "#e8ecf0"; g.fillRect(0, H * 0.86, W, H); }
      if (view === "siding") { g.fillStyle = sil; g.fillRect(0, H * 0.83, W, 6); g.fillRect(0, H * 0.9, W, 5); for (let x = 0; x < W; x += 180) { g.fillRect(x, H * 0.55, 8, H * 0.3); g.fillRect(x - 20, H * 0.57, 48, 4); } }
    } else if (view === "mountains") {
      g.fillStyle = sil;
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) g.lineTo(x, horizon + 40 - 120 * (0.5 + 0.5 * fbm2(x / 120 + seed * 3, 1.7, 4)));
      g.lineTo(W, H); g.fill();
      for (let x = 0; x < W; x += 14 + r() * 12) { g.beginPath(); g.moveTo(x, H - 60 - r() * 60); g.lineTo(x + 12, H); g.lineTo(x - 12, H); g.fill(); }
    } else if (view === "courtyard") {
      // the facade across a courtyard: rows of windows
      g.fillStyle = night ? "#0c0e14" : dusk ? "#5a4a48" : overcast ? "#8a8680" : "#b0a898";
      g.fillRect(0, H * 0.12, W, H);
      for (let y = H * 0.18; y < H; y += 110) for (let x = 30; x < W; x += 120) {
        g.fillStyle = night ? "#06080c" : "#3a3a3c"; g.fillRect(x, y, 46, 76);
        litWin(x, y, 46, 76);
        g.fillStyle = night ? "#181a20" : "#d8d0c0"; g.fillRect(x - 6, y - 10, 58, 8);
      }
    } else if (view === "sea" || view === "desert") {
      g.fillStyle = view === "sea" ? (night ? "#0a1220" : dusk ? "#5a4a52" : "#8a969c") : (night ? "#141418" : "#d8c49a");
      g.fillRect(0, horizon, W, H);
      if (view === "sea") for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(255,255,255,${r() * (night ? 0.15 : 0.25)})`; g.fillRect(r() * W, horizon + r() * (H - horizon), 20 + r() * 40, 1.5); }
    }
    // weather veils
    if (weather === "rain" || weather === "fog") { g.fillStyle = night ? "rgba(30,40,60,0.35)" : "rgba(200,204,206,0.45)"; g.fillRect(0, 0, W, H); }
    if (weather === "rain") { g.strokeStyle = night ? "rgba(140,160,190,0.25)" : "rgba(90,100,110,0.25)"; g.lineWidth = 1; for (let i = 0; i < 400; i++) { const x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y + 22); g.stroke(); } }
  });
}

// ---------------------------------------------------------------- ceilings, mirrors, calligraphy
// Baroque painted ceiling panel (Hall of Mirrors): dark oils with pale cloud and figure masses.
export function paintedCeilingTex(seed = 2) {
  return canvasTex("pceil" + seed, 512, 256, (g, W, H) => {
    const r = rng(seed);
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#5a4a36"); bg.addColorStop(0.5, "#8a7654"); bg.addColorStop(1, "#4a3a2a");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      const x = r() * W, y = r() * H, rad = 20 + r() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() < 0.5 ? "220,200,160" : r() < 0.5 ? "60,40,30" : "120,60,40";
      gr.addColorStop(0, `rgba(${c},0.55)`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // figures: dark limbs and drapery swirls
    g.strokeStyle = "rgba(40,24,16,0.6)"; g.lineWidth = 5;
    for (let i = 0; i < 12; i++) { const x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 80, x + (r() - 0.5) * 120, y + (r() - 0.5) * 60); g.stroke(); }
  });
}

// Reflection seen in the Hall of Mirrors: the arcade of bright arched windows opposite.
export function mirrorArcadeTex(time = "day") {
  return canvasTex("mirarc" + time, 256, 512, (g, W, H) => {
    const night = time === "night";
    g.fillStyle = night ? "#0a0c12" : "#3a3630"; g.fillRect(0, 0, W, H);
    // a reflected window: arched and bright, with glazing bars
    const x0 = W * 0.18, x1 = W * 0.82, y0 = H * 0.2, y1 = H * 0.95, rr = (x1 - x0) / 2;
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, night ? "#1a2238" : "#e8e4d8"); gr.addColorStop(1, night ? "#0c1220" : "#b8b0a0");
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0, y0 + rr); g.arc(W / 2, y0 + rr, rr, Math.PI, 0); g.lineTo(x1, y1); g.fill();
    g.strokeStyle = night ? "#05060a" : "#4a4238"; g.lineWidth = 4;
    for (let x = x0; x <= x1; x += (x1 - x0) / 3) { g.beginPath(); g.moveTo(x, y0 + rr * 0.3); g.lineTo(x, y1); g.stroke(); }
    for (let y = y0 + rr; y <= y1; y += (y1 - y0 - rr) / 5) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
    // mirror panes: the lead grid of the mirror itself, and silvering blotches
    g.strokeStyle = "rgba(10,8,6,0.7)"; g.lineWidth = 3;
    for (let x = 0; x <= W; x += W / 3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += H / 7) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const r = rng(4);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(20,16,10,${r() * 0.25})`; g.beginPath(); g.arc(r() * W, r() * H, 4 + r() * 20, 0, Math.PI * 2); g.fill(); }
  });
}

// Ottoman calligraphy roundel (levha): gold strokes on green with a gilt ring.
export function calligraphyTex(seed = 1, bg = "#1e3a2a") {
  return canvasTex("callig" + seed + bg, 512, 512, (g, W, H) => {
    const r = rng(seed * 11);
    g.fillStyle = "#b8923a"; g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(W / 2, H / 2, W * 0.44, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#d8b458"; g.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      g.lineWidth = 6 + r() * 12;
      const x = W * (0.25 + r() * 0.5), y = H * (0.3 + r() * 0.4);
      g.beginPath(); g.moveTo(x, y);
      g.bezierCurveTo(x + (r() - 0.5) * 200, y - 80 - r() * 60, x + (r() - 0.5) * 200, y + 60, x + (r() - 0.5) * 160, y + (r() - 0.5) * 80);
      g.stroke();
    }
    g.lineWidth = 10;
    for (let i = 0; i < 4; i++) { const x = W * (0.3 + i * 0.13); g.beginPath(); g.moveTo(x, H * 0.28); g.lineTo(x + 6, H * 0.62); g.stroke(); }
    g.fillStyle = "#d8b458"; for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(W * (0.25 + r() * 0.5), H * (0.3 + r() * 0.45), 5, 0, Math.PI * 2); g.fill(); }
  });
}

// Blackboard with chalk writing
export function blackboardTex(text = "") {
  return canvasTex("bb:" + text, 1024, 512, (g, W, H) => {
    g.fillStyle = "#1c2220"; g.fillRect(0, 0, W, H);
    const r = rng(5);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(200,200,190,${r() * 0.06})`; g.fillRect(r() * W, r() * H, 60 + r() * 200, 20 + r() * 40); }
    g.fillStyle = "rgba(220,220,210,0.8)"; g.font = "italic 44px 'IM Fell English', Georgia, serif";
    const lines = (text || "Conseil de guerre\n4e Division").split("\n");
    lines.forEach((l, i) => g.fillText(l, 60, 110 + i * 70));
  });
}

// Oil portrait of a sitter. kind: "civil" | "uniform" | "sultan" | "cleric" | "lady"
export function portraitTex(seed = 1, kind = "civil") {
  return canvasTex("portrait2:" + kind + seed, 256, 340, (c, W, H) => {
    const r = rng(seed);
    const bg = c.createRadialGradient(W * 0.5, H * 0.35, 10, W * 0.5, H * 0.45, H * 0.8);
    bg.addColorStop(0, ["#4a3a26", "#3a3a2a", "#4a2a22"][seed % 3]); bg.addColorStop(1, "#100c08");
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    // body
    const coat = kind === "uniform" ? ["#2a3040", "#3a3a30", "#1a1a20", "#4a4a44"][seed % 4] : kind === "cleric" ? "#d8d4c8" : "#141210";
    c.fillStyle = coat; c.beginPath(); c.ellipse(W * 0.5, H * 0.98, W * 0.44, H * 0.4, 0, 0, Math.PI * 2); c.fill();
    if (kind === "uniform") {
      c.fillStyle = "#b8923a";
      c.fillRect(W * 0.12, H * 0.66, W * 0.18, 8); c.fillRect(W * 0.7, H * 0.66, W * 0.18, 8);
      c.strokeStyle = "#8a1a18"; c.lineWidth = 10; c.beginPath(); c.moveTo(W * 0.3, H * 0.68); c.lineTo(W * 0.66, H); c.stroke();
      for (let i = 0; i < 4; i++) { c.fillStyle = ["#d8c070", "#e8e4d8", "#b03020"][i % 3]; c.beginPath(); c.arc(W * (0.36 + i * 0.05), H * 0.8, 5, 0, Math.PI * 2); c.fill(); }
    } else if (kind !== "cleric") {
      c.fillStyle = "#d8d0c0"; c.beginPath(); c.moveTo(W * 0.44, H * 0.62); c.lineTo(W * 0.5, H * 0.8); c.lineTo(W * 0.56, H * 0.62); c.fill();
    }
    // head
    const face = c.createRadialGradient(W * 0.46, H * 0.36, 4, W * 0.5, H * 0.4, W * 0.2);
    face.addColorStop(0, "#9a7656"); face.addColorStop(1, "#2a1e14");
    c.fillStyle = face; c.beginPath(); c.ellipse(W * 0.5, H * 0.42, W * 0.13, H * 0.13, 0, 0, Math.PI * 2); c.fill();
    // hair / hat / beard
    c.fillStyle = "#1a1410";
    if (kind === "sultan") { c.fillStyle = "#7a1a16"; c.fillRect(W * 0.39, H * 0.24, W * 0.22, H * 0.1); }
    else if (kind === "cleric") { c.fillStyle = "#e0dcd0"; c.beginPath(); c.arc(W * 0.5, H * 0.31, W * 0.07, Math.PI, 0); c.fill(); }
    else if (kind === "lady") { c.beginPath(); c.ellipse(W * 0.5, H * 0.34, W * 0.18, H * 0.1, 0, 0, Math.PI * 2); c.fill(); }
    else { c.beginPath(); c.ellipse(W * 0.5, H * 0.32, W * 0.13, H * 0.05, 0, Math.PI, 0); c.fill(); }
    const beard = seed % 4;
    c.fillStyle = seed % 5 === 0 ? "#c8c4b8" : "#2a2018";
    if (kind !== "lady") {
      if (beard === 0) { c.beginPath(); c.ellipse(W * 0.5, H * 0.52, W * 0.1, H * 0.07, 0, 0, Math.PI); c.fill(); }
      else if (beard === 1) { c.fillRect(W * 0.42, H * 0.46, W * 0.16, 5); c.fillRect(W * 0.36, H * 0.42, W * 0.06, 16); c.fillRect(W * 0.58, H * 0.42, W * 0.06, 16); }
      else if (beard === 2) { c.beginPath(); c.moveTo(W * 0.41, H * 0.47); c.quadraticCurveTo(W * 0.35, H * 0.44, W * 0.33, H * 0.4); c.lineTo(W * 0.42, H * 0.46); c.moveTo(W * 0.59, H * 0.47); c.quadraticCurveTo(W * 0.65, H * 0.44, W * 0.67, H * 0.4); c.lineTo(W * 0.58, H * 0.46); c.fill(); }
    }
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() < 0.5 ? "20,14,8" : "90,70,40"},${0.05 + r() * 0.05})`; c.fillRect(r() * W, r() * H, 2 + r() * 6, 1 + r() * 3); }
    const v = c.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.7);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.45)");
    c.fillStyle = v; c.fillRect(0, 0, W, H);
  });
}

// Landscape / genre painting for frames
export function paintingTex(seed = 1) {
  return canvasTex("painting:" + seed, 384, 256, (c, W, H) => {
    const r = rng(seed * 5 + 1);
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#5a5a4a"); sky.addColorStop(0.55, "#a08a60"); sky.addColorStop(1, "#2a2418");
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.fillStyle = "#2a2a1c";
    c.beginPath(); c.moveTo(0, H * 0.6);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, H * 0.6 - 30 * (0.5 + 0.5 * Math.sin(x / 40 + seed)) * r());
    c.lineTo(W, H); c.lineTo(0, H); c.fill();
    for (let i = 0; i < 6; i++) { c.fillStyle = "#1a1a10"; c.beginPath(); c.ellipse(r() * W, H * (0.45 + r() * 0.2), 14 + r() * 20, 30 + r() * 30, 0, 0, Math.PI * 2); c.fill(); }
    for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${r() < 0.5 ? "20,14,8" : "140,120,80"},${0.05 + r() * 0.05})`; c.fillRect(r() * W, r() * H, 2 + r() * 6, 1 + r() * 3); }
  });
}

// Russian icon: gold ground, dark figure, halo
export function iconTex(seed = 1) {
  return canvasTex("icon:" + seed, 192, 256, (c, W, H) => {
    c.fillStyle = "#6a4a1a"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#b8903a"; c.fillRect(12, 12, W - 24, H - 24);
    c.fillStyle = "#d8b458"; c.beginPath(); c.arc(W / 2, H * 0.32, W * 0.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#6a3a22"; c.beginPath(); c.ellipse(W / 2, H * 0.33, W * 0.1, H * 0.08, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#3a1a14"; c.beginPath(); c.moveTo(W * 0.2, H * 0.9); c.quadraticCurveTo(W / 2, H * 0.3, W * 0.8, H * 0.9); c.fill();
    c.fillStyle = "#1a2a4a"; c.beginPath(); c.moveTo(W * 0.35, H * 0.9); c.quadraticCurveTo(W / 2, H * 0.5, W * 0.65, H * 0.9); c.fill();
  });
}

// Stencilled crate / trunk labels
export function stencilTex(text = "K.u.K. GESANDTSCHAFT", color = "#1a1612", bg = null) {
  return canvasTex("stencil:" + text + color + bg, 512, 256, (g, W, H) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } else g.clearRect(0, 0, W, H);
    g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "700 46px 'Special Elite', 'Courier New', monospace";
    const lines = text.split("\n");
    lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * 56));
  });
}

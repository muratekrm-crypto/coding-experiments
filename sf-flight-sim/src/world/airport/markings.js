// FAA-style pavement markings — Agent F. Everything is exact vector geometry (no canvas, no
// tiling/moiré risk) except the two/three-character runway designator, which uses a small
// canvas glyph atlas (7 unique block glyphs: 0 1 2 8 9 L R). Markings are interrupted wherever
// they would fall inside another runway's rectangle ("clean intersections").

import * as THREE from 'three';
import { FT } from '../../core/geo.js';
import { pointInPolygon } from '../../core/world.js';
import { Mesh2, addRect, addGlyphQuad, leftOf } from './util.js';

const WHITE = [0.80, 0.80, 0.78];
const YELLOW = [0.80, 0.62, 0.06];

function blocked(x, z, allPolys, skipPoly) {
  for (const poly of allPolys) { if (poly === skipPoly) continue; if (pointInPolygon(x, z, poly)) return true; }
  return false;
}

// ---------------------------------------------------------------- glyph atlas (runway numbers)
const GLYPHS = ['0', '1', '2', '8', '9', 'L', 'R'];
function buildGlyphAtlas() {
  const cell = 128, cols = 4, rows = 2;
  const cnv = document.createElement('canvas'); cnv.width = cell * cols; cnv.height = cell * rows;
  const ctx = cnv.getContext('2d');
  // Leave the canvas fully transparent (alpha 0) — only the glyph strokes get painted (alpha 1,
  // white). A previous version filled the background opaque black, which alphaTest can't cut
  // (alpha was 1 everywhere), so every designator showed as a solid black tile over the asphalt.
  ctx.clearRect(0, 0, cnv.width, cnv.height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const uv = {};
  GLYPHS.forEach((ch, i) => {
    const cx = (i % cols) * cell, cy = Math.floor(i / cols) * cell;
    ctx.font = `900 ${Math.round(cell * 1.06)}px Arial Black, Arial, sans-serif`;
    ctx.save();
    ctx.translate(cx + cell / 2, cy + cell / 2 + cell * 0.02);
    ctx.scale(0.66, 1.0); // FAA numerals are narrower than tall (~3:5)
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    uv[ch] = { u0: cx / cnv.width, v0: cy / cnv.height, u1: (cx + cell) / cnv.width, v1: (cy + cell) / cnv.height };
  });
  const tex = new THREE.CanvasTexture(cnv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return { texture: tex, uv };
}

// ---------------------------------------------------------------------- runway end markings
// FAA AC 150/5340-1: threshold bars 150 ft x 5.75 ft, 5.75 ft gaps, 8 per side of a wider
// center gap (16 total for a 200 ft wide runway); designator 60 x ~20 ft, 20 ft beyond the
// threshold bars; aiming point 150 x 30 ft at 1000 ft; centerline 120 ft stripe / 80 ft gap.
const THRESH_PER_SIDE = 8, THRESH_W = 5.75 * FT, THRESH_GAP = 5.75 * FT, THRESH_LEN = 150 * FT;
const THRESH_CENTER_GAP = THRESH_GAP * 3;
const CHAR_W = 20 * FT, CHAR_H = 60 * FT, CHAR_GAP = 1.8, CHAR_BEYOND = 20 * FT;
const TDZ_STATIONS_FT = [500, 1500, 2000, 2500];
const TDZ_BARS = [3, 2, 2, 1];
const TDZ_BAR_W = 5.75 * FT, TDZ_BAR_LEN = 75 * FT, TDZ_BAR_GAP = 1.5, TDZ_INNER = 9.0;
const AIM_FT = 1000, AIM_LEN = 150 * FT, AIM_W = 30 * FT, AIM_OFFSET = 9.0;

function paintThresholdAndDesignator(paint, glyph, atlas, rw, end, allPolys) {
  const { x: fx, z: fz } = end.dir;
  const base = end.thresholdPos;
  const l0 = leftOf(fx, fz);
  for (const side of [-1, 1]) {
    for (let i = 0; i < THRESH_PER_SIDE; i++) {
      const off = side * (THRESH_CENTER_GAP / 2 + i * (THRESH_W + THRESH_GAP) + THRESH_W / 2);
      const cx = base.x + l0.x * off, cz = base.z + l0.z * off;
      if (blocked(cx + fx * (THRESH_LEN / 2), cz + fz * (THRESH_LEN / 2), allPolys, rw.poly2D)) continue;
      addRect(paint, cx + fx * (THRESH_LEN / 2), cz + fz * (THRESH_LEN / 2), fx, fz, THRESH_LEN, THRESH_W, base.y, WHITE);
    }
  }
  // designator: 2 digits + side letter, centered on the runway centerline
  const digits = end.ident.replace(/[A-Z]/g, '').split('');
  const letter = end.ident.replace(/[0-9]/g, '');
  const chars = letter ? [...digits, letter] : digits;
  const rowLen = chars.length * CHAR_W + (chars.length - 1) * CHAR_GAP;
  const rowStart = -(rowLen / 2) + CHAR_W / 2;
  const rowAlong = THRESH_LEN + CHAR_BEYOND + CHAR_H / 2;
  const rowCx = base.x + fx * rowAlong, rowCz = base.z + fz * rowAlong;
  if (!blocked(rowCx, rowCz, allPolys, rw.poly2D)) {
    chars.forEach((ch, i) => {
      const off = rowStart + i * (CHAR_W + CHAR_GAP);
      const r = { x: -fz, z: fx };
      const cx = rowCx + r.x * off, cz = rowCz + r.z * off;
      const uvr = atlas.uv[ch];
      if (uvr) addGlyphQuad(glyph, cx, cz, fx, fz, CHAR_H, CHAR_W, base.y, uvr);
    });
  }
  // touchdown zone bar groups + aiming point
  const halfLen = rw.length / 2 - 70;
  for (let s = 0; s < TDZ_STATIONS_FT.length; s++) {
    const distM = TDZ_STATIONS_FT[s] * FT;
    if (distM > halfLen) break;
    const nBars = TDZ_BARS[s];
    const groupCx = base.x + fx * distM, groupCz = base.z + fz * distM;
    if (blocked(groupCx, groupCz, allPolys, rw.poly2D)) continue;
    for (let side = -1; side <= 1; side += 2) {
      for (let b = 0; b < nBars; b++) {
        const off = side * (TDZ_INNER + b * (TDZ_BAR_W + TDZ_BAR_GAP) + TDZ_BAR_W / 2);
        const l = leftOf(fx, fz);
        addRect(paint, groupCx + l.x * off, groupCz + l.z * off, fx, fz, TDZ_BAR_LEN, TDZ_BAR_W, base.y, WHITE);
      }
    }
  }
  const aimM = AIM_FT * FT;
  if (aimM < halfLen) {
    const cx = base.x + fx * aimM, cz = base.z + fz * aimM;
    if (!blocked(cx, cz, allPolys, rw.poly2D)) {
      const l = leftOf(fx, fz);
      for (const side of [-1, 1]) addRect(paint, cx + l.x * (side * AIM_OFFSET), cz + l.z * (side * AIM_OFFSET), fx, fz, AIM_LEN, AIM_W, base.y, WHITE);
    }
  }
}

function paintCenterline(paint, rw, allPolys) {
  const { x: fx, z: fz } = rw.dir;
  const stripe = 36.6, gap = 24.4, pitch = stripe + gap, w = 0.9;
  const margin = 58;
  const start = margin, end = rw.length - margin;
  for (let s = start; s < end; s += pitch) {
    const cLen = Math.min(stripe, end - s);
    if (cLen < 4) break;
    const mid = s + cLen / 2;
    const cx = rw.A.x + fx * mid, cz = rw.A.z + fz * mid;
    if (blocked(cx, cz, allPolys, rw.poly2D)) continue;
    addRect(paint, cx, cz, fx, fz, cLen, w, rw.elev, WHITE);
  }
}

function paintSideStripes(paint, rw, allPolys) {
  const { x: fx, z: fz } = rw.dir;
  const w = 0.9, inset = 3.0, chunk = 24;
  const offset = rw.width / 2 - inset - w / 2;
  const l = leftOf(fx, fz);
  for (const side of [-1, 1]) {
    for (let s = 0; s < rw.length; s += chunk) {
      const cLen = Math.min(chunk, rw.length - s);
      const mid = s + cLen / 2;
      const cx = rw.A.x + fx * mid + l.x * side * offset, cz = rw.A.z + fz * mid + l.z * side * offset;
      if (blocked(cx, cz, allPolys, rw.poly2D)) continue;
      addRect(paint, cx, cz, fx, fz, cLen, w, rw.elev, WHITE);
    }
  }
}

function paintDisplacedArrows(paint, rw, end, allPolys) {
  const dist = end.displaced || 0;
  if (dist < 20) return;
  const { x: fx, z: fz } = end.dir;
  const spacing = 30, shaft = 5.5, head = 3.2, headW = 3.4;
  for (let s = 12; s < dist - 8; s += spacing) {
    const cx = end.pos.x + fx * s, cz = end.pos.z + fz * s;
    if (blocked(cx, cz, allPolys, rw.poly2D)) continue;
    addRect(paint, cx - fx * (head / 2), cz - fz * (head / 2), fx, fz, shaft, 0.9, end.pos.y, YELLOW);
    const tipC = { x: cx + fx * (shaft / 2), z: cz + fz * (shaft / 2) };
    const l = leftOf(fx, fz);
    const tip = [tipC.x + fx * head, end.pos.y, tipC.z + fz * head];
    const l0 = [tipC.x + l.x * headW / 2, end.pos.y, tipC.z + l.z * headW / 2];
    const l1 = [tipC.x - l.x * headW / 2, end.pos.y, tipC.z - l.z * headW / 2];
    const a = paint.vert(tip[0], tip[1], tip[2], 0, 1, 0, 0, 0, ...YELLOW);
    const b = paint.vert(l0[0], l0[1], l0[2], 0, 1, 0, 0, 0, ...YELLOW);
    const c = paint.vert(l1[0], l1[1], l1[2], 0, 1, 0, 0, 0, ...YELLOW);
    paint.tri(a, b, c);
  }
}

// -------------------------------------------------------------------------- taxiway markings
function paintTaxiwaySeg(paint, s, allPolys) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz);
  if (L < 0.3) return;
  const fx = dx / L, fz = dz / L;
  const chunk = 9, n = Math.max(1, Math.round(L / chunk));
  const step = L / n;
  const centerW = 0.25, edgeW = 0.15, edgeGap = 0.35;
  const edgeOff = s.width / 2 - 0.35;
  const l = leftOf(fx, fz);
  for (let i = 0; i < n; i++) {
    const mid = (i + 0.5) * step;
    const cx = s.ax + fx * mid, cz = s.az + fz * mid;
    if (blocked(cx, cz, allPolys, null)) continue;
    addRect(paint, cx, cz, fx, fz, step, centerW, s.y, YELLOW);
    for (const side of [-1, 1]) {
      const ox = l.x * side * edgeOff, oz = l.z * side * edgeOff;
      addRect(paint, cx + ox + l.x * side * edgeGap, cz + oz + l.z * side * edgeGap, fx, fz, step, edgeW, s.y, YELLOW);
      addRect(paint, cx + ox, cz + oz, fx, fz, step, edgeW, s.y, YELLOW);
    }
  }
}

function paintHoldShort(paint, twSegs, runways) {
  const step = 2.0;
  for (const s of twSegs) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz);
    if (L < step) continue;
    const fx = dx / L, fz = dz / L;
    for (const rw of runways) {
      let wasIn = pointInPolygon(s.ax, s.az, rw.poly2D);
      for (let d = step; d <= L; d += step) {
        const x = s.ax + fx * d, z = s.az + fz * d;
        const isIn = pointInPolygon(x, z, rw.poly2D);
        if (isIn && !wasIn) {
          const hx = x - fx * step, hz = z - fz * step; // last point outside the runway polygon
          drawHoldShort(paint, hx - fx * 1.0, hz - fz * 1.0, fx, fz, s.width, s.y);
        }
        wasIn = isIn;
      }
    }
  }
}

function drawHoldShort(paint, cx, cz, fx, fz, width, y) {
  const w = width + 3, rowGap = 0.9, barT = 0.15;
  const l = leftOf(fx, fz);
  // rows ordered nearest-runway (dashed) to farthest (solid); "cx,cz" sits just outside the runway
  for (let r = 0; r < 4; r++) {
    const along = -(r * rowGap);
    const rcx = cx + fx * along, rcz = cz + fz * along;
    if (r < 2) { // dashed (near the runway)
      const dashes = 5;
      for (let i = 0; i < dashes; i++) {
        const off = (i - (dashes - 1) / 2) * (w / dashes);
        addRect(paint, rcx + l.x * off, rcz + l.z * off, fx, fz, barT, (w / dashes) * 0.6, y, YELLOW);
      }
    } else {
      addRect(paint, rcx, rcz, fx, fz, barT, w, y, YELLOW);
    }
  }
}

/**
 * runways: prepared runway records (see index.js), each with A,B,dir,width,length,elev,poly2D,ends[].
 * twSegs:  flattened taxiway segments [{ax,az,bx,bz,y,width}].
 */
export function buildMarkings(engine, runways, twSegs) {
  const paint = new Mesh2();
  const glyph = new Mesh2();
  const atlas = buildGlyphAtlas();
  const allPolys = runways.map((r) => r.poly2D);

  for (const rw of runways) {
    for (const end of rw.ends) paintThresholdAndDesignator(paint, glyph, atlas, rw, end, allPolys);
    paintCenterline(paint, rw, allPolys);
    paintSideStripes(paint, rw, allPolys);
    for (const end of rw.ends) paintDisplacedArrows(paint, rw, end, allPolys);
  }
  for (const s of twSegs) paintTaxiwaySeg(paint, s, allPolys);
  paintHoldShort(paint, twSegs, runways);

  const OFFSET = 0.10;
  for (let i = 1; i < paint.pos.length; i += 3) paint.pos[i] += OFFSET;
  for (let i = 1; i < glyph.pos.length; i += 3) glyph.pos[i] += OFFSET + 0.005;

  const paintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const paintMesh = new THREE.Mesh(paint.build(), paintMat);
  paintMesh.name = 'airport-paint'; paintMesh.receiveShadow = true;

  let glyphMesh = null;
  if (!glyph.isEmpty()) {
    const glyphMat = new THREE.MeshStandardMaterial({ map: atlas.texture, color: 0xffffff, roughness: 0.75, transparent: true, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    glyphMesh = new THREE.Mesh(glyph.build(), glyphMat);
    glyphMesh.name = 'airport-designators'; glyphMesh.receiveShadow = true;
  }
  return { paintMesh, glyphMesh, atlas };
}

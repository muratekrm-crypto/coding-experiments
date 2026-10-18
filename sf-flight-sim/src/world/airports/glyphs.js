// Canvas-generated texture atlases: runway designator glyphs (painted by the pavement shader) and
// taxiway sign faces. Built once at init (a few ms); mipmapped + anisotropic so the numerals stay
// crisp at the grazing angles of an approach.
import * as THREE from 'three';

/** Glyph order in the designator atlas: 0-9, L, R, C. */
export const GLYPHS = '0123456789LRC';
const GW = 128;
const GH = 384;

function canvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const FONT = '"DIN Condensed","Arial Narrow","Roboto Condensed","Helvetica Neue",Arial,"DejaVu Sans",sans-serif';

/**
 * Runway numerals/letters, white on black, one 1:3 cell per glyph (FAA numerals: 60 ft × 20 ft).
 * Canvas row 0 = glyph top; with flipY the shader samples v = 0 at the glyph's foot.
 */
export function createDesignatorAtlas(renderer) {
  const c = canvas(GW * GLYPHS.length, GH);
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = `bold 200px ${FONT}`;
  for (let i = 0; i < GLYPHS.length; i++) {
    const ch = GLYPHS[i];
    const m = g.measureText(ch);
    const asc = m.actualBoundingBoxAscent || 145;
    const desc = m.actualBoundingBoxDescent || 0;
    const w = (m.actualBoundingBoxRight ?? m.width / 2) + (m.actualBoundingBoxLeft ?? m.width / 2) || m.width;
    const targetH = GH * 0.92;
    const targetW = GW * (ch === '1' ? 0.42 : 0.86);
    const sy = targetH / (asc + desc);
    const sx = Math.min(targetW / w, sy * 0.9);
    g.save();
    g.translate(GW * (i + 0.5), GH * 0.96);
    g.scale(sx, sy);
    g.fillText(ch, 0, -desc);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

/** Designator → shader code: number * 4 + letter (0 none, 1 L, 2 R, 3 C). '01R' → 1*4+2. */
export function designatorCode(id) {
  const m = /^(\d{1,2})([LRC]?)$/.exec(id);
  if (!m) return 0;
  return Number(m[1]) * 4 + ({ '': 0, L: 1, R: 2, C: 3 })[m[2]];
}

/**
 * Taxiway sign panel atlas. Each entry { loc: 'B', text: '28R-10L' } contributes a location panel
 * (black, yellow inscription + border; key `loc:B`) and a mandatory runway-holding panel (red, white
 * inscription; key `man:28R-10L`). Panels are separate cells so the sign builder can put the
 * location panel OUTBOARD on either side of the taxiway (FAA AC 150/5340-18) without doubling the atlas.
 * Returns { texture, cells: Map(key -> {u0, v0, u1, v1, aspect}) } (aspect = width / height).
 */
export function createSignAtlas(renderer, entries) {
  const W = 2048;
  const CH = 80;
  const PAD = 4;
  const panels = [];
  const seen = new Set();
  const measure = canvas(8, 8).getContext('2d');
  measure.font = `bold 54px ${FONT}`;
  for (const e of entries) {
    if (e.loc && !seen.has(`loc:${e.loc}`)) {
      seen.add(`loc:${e.loc}`);
      panels.push({ key: `loc:${e.loc}`, kind: 'loc', text: e.loc, w: Math.ceil(Math.max(70, measure.measureText(e.loc).width + 34)) });
    }
    if (!seen.has(`man:${e.text}`)) {
      seen.add(`man:${e.text}`);
      panels.push({ key: `man:${e.text}`, kind: 'man', text: e.text, w: Math.ceil(Math.min(W - 2 * PAD, Math.max(150, measure.measureText(e.text).width + 40))) });
    }
  }
  // shelf packing
  let x = 0;
  let row = 0;
  for (const p of panels) {
    if (x + p.w + 2 * PAD > W) {
      x = 0;
      row++;
    }
    p.x = x + PAD;
    p.y = row * CH + PAD;
    x += p.w + 2 * PAD;
  }
  let H = 64;
  while (H < (row + 1) * CH + 8) H *= 2; // keep a dark strip at the bottom (housing texels at v ≈ 0)
  const c = canvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#111';
  g.fillRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const cells = new Map();
  const h = CH - 2 * PAD;
  for (const p of panels) {
    const fit = Math.min(1, (p.w - 24) / Math.max(measure.measureText(p.text).width, 1));
    g.font = `bold ${Math.round(54 * fit)}px ${FONT}`;
    if (p.kind === 'loc') {
      g.fillStyle = '#0b0b0b';
      g.fillRect(p.x, p.y, p.w, h);
      g.strokeStyle = '#f2c21b';
      g.lineWidth = 5;
      g.strokeRect(p.x + 6, p.y + 6, p.w - 12, h - 12);
      g.fillStyle = '#f2c21b';
      g.fillText(p.text, p.x + p.w / 2, p.y + h / 2 + 2);
    } else {
      g.fillStyle = '#c4161c';
      g.fillRect(p.x, p.y, p.w, h);
      g.lineWidth = 6;
      g.strokeStyle = '#000';
      g.strokeText(p.text, p.x + p.w / 2, p.y + h / 2 + 2);
      g.fillStyle = '#fff';
      g.fillText(p.text, p.x + p.w / 2, p.y + h / 2 + 2);
    }
    // half-texel inset so mip filtering never bleeds the neighbour in; flipY: v = 1 - y / H
    cells.set(p.key, {
      u0: (p.x + 0.5) / W,
      u1: (p.x + p.w - 0.5) / W,
      v0: 1 - (p.y + h - 0.5) / H,
      v1: 1 - (p.y + 0.5) / H,
      aspect: p.w / h,
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return { texture: tex, cells };
}

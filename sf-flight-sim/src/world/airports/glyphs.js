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
 * Taxiway sign atlas. Each entry: { loc: 'B', text: '28R-10L' } → one cell with a black/yellow
 * location panel and a red/white mandatory panel. Returns { texture, cells: Map(key -> {u0,v0,u1,v1, aspect}) }.
 */
export function createSignAtlas(renderer, entries) {
  const CW = 512;
  const CH = 80;
  const cols = 4;
  const keys = [...new Set(entries.map((e) => `${e.loc}|${e.text}`))];
  const rows = Math.max(1, Math.ceil(keys.length / cols));
  let H = 64;
  while (H < rows * CH) H *= 2;
  const c = canvas(CW * cols, H);
  const g = c.getContext('2d');
  g.fillStyle = '#111';
  g.fillRect(0, 0, c.width, c.height);
  const cells = new Map();
  keys.forEach((key, i) => {
    const [loc, text] = key.split('|');
    const x0 = (i % cols) * CW;
    const y0 = Math.floor(i / cols) * CH;
    g.font = `bold 54px ${FONT}`;
    const locW = loc ? Math.max(70, g.measureText(loc).width + 34) : 0;
    const manW = Math.max(150, g.measureText(text).width + 40);
    const total = locW + manW;
    const scale = Math.min(1, (CW - 8) / total);
    const lw = locW * scale;
    const mw = manW * scale;
    // location: black panel, yellow inscription + yellow border
    if (loc) {
      g.fillStyle = '#0b0b0b';
      g.fillRect(x0 + 4, y0 + 4, lw, CH - 8);
      g.strokeStyle = '#f2c21b';
      g.lineWidth = 5;
      g.strokeRect(x0 + 10, y0 + 10, lw - 12, CH - 20);
      g.fillStyle = '#f2c21b';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold ${Math.round(54 * scale)}px ${FONT}`;
      g.fillText(loc, x0 + 4 + lw / 2, y0 + CH / 2 + 2);
    }
    // mandatory: red panel, white inscription with a black outline
    g.fillStyle = '#c4161c';
    g.fillRect(x0 + 4 + lw, y0 + 4, mw, CH - 8);
    g.font = `bold ${Math.round(54 * scale)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 6;
    g.strokeStyle = '#000';
    g.strokeText(text, x0 + 4 + lw + mw / 2, y0 + CH / 2 + 2);
    g.fillStyle = '#fff';
    g.fillText(text, x0 + 4 + lw + mw / 2, y0 + CH / 2 + 2);
    const w = lw + mw;
    cells.set(key, {
      u0: (x0 + 4) / c.width,
      u1: (x0 + 4 + w) / c.width,
      // flipY: canvas row y maps to v = 1 - y / H
      v0: 1 - (y0 + CH - 4) / H,
      v1: 1 - (y0 + 4) / H,
      aspect: w / (CH - 8),
    });
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return { texture: tex, cells };
}

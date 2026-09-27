// Canvas-generated textures for the airport (no image assets). Built once at init.
import * as THREE from 'three';

/** Deterministic PRNG (mulberry32). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finish(tex, renderer, { srgb = true, repeat = true } = {}) {
  tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Tileable multi-octave value noise into a Float32Array (size × size, 0..1). */
function tileNoise(size, seed, octaves = 5, base = 4) {
  const out = new Float32Array(size * size);
  const r = rng(seed);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const n = base << o;
    const lat = new Float32Array(n * n);
    for (let i = 0; i < lat.length; i++) lat[i] = r();
    const s = size / n;
    for (let y = 0; y < size; y++) {
      const gy = y / s;
      const y0 = Math.floor(gy) % n;
      const y1 = (y0 + 1) % n;
      let fy = gy - Math.floor(gy);
      fy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < size; x++) {
        const gx = x / s;
        const x0 = Math.floor(gx) % n;
        const x1 = (x0 + 1) % n;
        let fx = gx - Math.floor(gx);
        fx = fx * fx * (3 - 2 * fx);
        const a = lat[y0 * n + x0] + (lat[y0 * n + x1] - lat[y0 * n + x0]) * fx;
        const b = lat[y1 * n + x0] + (lat[y1 * n + x1] - lat[y1 * n + x0]) * fx;
        out[y * size + x] += (a + (b - a) * fy) * amp;
      }
    }
    total += amp;
    amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/**
 * Data noise texture: R = smooth fbm, G = second fbm (other seed), B = fine grain, A = 1.
 * Linear (non-sRGB); sampled by the runway shader for rubber streaks and wear.
 */
export function makeNoiseTexture(renderer, size = 256) {
  const a = tileNoise(size, 11, 5, 4);
  const b = tileNoise(size, 23, 4, 8);
  const r = rng(5);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = Math.round(a[i] * 255);
    data[i * 4 + 1] = Math.round(b[i] * 255);
    data[i * 4 + 2] = Math.round(r() * 255);
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  return finish(tex, renderer, { srgb: false });
}

/** Asphalt albedo tile (neutral ~0.5 grey, multiplied by the material colour). Tile ≈ 16 m. */
export function makeAsphaltTexture(renderer, { size = 512, seed = 3, cracks = 10, patches = 3 } = {}) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const n = tileNoise(size, seed, 6, 4);
  const img = g.createImageData(size, size);
  const r = rng(seed * 7 + 1);
  for (let i = 0; i < size * size; i++) {
    // aggregate grain + mottling
    const grain = (r() - 0.5) * 0.22 + (r() < 0.04 ? 0.18 : 0) - (r() < 0.03 ? 0.15 : 0);
    const v = 0.78 + (n[i] - 0.5) * 0.35 + grain;
    const k = Math.max(0, Math.min(255, v * 200));
    img.data[i * 4] = k;
    img.data[i * 4 + 1] = k;
    img.data[i * 4 + 2] = k * 1.02;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // sealed repair patches (slightly darker rectangles)
  for (let p = 0; p < patches; p++) {
    const w = 30 + r() * 90;
    const h = 20 + r() * 60;
    const x = r() * size;
    const y = r() * size;
    g.fillStyle = `rgba(20,20,22,${0.04 + r() * 0.06})`;
    for (const [ox, oy] of [[0, 0], [-size, 0], [0, -size], [-size, -size]]) g.fillRect(x + ox, y + oy, w, h);
  }
  // crack sealant lines (dark, wiggly, wrap-around)
  g.lineCap = 'round';
  for (let k = 0; k < cracks; k++) {
    let x = r() * size;
    let y = r() * size;
    let ang = r() * Math.PI * 2;
    const len = 40 + r() * 160;
    g.strokeStyle = `rgba(8,8,10,${0.12 + r() * 0.18})`;
    g.lineWidth = 0.6 + r() * 1.0;
    for (const [ox, oy] of [[0, 0], [-size, 0], [0, -size], [-size, -size], [size, 0], [0, size]]) {
      let px = x + ox;
      let py = y + oy;
      let a = ang;
      const rr = rng(k * 131 + seed);
      g.beginPath();
      g.moveTo(px, py);
      for (let s = 0; s < len; s += 6) {
        a += (rr() - 0.5) * 0.7;
        px += Math.cos(a) * 6;
        py += Math.sin(a) * 6;
        g.lineTo(px, py);
      }
      g.stroke();
    }
    x += 1;
    y += 1;
    ang += 1;
  }
  return finish(new THREE.CanvasTexture(c), renderer);
}

/**
 * Concrete apron tile: 2 × 2 slabs with dark expansion joints, per-slab tone, oil stains.
 * One tile = 2 slabs; the material maps it to 15 m (7.5 m slabs).
 */
export function makeConcreteTexture(renderer, { size = 512, seed = 9 } = {}) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const n = tileNoise(size, seed, 6, 4);
  const img = g.createImageData(size, size);
  const r = rng(seed);
  const half = size / 2;
  const slabTone = [0.97 + r() * 0.06, 0.94 + r() * 0.06, 0.96 + r() * 0.06, 0.93 + r() * 0.06];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const slab = (y < half ? 0 : 2) + (x < half ? 0 : 1);
      const v = (0.8 + (n[i] - 0.5) * 0.18 + (r() - 0.5) * 0.08) * slabTone[slab];
      const k = Math.max(0, Math.min(255, v * 235));
      img.data[i * 4] = k;
      img.data[i * 4 + 1] = k * 0.99;
      img.data[i * 4 + 2] = k * 0.96;
      img.data[i * 4 + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // stains
  for (let s = 0; s < 4; s++) {
    const x = r() * size;
    const y = r() * size;
    const rad = 10 + r() * 45;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, `rgba(30,28,25,${0.04 + r() * 0.07})`);
    grd.addColorStop(1, 'rgba(30,28,25,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y, rad, rad * (0.5 + r() * 0.5), r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // joints (on the tile border and the middle → every slab)
  g.fillStyle = 'rgba(40,40,40,0.75)';
  const jw = Math.max(1.5, size / 300);
  for (const p of [0, half]) {
    g.fillRect(p - jw / 2, 0, jw, size);
    g.fillRect(0, p - jw / 2, size, jw);
  }
  g.fillRect(size - jw / 2, 0, jw, size);
  g.fillRect(0, size - jw / 2, size, jw);
  return finish(new THREE.CanvasTexture(c), renderer);
}

/**
 * Runway designator glyph atlas: 16 cells in a row (0-9, L, R, C). White on transparent (alpha),
 * block numerals ~1:3 like FAA runway numbers. Cell index: '0'..'9' → 0..9, L=10, R=11, C=12.
 */
export function makeGlyphAtlas(renderer) {
  const cw = 64;
  const ch = 192;
  const c = canvas(cw * 16, ch);
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  const glyphs = '0123456789LRC';
  // Stroke font on a 3 × 9 grid (units), stroke = 1 unit, drawn as rectangles/arcs → crisp FAA-like shapes.
  const u = cw / 4.2; // unit in px (glyph is 3 units wide, ~9 tall)
  const top = (ch - 9 * u) / 2;
  const left = (cw - 3 * u) / 2;
  const R = (x, y, w, h) => g.fillRect(left + x * u, top + y * u, w * u, h * u);
  const shapes = {
    0: () => { R(0, 0, 3, 1); R(0, 8, 3, 1); R(0, 0, 1, 9); R(2, 0, 1, 9); },
    1: () => { R(1, 0, 1, 9); R(0.3, 0.6, 1, 1.2); R(0, 8, 3, 1); },
    2: () => { R(0, 0, 3, 1); R(2, 0, 1, 4.5); R(0, 4, 3, 1); R(0, 4, 1, 5); R(0, 8, 3, 1); },
    3: () => { R(0, 0, 3, 1); R(2, 0, 1, 9); R(0.6, 4, 2.4, 1); R(0, 8, 3, 1); },
    4: () => { R(0, 0, 1, 5); R(0, 4, 3, 1); R(2, 0, 1, 9); },
    5: () => { R(0, 0, 3, 1); R(0, 0, 1, 4.5); R(0, 4, 3, 1); R(2, 4, 1, 5); R(0, 8, 3, 1); },
    6: () => { R(0, 0, 3, 1); R(0, 0, 1, 9); R(0, 4, 3, 1); R(2, 4, 1, 5); R(0, 8, 3, 1); },
    7: () => { R(0, 0, 3, 1); R(2, 0, 1, 9); },
    8: () => { R(0, 0, 3, 1); R(0, 4, 3, 1); R(0, 8, 3, 1); R(0, 0, 1, 9); R(2, 0, 1, 9); },
    9: () => { R(0, 0, 3, 1); R(0, 0, 1, 4.5); R(0, 4, 3, 1); R(2, 0, 1, 9); R(0, 8, 3, 1); },
    L: () => { R(0, 0, 1, 9); R(0, 8, 3, 1); },
    R: () => {
      R(0, 0, 1, 9); R(0, 0, 3, 1); R(2, 0, 1, 4.5); R(0, 4, 3, 1);
      // diagonal leg
      g.save();
      g.beginPath();
      g.moveTo(left + 1 * u, top + 5 * u);
      g.lineTo(left + 2.1 * u, top + 5 * u);
      g.lineTo(left + 3 * u, top + 9 * u);
      g.lineTo(left + 1.9 * u, top + 9 * u);
      g.closePath();
      g.fill();
      g.restore();
    },
    C: () => { R(0, 0, 3, 1); R(0, 0, 1, 9); R(0, 8, 3, 1); },
  };
  for (let i = 0; i < glyphs.length; i++) {
    g.save();
    g.translate(i * cw, 0);
    shapes[glyphs[i]]();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  finish(tex, renderer, { srgb: false, repeat: false });
  return tex;
}

export const GLYPH_INDEX = { L: 10, R: 11, C: 12, ' ': 15 };
for (let i = 0; i < 10; i++) GLYPH_INDEX[String(i)] = i;

/**
 * Pack a runway designator ('28R', '1L', '30') into a float for the shader:
 * number digits d0,d1 (15 = none) and letter (15 = none): d0 + 16*d1 + 256*letter.
 */
export function packDesignator(id) {
  const m = /^(\d{1,2})([LRC]?)$/.exec(String(id).replace(/^0+(?=\d)/, ''));
  if (!m) return 15 + 16 * 15 + 256 * 15;
  const num = m[1];
  const d0 = num.length === 2 ? GLYPH_INDEX[num[0]] : GLYPH_INDEX[num[0]];
  const d1 = num.length === 2 ? GLYPH_INDEX[num[1]] : 15;
  const letter = m[2] ? GLYPH_INDEX[m[2]] : 15;
  return d0 + 16 * d1 + 256 * letter;
}

/** Soft round sprite for light points (alpha = intensity). */
export function makeGlowTexture(renderer, size = 64) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.15, 'rgba(255,255,255,0.85)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.25)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return finish(new THREE.CanvasTexture(c), renderer, { srgb: false, repeat: false });
}

/**
 * Runway holding-position marking (4 yellow lines: 2 solid on the taxiway side, 2 dashed on the
 * runway side) with black outline. u = across the taxiway (repeats for dashes), v = 0 (taxiway
 * side) → 1 (runway side). Quad depth ≈ 3 m.
 */
export function makeHoldShortTexture(renderer) {
  // 4 lines of 12 in with 12 in gaps (= 16 px each) + 8 px black outline top/bottom → 128 px ≈ 2.4 m.
  const w = 64;
  const h = 128;
  const c = canvas(w, h);
  const g = c.getContext('2d');
  g.fillStyle = 'rgb(20,20,20)';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#f0b400';
  // measured from the taxiway side (canvas bottom, v = 0)
  const band = (y0, y1, dashed) => g.fillRect(0, h - y1, dashed ? w / 2 : w, y1 - y0);
  band(8, 24, false);
  band(40, 56, false);
  band(72, 88, true);
  band(104, 120, true);
  return finish(new THREE.CanvasTexture(c), renderer, { repeat: true });
}

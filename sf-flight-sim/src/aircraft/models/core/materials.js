// Materials + procedural texture utilities shared by all aircraft.
// Livery painting uses an Atlas: named panels mapping physical coordinates (meters) to canvas
// pixels, so the SAME layout drives the geometry UVs and the 2D painting code.

import * as THREE from 'three';

export const FONT = '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", "DejaVu Sans", sans-serif';

export function makeCanvas(w, h) {
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return new OffscreenCanvas(w, h);
}

export function maxAniso(engine) {
  try { return Math.min(16, engine?.renderer?.capabilities?.getMaxAnisotropy?.() || 8); } catch { return 8; }
}

/** CanvasTexture configured for the atlas convention (flipY=false: v=0 is the canvas top). */
export function canvasTex(canvas, { srgb = true, aniso = 8, mips = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

/** Height canvas (R channel, 128 = neutral) -> tangent-space normal map DataTexture. */
export function heightToNormal(canvas, strength = 2, aniso = 8) {
  const w = canvas.width, h = canvas.height;
  const src = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  const H = (x, y) => src[((y < 0 ? 0 : y >= h ? h - 1 : y) * w + (x < 0 ? 0 : x >= w ? w - 1 : x)) * 4];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * (strength / 255);
      const dy = (H(x, y + 1) - H(x, y - 1)) * (strength / 255);
      const il = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const o = (y * w + x) * 4;
      out[o] = (-dx * il * 0.5 + 0.5) * 255;
      out[o + 1] = (-dy * il * 0.5 + 0.5) * 255;
      out[o + 2] = (il * 0.5 + 0.5) * 255;
      out[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/**
 * Atlas of named panels. panel(name, [x,y,w,h] px, a0, a1, b0, b1, flipA)
 * maps a (horizontal, flipped if flipA) and b (vertical, b1 at the panel top) to pixels.
 */
export class Atlas {
  constructor(W, H) { this.W = W; this.H = H; this.p = {}; this._sw = null; }
  panel(name, rect, a0, a1, b0, b1, flip = false) { this.p[name] = { rect, a0, a1, b0, b1, flip }; return this; }
  px(name, a, b) {
    const P = this.p[name], [x, y, w, h] = P.rect;
    const fa = (a - P.a0) / (P.a1 - P.a0), fb = (P.b1 - b) / (P.b1 - P.b0);
    return [x + (P.flip ? 1 - fa : fa) * w, y + fb * h];
  }
  uv(name, a, b) { const q = this.px(name, a, b); return [q[0] / this.W, q[1] / this.H]; }
  /** loft() uv spec from two side panels (left must be non-flipped, right flipped). */
  loftUV(left, right) {
    const L = this.p[left], R = this.p[right];
    const n = (r) => [r[0] / this.W, r[1] / this.H, r[2] / this.W, r[3] / this.H];
    return { z0: L.a0, z1: L.a1, y0: L.b0, y1: L.b1, left: n(L.rect), right: n(R.rect) };
  }
  /** Set ctx transform so drawing uses physical (a, b) coordinates of panel `name` (scale = canvas/atlas). */
  begin(ctx, name, scale = 1) {
    const P = this.p[name], [x, y, w, h] = P.rect;
    const sa = (w / (P.a1 - P.a0)) * (P.flip ? -1 : 1), sb = -h / (P.b1 - P.b0);
    const ta = P.flip ? x + w + P.a0 * w / (P.a1 - P.a0) : x - P.a0 * w / (P.a1 - P.a0);
    const tb = y + P.b1 * h / (P.b1 - P.b0);
    ctx.setTransform(sa * scale, 0, 0, sb * scale, ta * scale, tb * scale);
    return P;
  }
  /** Clip to the panel rectangle (call after begin, inside save/restore). */
  clip(ctx, name) {
    const P = this.p[name];
    ctx.beginPath(); ctx.rect(Math.min(P.a0, P.a1), Math.min(P.b0, P.b1), Math.abs(P.a1 - P.a0), Math.abs(P.b1 - P.b0)); ctx.clip();
  }
  /** Reserve swatch cells in a region [x,y,w,h] (cell size px); swatch(name) -> uv center. */
  swatchRegion(rect, cell = 16) { this._sw = { rect, cell, n: 0, map: {} }; }
  swatch(name, color, ctxs) {
    const S = this._sw;
    if (S.map[name]) return S.map[name].uv;
    const cols = Math.floor(S.rect[2] / S.cell);
    const i = S.n++;
    const x = S.rect[0] + (i % cols) * S.cell, y = S.rect[1] + Math.floor(i / cols) * S.cell;
    const uv = [(x + S.cell / 2) / this.W, (y + S.cell / 2) / this.H];
    S.map[name] = { x, y, color, uv };
    return uv;
  }
  paintSwatches(ctx, scale = 1, colorOf = (s) => s.color) {
    if (!this._sw) return;
    for (const k in this._sw.map) {
      const s = this._sw.map[k];
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = colorOf(s);
      ctx.fillRect(s.x * scale, s.y * scale, this._sw.cell * scale, this._sw.cell * scale);
    }
  }
}

/** Draw text in physical coordinates of a (possibly flipped) panel without mirroring it. */
export function physText(ctx, atlas, panel, text, a, b, height, o = {}) {
  const P = atlas.p[panel];
  ctx.save();
  ctx.translate(a, b);
  const sx = P.flip ? -1 : 1;
  ctx.scale(sx * height / 100, -height / 100);  // font drawn at 100px nominal, y up -> flip
  ctx.font = `${o.weight || 'bold'} ${o.italic ? 'italic ' : ''}100px ${o.font || FONT}`;
  ctx.textAlign = o.align || 'center';
  ctx.textBaseline = o.baseline || 'middle';
  if (o.stretch) ctx.scale(o.stretch, 1);
  if (o.stroke) { ctx.lineWidth = o.strokeWidth || 8; ctx.strokeStyle = o.stroke; ctx.strokeText(text, 0, 0); }
  ctx.fillStyle = o.color || '#000';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** Polygon path helper (points [[a,b],...]) with optional corner radius. */
export function polyPath(ctx, pts, r = 0) {
  ctx.beginPath();
  const n = pts.length;
  if (!r) { pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); return; }
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const d1 = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]), d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const rr = Math.min(r, d1 / 2, d2 / 2);
    const a = [p1[0] + (p0[0] - p1[0]) * rr / d1, p1[1] + (p0[1] - p1[1]) * rr / d1];
    const b = [p1[0] + (p2[0] - p1[0]) * rr / d2, p1[1] + (p2[1] - p1[1]) * rr / d2];
    if (i === 0) ctx.moveTo(a[0], a[1]); else ctx.lineTo(a[0], a[1]);
    ctx.quadraticCurveTo(p1[0], p1[1], b[0], b[1]);
  }
  ctx.closePath();
}

/** Deterministic PRNG. */
export function rng(seed = 1) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ------------------------------------------------------------------------------------ materials
/** Reflective transparent glass: diffuse scaled by alpha, specular/reflections kept at full strength. */
export function glassMaterial(o = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: o.color ?? 0x0c1418, metalness: 0, roughness: o.roughness ?? 0.03, opacity: o.opacity ?? 0.22,
    transparent: true, depthWrite: false, side: o.side ?? THREE.DoubleSide, envMapIntensity: o.env ?? 1.4,
    specularIntensity: 1, ior: 1.5,
  });
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation;
  m.premultipliedAlpha = false;
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      'gl_FragColor = vec4( totalDiffuse * diffuseColor.a + totalSpecular + totalEmissiveRadiance, diffuseColor.a );');
  };
  m.customProgramCacheKey = () => 'g2-glass';
  return m;
}

export function paintMaterial(o) {
  const m = new THREE.MeshPhysicalMaterial({
    map: o.map, normalMap: o.normalMap || null, roughnessMap: o.orm || null, metalnessMap: o.orm || null,
    roughness: o.orm ? 1 : (o.roughness ?? 0.4), metalness: o.orm ? 1 : 0,
    clearcoat: o.clearcoat ?? 0.8, clearcoatRoughness: o.clearcoatRoughness ?? 0.12,
    alphaTest: o.alphaTest ?? 0, side: THREE.FrontSide, envMapIntensity: o.env ?? 1,
    emissiveMap: o.emissiveMap || null, emissive: o.emissiveMap ? 0xffffff : 0x000000, emissiveIntensity: 0,
  });
  if (o.normalMap) m.normalScale.set(o.normalScale ?? 1, o.normalScale ?? 1);
  return m;
}

export function stdMaterial(color, roughness = 0.5, metalness = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

/** Common set of utility materials (per aircraft instance cache). */
export function commonMaterials(o = {}) {
  return {
    metal: stdMaterial(o.metal ?? 0xa9adb3, 0.34, 1.0),
    chrome: stdMaterial(0xe8ecf0, 0.07, 1.0),
    rubber: stdMaterial(0x121212, 0.86, 0, { envMapIntensity: 0.5 }),
    gear: new THREE.MeshPhysicalMaterial({ color: o.gear ?? 0xd9dcdf, roughness: 0.42, metalness: 0.05, clearcoat: 0.4, clearcoatRoughness: 0.25 }),
    dark: stdMaterial(o.dark ?? 0x1b1d20, 0.55, 0.2),
    black: stdMaterial(0x060708, 0.7, 0.0),
    hub: stdMaterial(o.hub ?? 0xbfc3c8, 0.32, 0.85),
    lens: glassMaterial({ color: 0xffffff, opacity: 0.12, env: 1.0, side: THREE.FrontSide }),
  };
}

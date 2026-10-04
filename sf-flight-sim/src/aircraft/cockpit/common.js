// Shared cockpit-interior building blocks.
//
// An interior is: ONE merged mesh (shell + structure, one small canvas atlas: the inward-facing
// cabin shell has its windows cut out with alpha so the outside world shows through), ONE display
// mesh (instrument faces on a canvas texture refreshed ~12×/s while the cockpit is shown) and a few
// small moving parts (yokes / stick / levers). Everything is in the model's DESIGN frame and is
// added to model.group, visible only in the cockpit view.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Atlas, makeCanvas } from '../atlas.js';
import { loftGeometry, cleanAttrs, swatchUV } from '../geom.js';

export class CockpitBuilder {
  /** @param {{size?:number}} o atlas size (px) */
  constructor({ size = 1024, regionTop = size / 2 } = {}) {
    this.atlas = new Atlas(size, size, { ormScale: 0.0625 });
    this._shelf = { x: 0, y: regionTop, h: 0 };
    this.px = size / 1024; // stroke widths are authored for a 1024 atlas
    this.atlas.swatchArea(0, size - 256, size, 256, 16);
    this.geoms = [];
    this.moving = [];
  }

  swatch(name, color) {
    return this.atlas.swatch(name, color, 0.8, 0);
  }

  /**
   * Allocates a free atlas region (shelf packing below the shell area, above the swatches) for a
   * painted detail panel. Returns an atlas Rect (UV + pixel coordinates).
   */
  region(pw, ph) {
    const a = this.atlas;
    const k = this.px;
    pw = Math.round(pw * k);
    ph = Math.round(ph * k);
    const sh = this._shelf;
    if (sh.x + pw > a.W) {
      sh.x = 0;
      sh.y += sh.h + 2;
      sh.h = 0;
    }
    if (sh.y + ph > a.H - 256) throw new Error('CockpitBuilder.region: atlas full'); // swatches below
    const r = a.rect(sh.x, sh.y, pw, ph);
    sh.x += pw + 2;
    sh.h = Math.max(sh.h, ph);
    return r;
  }

  /** A painted panel: allocates a region, paints it with painter(g, rect) and returns the rect. */
  paintRegion(pw, ph, painter) {
    const r = this.region(pw, ph);
    if (this.atlas.enabled) {
      const g = this.atlas.c;
      g.save();
      g.beginPath();
      g.rect(r.px, r.py, r.pw, r.ph);
      g.clip();
      painter(g, r);
      g.restore();
    }
    return r;
  }

  /** Adds a flat quad mapped onto an atlas rect (see facePlane for the placement options). */
  face(c, w, h, rect, opts) {
    return this.add(facePlane(c, w, h, rect, opts));
  }

  add(g, sw) {
    if (!g) return g;
    if (sw) swatchUV(g, sw);
    this.geoms.push(cleanAttrs(g));
    return g;
  }

  /**
   * Inward-facing shell of the fuselage between z0..z1, inset from the skin. Returns
   * { rect, map(z, theta) -> [a, b] } so windows can be cut out of its texture with cutWindow().
   */
  shell({ zs, section, inset = 0.04, rect, radial = 56, theta }) {
    const sec = (z, o) => {
      section(z, o);
      o.hTop -= inset;
      o.hBot -= inset;
      o.w -= inset;
      return o;
    };
    const g = loftGeometry({ zs, section: sec, radial, uv: rect, flip: true, theta });
    this.geoms.push(cleanAttrs(g));
    const z0 = zs[0];
    const z1 = zs[zs.length - 1];
    const th = theta ?? [0, Math.PI * 2];
    return { rect, map: (z, t) => [(z - z0) / (z1 - z0), (t - th[0]) / (th[1] - th[0])] };
  }

  /** Cuts a window (alpha 0) in the shell texture with a dark frame around it. pts: [z, theta]. */
  cutWindow(shell, pts, frame = 7, frameColor = '#1a1c1f') {
    const a = this.atlas;
    a.poly(shell.rect, pts, ([z, t]) => shell.map(z, t), { color: frameColor, stroke: frame * this.px }, 3);
    a.poly(shell.rect, pts, ([z, t]) => shell.map(z, t), { color: '#000', colorOp: 'destination-out' }, 3);
  }

  /** Builds { mesh, material, texture }. */
  build(renderer, name = 'cockpit') {
    const geometry = mergeGeometries(this.geoms);
    for (const g of this.geoms) g.dispose();
    this.geoms = [];
    const tex = this.atlas.textures(renderer);
    tex.orm?.dispose();
    const material = new THREE.MeshStandardMaterial({
      map: tex.map,
      roughness: 0.82,
      metalness: 0.05,
      alphaTest: 0.5,
      alphaToCoverage: true, // MSAA-smoothed window cut-out edges
      envMapIntensity: 0.45,
      side: THREE.FrontSide,
    });
    if (!tex.map) material.color.set(0x34373b);
    // interior bounce / flood light so a back-lit cockpit stays readable (see setAmbient)
    material.emissive.set(0xffffff);
    material.emissiveMap = tex.map;
    material.emissiveIntensity = 0.12;
    material.name = name;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    return { mesh, material, texture: tex.map, geometry };
  }
}

/** Interior fill: brighter bounce light by day, a dim panel flood at night. */
export function setInteriorAmbient(material, env) {
  const night = env?.nightFactor ?? 0;
  material.emissiveIntensity = 0.16 * (1 - night) + 0.05 * night;
}

/**
 * A canvas texture for instrument faces, refreshed at `hz` while visible. painter(g, W, H) draws it.
 */
export class DisplayCanvas {
  constructor(W, H, painter, { hz = 12 } = {}) {
    this.W = W;
    this.H = H;
    this.canvas = makeCanvas(W, H);
    this.g = this.canvas?.getContext('2d') ?? null;
    this.painter = painter;
    this.period = 1 / hz;
    this.acc = Infinity;
    this.texture = this.canvas ? new THREE.CanvasTexture(this.canvas) : null;
    if (this.texture) {
      this.texture.colorSpace = THREE.SRGBColorSpace;
      this.texture.anisotropy = 4;
    }
  }

  /** UV rect (0..1, y up) of a pixel box (y down). */
  uv(px, py, pw, ph) {
    return { x: px / this.W, y: 1 - (py + ph) / this.H, w: pw / this.W, h: ph / this.H };
  }

  update(dt, force = false) {
    if (!this.g) return;
    this.acc += dt;
    if (!force && this.acc < this.period) return;
    this.acc = 0;
    // `full` asks staggered painters to draw everything (first frame / forced refresh)
    this.painter(this.g, this.W, this.H, force || !this.painted);
    this.painted = true;
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture?.dispose();
  }
}

/** Quad facing +z (towards the pilot looking forward), centred at c, size w×h, tilted back by `tilt`. */
export function facePlane(c, w, h, uvRect, { tilt = 0, yaw = 0 } = {}) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uvRect.x + uv.getX(i) * uvRect.w, uvRect.y + uv.getY(i) * uvRect.h);
  g.rotateX(-tilt);
  g.rotateY(yaw);
  g.translate(c[0], c[1], c[2]);
  return g;
}

/** Merges display quads into one mesh using the display canvas. */
export function displayMesh(quads, display, name = 'cockpit-displays') {
  const geometry = mergeGeometries(quads.map(cleanAttrs));
  const material = new THREE.MeshBasicMaterial({ map: display.texture, color: display.texture ? 0xffffff : 0x111111, toneMapped: false });
  material.name = name;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

/** Rounded slab (panel / glareshield) via a box with bevelled extrusion of a rounded rect. */
export function slab(c, size, r = 0.02) {
  const [w, h, d] = size;
  const s = new THREE.Shape();
  const x0 = -w / 2;
  const y0 = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  s.moveTo(x0 + rr, y0);
  s.lineTo(x0 + w - rr, y0);
  s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + rr);
  s.lineTo(x0 + w, y0 + h - rr);
  s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - rr, y0 + h);
  s.lineTo(x0 + rr, y0 + h);
  s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - rr);
  s.lineTo(x0, y0 + rr);
  s.quadraticCurveTo(x0, y0, x0 + rr, y0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 });
  g.translate(c[0], c[1], c[2] - d / 2);
  return g;
}

/** Interior material for small moving parts (yokes, sticks, levers) sharing the cockpit atlas. */
export function partMesh(geoms, material, pivot, name) {
  const g = mergeGeometries(geoms.map(cleanAttrs));
  g.translate(-pivot[0], -pivot[1], -pivot[2]);
  const mesh = new THREE.Mesh(g, material);
  mesh.position.set(pivot[0], pivot[1], pivot[2]);
  mesh.name = name;
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------------------ panel painting
/** Small deterministic PRNG for repeatable panel layouts. */
export function rng(seed = 1) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Busy avionics panel: a base colour with bevelled sub-panels, rotary knobs, toggle switches,
 * push buttons / annunciators, white legends and corner screws (pure 2D, cheap detail).
 * opts: { base, sub, rows, cols, seed, legend, annunciators, knobs }
 */
export function paintSwitchPanel(g, r, { base = '#3b4046', sub = '#33383d', rows = 3, cols = 6, seed = 1, legend = '#e9ecef', annunciators = 0.2, knobs = 0.35, lit = 0 } = {}) {
  const R = rng(seed);
  g.fillStyle = base;
  g.fillRect(r.px, r.py, r.pw, r.ph);
  const cw = r.pw / cols;
  const ch = r.ph / rows;
  const u = Math.min(cw, ch);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = r.px + i * cw;
      const y = r.py + j * ch;
      // sub-panel with a light top-left bevel and dark bottom-right edge
      g.fillStyle = sub;
      g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(x + 2, y + 2, cw - 4, 2);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(x + 2, y + ch - 4, cw - 4, 2);
      // legend bar
      g.fillStyle = legend;
      g.globalAlpha = 0.75;
      g.fillRect(x + cw * 0.2, y + ch * 0.12, cw * (0.25 + R() * 0.4), Math.max(1.5, u * 0.05));
      g.globalAlpha = 1;
      const cx = x + cw / 2;
      const cy = y + ch * 0.58;
      const kind = R();
      if (kind < knobs) {
        // rotary knob with a pointer + tick ring
        const rr = u * 0.2;
        g.fillStyle = '#121315';
        g.beginPath();
        g.arc(cx, cy, rr, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.55)';
        g.lineWidth = Math.max(1, u * 0.025);
        g.beginPath();
        const a = R() * Math.PI * 2;
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        g.stroke();
        for (let t = 0; t < 7; t++) {
          const b = -Math.PI * 1.2 + t * 0.4;
          g.beginPath();
          g.moveTo(cx + Math.cos(b) * rr * 1.25, cy + Math.sin(b) * rr * 1.25);
          g.lineTo(cx + Math.cos(b) * rr * 1.45, cy + Math.sin(b) * rr * 1.45);
          g.stroke();
        }
      } else if (kind < knobs + annunciators) {
        // annunciator / push button (some lit)
        const on = R() < 0.25 + lit;
        g.fillStyle = on ? ['#3dd17a', '#f2b33d', '#6ec6ff', '#f2f2f2'][Math.floor(R() * 4)] : '#1b1d20';
        g.fillRect(cx - u * 0.28, cy - u * 0.16, u * 0.56, u * 0.32);
        g.strokeStyle = '#0a0a0b';
        g.lineWidth = 1;
        g.strokeRect(cx - u * 0.28, cy - u * 0.16, u * 0.56, u * 0.32);
      } else {
        // toggle switches (1–3)
        const n = 1 + Math.floor(R() * 3);
        for (let k = 0; k < n; k++) {
          const sx = cx + (k - (n - 1) / 2) * u * 0.32;
          g.fillStyle = '#16181a';
          g.beginPath();
          g.arc(sx, cy, u * 0.09, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#c9cdd2';
          const up = R() < 0.5 ? -1 : 1;
          g.fillRect(sx - u * 0.025, cy + (up < 0 ? -u * 0.2 : 0), u * 0.05, u * 0.2);
        }
      }
    }
  }
  // corner screws
  g.fillStyle = 'rgba(0,0,0,0.5)';
  for (const [fx, fy] of [[0.01, 0.02], [0.99, 0.02], [0.01, 0.98], [0.99, 0.98]]) {
    g.beginPath();
    g.arc(r.px + r.pw * fx, r.py + r.ph * fy, Math.max(1.5, u * 0.04), 0, Math.PI * 2);
    g.fill();
  }
}

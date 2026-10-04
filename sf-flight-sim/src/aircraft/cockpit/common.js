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
  constructor({ size = 1024 } = {}) {
    this.atlas = new Atlas(size, size, { ormScale: 0.0625 });
    this.px = size / 1024; // stroke widths are authored for a 1024 atlas
    this.atlas.swatchArea(0, size - 256, size, 256, 16);
    this.geoms = [];
    this.moving = [];
  }

  swatch(name, color) {
    return this.atlas.swatch(name, color, 0.8, 0);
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
    this.painter(this.g, this.W, this.H);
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

/**
 * The stage: one canvas, layers from the back wall to the interface, one lamp.
 *
 * Coordinates are stage px (1920 × 1080, y down) with z towards the player; the desk lies at z = 0. The world is wider than the
 * stage: view.x says how far the head is turned. The eye is far away, so that lifting something enlarges it only a little.
 */
import { Camera, Group, HalfFloatType, LinearFilter, LinearSRGBColorSpace, RGFormat, Scene, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, type BufferGeometry } from 'three';
import { clock } from '../core/clock.ts';
import { hooks } from '../core/hooks.ts';
import { CASTS, FaceObj, geometry, Shared } from './face.ts';
import type { FaceMesh } from './geo.ts';
import { hitFace } from './pick.ts';
import { Plates, type Inked, type Plate, type PlatesOptions } from './plates.ts';
import type { Thing } from './things.ts';
import type { Face, Flags, V3 } from './types.ts';

export const STAGE = { w: 1920, h: 1080 };
/** Distance of the eye from the desk. */
export const EYE = 3600;
const DEEP = 1500, SHADE = 2, FREE = 320;

export const LAYERS = ['hall', 'bench', 'person', 'counter', 'desk', 'papers', 'held', 'hands', 'ui'] as const;
export type LayerId = (typeof LAYERS)[number];
export type Rect = [x: number, y: number, w: number, h: number];

export class Layer {
  readonly scene = new Scene(); readonly root = new Group(); readonly items = new Set<Thing | Picture>();
  /** 1 = part of the world, passes by when the head is turned. 0 = stays on the screen. Between: further away. */
  world = 1;
  /** Share of the lamp and of the fill that arrives here, and light that is always there. */
  lamp = 1; fill = 1; flat = 0;
  /** Everything in this layer darker (0..1), for example while something is in the hand. */
  dim = 1;
  /** Shadows fall on this layer: of everything, or only of what is in the hands, because it is itself in the hand and nearer than whatever stands on the desk. */
  shaded = true; hand = false;
  constructor(readonly id: LayerId) { this.root.scale.y = -1; this.scene.add(this.root); this.scene.matrixWorldAutoUpdate = true; }
}

export interface Place {
  /** Where the anchor lies on the stage. */
  x: number; y: number; z: number; scale: number; rot: number;
  /** Point of the picture that lies there, 0..1. Default: the middle. */
  ax: number; ay: number;
  /** Higher lies on top, within the layer. */
  order: number; shown: boolean;
  /** Light on this one alone, and how far it has faded away. */
  light: number; gone: number;
}
export type PictureSkin = string | { plate: string; v?: Flags } | { print: Inked };

/** What the pointer is on. */
export interface Hit {
  layer: LayerId; thing: Thing | null; picture: Picture | null;
  /** Part and face of the thing, region of its plate ('' = the plate names none there). */
  part: string; face: Face; region: string;
  /** Place on the plate, px. */
  u: number; v: number;
  /** Place in the world. */
  x: number; y: number; z: number;
}

const quads = new Map<string, BufferGeometry>();
function quad(w: number, h: number): BufferGeometry {
  const key = `${w}x${h}`, old = quads.get(key); if (old) return old;
  const f = (a: number[]) => new Float32Array(a), x = w / 2, y = h / 2, m: FaceMesh = { face: 'front', w, h, pos: f([-x, -y, 0, x, -y, 0, x, y, 0, -x, y, 0]), uv: f([0, 0, w, 0, w, h, 0, h]), nor: f([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), tu: f([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]), tv: f([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), idx: new Uint32Array([0, 1, 2, 0, 2, 3]) }, g = geometry(m); quads.set(key, g); return g;
}

/** A flat plate in a layer: a wall, a person, a paper that is not handled, a hand. */
export class Picture {
  readonly place: Place = { x: 0, y: 0, z: 0, scale: 1, rot: 0, ax: .5, ay: .5, order: 0, shown: true, light: 1, gone: 0 };
  face!: FaceObj; w = 0; h = 0; plate: Plate | null = null;
  constructor(readonly stage: Stage, readonly layer: Layer, readonly skin: PictureSkin, readonly name: string, readonly casts: boolean) { this.wear(skin); }
  /** Show another plate; the old one stays until the new one is there. */
  wear(skin: PictureSkin): this {
    const { plates } = this.stage, print = typeof skin === 'object' && 'print' in skin ? skin.print : null, p = print ? null : typeof skin === 'string' ? plates.get(skin) : plates.get((skin as { plate: string }).plate, (skin as { v?: Flags }).v), s = (print ?? p)!;
    if (!this.face || s.w !== this.w || s.h !== this.h) { const old = this.face; this.w = s.w; this.h = s.h; this.face = new FaceObj(this.stage.shared, quad(s.w, s.h), s.w, s.h, { cutOut: true, flat: true }); this.face.casts(this.casts); this.layer.root.add(this.face); if (old) { this.face.onDressed = () => { old.drop(); this.face.onDressed = null; this.stage.invalidate(); }; } }
    this.plate = p; if (p) this.face.wear(p, this.stage.density(this.place.scale)); else this.face.print(print!); return this.set({});
  }
  /** Move, turn, hide it, or put it above or below others. */
  set(o: Partial<Place>): this {
    const p = Object.assign(this.place, o), f = this.face, a = p.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dx = (.5 - p.ax) * this.w * p.scale, dy = (.5 - p.ay) * this.h * p.scale;
    f.position.set(p.x + dx * c - dy * s, p.y + dx * s + dy * c, p.z); f.rotation.z = a; f.scale.setScalar(p.scale); f.order(p.order); f.want(p.shown); f.light(p.light, p.gone);
    if (o.scale && this.plate) this.stage.plates.want(this.plate, this.stage.density(p.scale)); this.stage.invalidate(); return this;
  }
  get order() { return this.place.order; }
  get node() { return this.face; }
  /** Height of its highest point above the desk. */
  get top() { return this.place.z; }
  /** Box on the stage that it covers now. */
  box(): Rect { const f = this.face, p = this.place, a = p.rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), w = (this.w * c + this.h * s) * p.scale / 2, h = (this.w * s + this.h * c) * p.scale / 2, X = f.position.x + this.stage.shift(this.layer), Y = f.position.y, [x0, y0] = this.stage.project(X - w, Y - h, p.z), [x1, y1] = this.stage.project(X + w, Y + h, p.z); return [x0, y0, x1 - x0, y1 - y0]; }
  hit(eye: Vector3, dir: Vector3): Omit<Hit, 'layer'> | null { const h = hitFace(this.face, eye, dir); return h && { thing: null, picture: this, part: this.name, face: 'front', region: h.region, u: h.u, v: h.v, x: h.x, y: h.y, z: h.z }; }
  drop() { this.face.drop(); this.layer.items.delete(this); this.stage.invalidate(); }
}

export interface StageOptions extends PlatesOptions {
  /** Element that the canvas fills. Default: the page. */
  parent?: HTMLElement;
  /** Never more device pixels per CSS px than this. */
  ratio?: number;
}

export class Stage {
  readonly canvas: HTMLCanvasElement; readonly renderer: WebGLRenderer; readonly plates: Plates; readonly shared: Shared;
  readonly layers: Record<LayerId, Layer>;
  /** The lamp in the world: place, height above the desk, power. Change it and call invalidate(). */
  readonly lamp = { x: 1290, y: 420, z: 760, power: 2.2, reach: 1100 };
  /** Light without a place, by time of day: where it comes from, how much, and the darkest dark. */
  readonly air = { x: 0, y: -.3, z: .95, fill: .22, ambient: .03, tint: [1, 1, 1] as V3 };
  /** How far the head is turned, in stage px. */
  readonly view = { x: 0 };
  /** Stage px that can be seen, and device px per stage px. */
  seen: Rect = [0, 0, STAGE.w, STAGE.h]; ratio = 1;
  readonly stats = { frames: 0, script: 0, worst: 0, last: 0 };

  private readonly camera = new Camera(); private readonly sun = new Camera(); private shadeMap: WebGLRenderTarget | null = null; private readonly shade = new Vector4();
  private readonly parent: HTMLElement; private readonly most: number; private dirty = true; private lost = false; private css = 1;
  /** The first picture is shown when all of it has been drawn, not piece by piece. */
  private begun = false;
  /** Drawing at less than full density while things move, on a slow machine. */
  private quality = 1; private sharp = true; private slow = 0; private patience = 300; private drawn = 0;

  constructor(o: StageOptions = {}) {
    this.parent = o.parent ?? document.body; this.most = o.ratio ?? 2; this.canvas = document.createElement('canvas'); this.canvas.style.cssText = 'display:block;width:100%;height:100%'; this.parent.append(this.canvas);
    const r = this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' }); r.outputColorSpace = LinearSRGBColorSpace; r.autoClear = false; r.setClearColor(0x0c0b10, 1); r.info.autoReset = false;
    this.plates = new Plates(r, () => this.invalidate(), o); this.shared = new Shared(this.plates);
    this.layers = Object.fromEntries(LAYERS.map(id => [id, new Layer(id)])) as Record<LayerId, Layer>;
    const { hall, bench, person, held, hands, ui } = this.layers; for (const l of [hall, bench, person]) { l.lamp = .6; l.shaded = false; } for (const l of [held, hands, ui]) l.world = 0; held.hand = hands.hand = true; held.fill = 1.5; Object.assign(ui, { lamp: 0, fill: 0, flat: 1.2, shaded: false });
    if (r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float')) this.shadeMap = new WebGLRenderTarget(16, 16, { type: HalfFloatType, format: RGFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
    this.shared.tShade.value = this.shadeMap?.texture ?? this.plates.noise; this.sun.layers.set(CASTS);
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.plates.lose(); }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = this.begun = false; this.plates.redraw(); this.invalidate(); });
    new ResizeObserver(() => this.fit()).observe(this.parent); this.fit();
    clock.onDraw(() => this.draw()); hooks.readyWhen(() => this.plates.ready()); hooks.idleWhen(() => this.plates.settled);
  }

  // ───────────────────────────────────────────────────────────── what is on it

  /** Something changed: draw in the next frame. */
  invalidate() { this.dirty = true; clock.touch(); }
  picture(layer: LayerId, skin: PictureSkin, place: Partial<Place> = {}, o: { name?: string; casts?: boolean } = {}): Picture { const l = this.layers[layer], p = new Picture(this, l, skin, o.name ?? '', !!o.casts); l.items.add(p); return p.set(place); }
  /** Put a thing into a layer, or take it out (null). It keeps its place in the world. */
  put(t: Thing, layer: LayerId | null, order = 0) {
    const l = layer ? this.layers[layer] : null, from = t.layer; if (from && from !== l) { from.items.delete(t); if (l) t.pose.x += this.shift(from) - this.shift(l); }
    if (l) { l.root.add(t.node); l.items.add(t); } else t.node.removeFromParent(); t.layer = l; t.order = order; if (l && !t.dressed) t.dress(); t.stand(); this.invalidate();
  }
  /** How far a layer is moved along with the head. */
  shift(l: Layer) { return this.view.x * (1 - l.world); }
  /** Device px per stage px of the still picture; `ratio` may be lower while things move. */
  get full() { return this.css * Math.min(this.most, globalThis.devicePixelRatio || 1); }
  /** Texels per px a plate needs when it is shown at this scale. A little more than one on ordinary screens keeps small type crisp while it turns. */
  density(scale: number, d = this.full) { return scale * Math.max(d, Math.min(1.25, d * 1.25)); }

  // ───────────────────────────────────────────────────────────── where things are

  toStage = (cx: number, cy: number) => { const b = this.canvas.getBoundingClientRect(); return { x: this.seen[0] + (cx - b.left) / this.css, y: this.seen[1] + (cy - b.top) / this.css }; };
  /** A point of the world as it is seen: stage px on the screen. */
  project(x: number, y: number, z: number): [number, number] { const ex = STAGE.w / 2 + this.view.x, ey = STAGE.h / 2, k = EYE / (EYE - z); return [ex + (x - ex) * k - this.view.x, ey + (y - ey) * k]; }
  /** What lies under a point of the screen, from the front to the back. */
  pick(x: number, y: number, o: { layers?: readonly LayerId[]; skip?: (item: Thing | Picture) => boolean } = {}): Hit | null {
    const eye = new Vector3(STAGE.w / 2 + this.view.x, -STAGE.h / 2, EYE), dir = new Vector3(x + this.view.x, -y, 0).sub(eye).normalize();
    this.arrange();
    for (const id of [...(o.layers ?? LAYERS)].sort((a, b) => LAYERS.indexOf(b) - LAYERS.indexOf(a))) {
      const l = this.layers[id]; if (!l.root.visible || !l.items.size) continue; l.scene.updateMatrixWorld(); let best: Hit | null = null, order = -Infinity;
      for (const it of l.items) { if (o.skip?.(it)) continue; const h = it.hit(eye, dir); if (!h) continue; const r = it.order; if (!best || r > order || (r === order && h.z > best.z)) { best = { ...h, layer: id }; order = r; } }
      if (best) return best;
    }
    return null;
  }

  // ───────────────────────────────────────────────────────────── drawing

  private fit() {
    const W = Math.max(1, this.parent.clientWidth || innerWidth), H = Math.max(1, this.parent.clientHeight || innerHeight), s = this.css = Math.min(W / STAGE.w, H / STAGE.h);
    this.seen = [STAGE.w / 2 - W / s / 2, STAGE.h / 2 - H / s / 2, W / s, H / s]; this.dense(); this.invalidate();
  }
  private dense() { const r = Math.min(this.most, globalThis.devicePixelRatio || 1) * (this.sharp ? 1 : this.quality), [, , w, h] = this.seen; this.renderer.setPixelRatio(r); this.renderer.setSize(w * this.css, h * this.css, false); this.ratio = r * this.css; }
  private arrange() { for (const l of Object.values(this.layers)) l.root.position.x = this.shift(l); }

  draw() {
    if (!this.dirty || this.lost) return; if (!this.begun) { if (!this.plates.open || !this.plates.settled) return; this.begun = true; } this.dirty = false; const t = performance.now(); this.watch(); this.arrange(); this.renderer.info.reset();
    this.light(); this.shadows(); this.renderer.setRenderTarget(null); this.renderer.clear(); this.paint(this.seen, this.ratio);
    const ms = performance.now() - t; this.stats.frames++; this.stats.last = ms; this.stats.script += ms; this.stats.worst = Math.max(this.stats.worst, ms);
  }
  /** Hands lamp and air to the shader. */
  light() {
    // Beside a lamp that burns low the eye sees less of the rest of the room.
    const { lamp: l, air: a, shared: s } = this, low = Math.max(0, Math.min(1, (560 - l.z) / 300)); s.uLamp.value.set(l.x, l.y, l.z, l.power); s.uFill.value.set(a.x, a.y, a.z, a.fill * (1 - .45 * low)); s.uTint.value.set(...a.tint);
  }
  /** Everything that throws a shadow, seen from the lamp. */
  shadows() {
    const m = this.shadeMap, r = this.renderer, s = this.shared; if (!m) { s.uShade.value.z = 0; return; }
    const [x, y, w, h] = [this.seen[0] - 40, this.seen[1] - 40, this.seen[2] + 80, this.seen[3] + 80], tw = Math.ceil(w / SHADE), th = Math.ceil(h / SHADE); if (m.width !== tw || m.height !== th) m.setSize(tw, th);
    this.shade.set(x + w / 2 + this.view.x, y + h / 2, 1 / w, 1 / h); s.uShade.value.copy(this.shade);
    r.setRenderTarget(m); r.setClearColor(0x000000, 1); r.clear(); r.setClearColor(0x0c0b10, 1);
    for (const l of Object.values(this.layers)) if (l.items.size && l.shaded) { s.shade.uniforms.uTop!.value = l.hand ? 1 : 0; l.scene.overrideMaterial = s.shade; r.render(l.scene, this.sun); l.scene.overrideMaterial = null; }
  }
  /** All layers, from the back to the front, for a rectangle of the stage at so many px per stage px. */
  paint([x, y, w, h]: Rect, density: number, lines = density) {
    const ex = STAGE.w / 2, ey = STAGE.h / 2, near = EYE - DEEP, k = near / EYE, c = this.camera, s = this.shared;
    c.position.set(ex + this.view.x, -ey, EYE); c.projectionMatrix.makePerspective((x - ex) * k, (x + w - ex) * k, -(y - ey) * k, -(y + h - ey) * k, near, EYE + DEEP); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    s.uView.value.set(lines, Math.max(lines, .8));
    for (const l of Object.values(this.layers)) {
      if (!l.root.visible || !l.items.size) continue;
      s.uAir.value.set(this.lamp.power / this.lamp.reach ** 2, this.air.ambient + l.flat, l.lamp * l.dim, l.fill * l.dim); s.uWhose.value.set(l.hand ? 0 : 1, l.hand ? 1 : 0); if (this.shadeMap) s.uShade.value.z = l.shaded ? this.shade.z : 0;
      this.renderer.clearDepth(); this.renderer.render(l.scene, c);
    }
  }

  /**
   * What is on the stage now, cut out: bytes from the top left. `density`: px per stage px. `lines`: the same for the engraving,
   * if the piece will be shown larger or smaller than it was, so that the lines keep their distance.
   */
  capture(box: Rect, density = this.ratio, lines = density): { data: Uint8Array; w: number; h: number } {
    const w = Math.max(1, Math.round(box[2] * density)), h = Math.max(1, Math.round(box[3] * density)), r = this.renderer, t = (this.sheet ??= new WebGLRenderTarget(w, h, { samples: 4 })), raw = new Uint8Array(w * h * 4), data = new Uint8Array(w * h * 4);
    if (t.width !== w || t.height !== h) t.setSize(w, h); this.arrange(); this.light(); this.shadows(); r.setRenderTarget(t); r.clear(); this.paint(box, density, lines);
    r.readRenderTargetPixels(t, 0, 0, w, h, raw); r.setRenderTarget(null); for (let y = 0; y < h; y++) data.set(raw.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); return { data, w, h };
  }
  private sheet: WebGLRenderTarget | null = null;

  // ───────────────────────────────────────────────────────────── keeping up

  /**
   * If ten frames in a row come late, things are drawn less densely as long as something moves, and sharp again when it rests.
   * Rain and other movement without an end does not count: behind it one wants to read. After a good while it tries more again.
   */
  private watch() {
    if (clock.manual) { if (!this.sharp) { this.sharp = true; this.dense(); } return; }
    const { turn, took } = clock, was = this.quality, telling = took > 0 && turn === this.drawn + 1 && (was === 1 || !this.sharp); this.drawn = turn;
    if (telling) {
      this.slow = took > 26 ? Math.max(0, this.slow) + 1 : this.slow - (this.slow > 0 ? .5 : 1);
      if (this.slow > 10) { this.quality = Math.max(.5, was * .8); this.slow = 0; } else if (this.slow < -this.patience && was < 1) { this.quality = was > .75 ? 1 : was / .8; this.slow = 0; this.patience *= 3; }
    }
    if (clock.moving && this.quality < 1) { this.settle?.(); this.settle = clock.after(FREE, () => { this.settle = null; this.invalidate(); }); }
    const sharp = !this.settle; if (sharp !== this.sharp || (!sharp && was !== this.quality)) { this.sharp = sharp; this.dense(); }
  }
  private settle: (() => void) | null = null;
}

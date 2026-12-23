// Finds on the glaze (docs/SPEC.md, "Finds"): each uncovered find lies where
// it was hidden, a small model of the object itself, with a glint over it that
// shows within the glint range (the same distance at which the rules mark it
// seen, sim/finds.ts). The Hair has no glint and is drawn as thin as a hair.
// When one is picked up it rises and turns (unless motion is reduced) and is
// put away. Everything here reads state and plays events; nothing decides.
//
// Models are made with the mesh builder, lying on the glaze with z up, about
// the size of a few sprinkles. The Lost & Found shelf at the Pass shows the
// same models, each find picked up standing in its own place on the boards
// with a manila label below it (each as large as its place allows, the flat
// ones leaning back so their face is seen, the Hair taped to a white card).
// All of it is made once, a find a frame from the title's first frame on, so
// that uncovering a find or picking one up makes nothing in the middle of play
// (D466): it only changes which of it is drawn.

import { AdditiveBlending, BufferAttribute, BufferGeometry, GLSL3, Group, Matrix4, Mesh, RawShaderMaterial, Vector3, type IUniform } from 'three';
import { FINDS } from '../content/finds.ts';
import { passProp } from '../content/pass.ts';
import { findDist, findU, findV } from '../sim/finds.ts';
import { R_MAJOR, R_TUBE, surfacePoint } from '../sim/geom.ts';
import { FIND_OUT, FIND_TAKEN, type Sim } from '../sim/state.ts';
import { saw } from '../platform/sights.ts';
import { MeshBuilder, rect } from './build.ts';
import type { Casts } from './castmap.ts';
import { buildFind, print, specimenCard } from './findmodels.ts';
import { HEADER, LIGHTING } from './glsl.ts';
import { wrapOnto } from './pass.ts';
import { standAt } from './placed.ts';
import { makeSolidMaterial } from './solid.ts';

export { FIND_MODELS, buildFind } from './findmodels.ts';

/** Each find's turn on the glaze, from its index: the same every time it is drawn. */
function facing(k: number): number {
  return (k * 2.399963) % (Math.PI * 2);
}

/** The bounds of everything in a builder so far. */
function extent(b: MeshBuilder): { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number } {
  const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  const p = b.pos;
  for (let i = 0; i < p.length; i += 3) {
    if (p[i] < e.x0) e.x0 = p[i];
    if (p[i] > e.x1) e.x1 = p[i];
    if (p[i + 1] < e.y0) e.y0 = p[i + 1];
    if (p[i + 1] > e.y1) e.y1 = p[i + 1];
    if (p[i + 2] < e.z0) e.z0 = p[i + 2];
    if (p[i + 2] > e.z1) e.z1 = p[i + 2];
  }
  return e;
}

// The Lost & Found shelf (the 'shelf' prop of content/pass.ts and render/pass.ts), in its own
// frame: x out of its front, y along the boards, z up. Its three boards are 0.9 m wide.
/** The tops of the boards, top board first. */
const SHELF_TOPS = [1.1175, 0.6975, 0.2775];
/** Places per board, top board first, filled in table order: the Hair has the last place on the bottom board. */
const SHELF_PLACES = [9, 9, 7];
/** From one place to the next along a board, metres. */
const SHELF_PITCH = 0.1;
/**
 * The room each find has in its place, metres: half the width along the board (the places are
 * SHELF_PITCH apart and the end ones 0.04 m from the sides), the height, and half the depth.
 * Each find is shown as large as its place allows, as it stands (turned, or leaned back).
 */
const SLOT_HALF = 0.036;
const SLOT_TALL = 0.1;
const SLOT_DEEP = 0.12;
/** How far back a flat find leans, radians from lying flat. */
const SHELF_LEAN = 1.0;
const TAG = '#ECD2A6';

/** Which board and where along it find `k` stands on the shelf. */
export function shelfPlace(k: number): { top: number; y: number } {
  let i = k;
  for (let b = 0; b < SHELF_PLACES.length; b++) {
    const n = SHELF_PLACES[b];
    if (i < n) return { top: SHELF_TOPS[b], y: (i - (n - 1) / 2) * SHELF_PITCH };
    i -= n;
  }
  throw new Error(`no place on the shelf for find ${k}`);
}

/**
 * Find `k` standing in its place on the shelf, with a label on the board's edge below it, in the shelf's
 * frame. `model`: the find as it lies on the glaze (buildFind).
 */
export function shelfPiece(k: number, model: MeshBuilder): MeshBuilder {
  const { top, y } = shelfPlace(k);
  const item = new MeshBuilder();
  let s = 1;
  if (FINDS[k].hair) specimenCard(item);
  else {
    const e0 = extent(model);
    // flat things lean back so their face is seen from the front; the others are turned, each its own way
    const flat = e0.z1 - e0.z0 < (Math.max(e0.x1 - e0.x0, e0.y1 - e0.y0) / 2) * 0.4;
    item.push();
    if (flat) item.rotate(1, SHELF_LEAN);
    else item.rotate(2, facing(k));
    item.place(model).pop();
    const e = extent(item);
    s = Math.min(4, (2 * SLOT_HALF) / Math.max(e.y1 - e.y0, 1e-3), SLOT_TALL / Math.max(e.z1 - e.z0, 1e-3), (2 * SLOT_DEEP) / Math.max(e.x1 - e.x0, 1e-3));
  }
  // as large as its place allows, standing on its board, centred on its place
  const e = extent(item);
  const dx = (-(e.x0 + e.x1) / 2) * s;
  const dy = y - ((e.y0 + e.y1) / 2) * s;
  const dz = top - e.z0 * s;
  item.mapVertices((p) => {
    p[0] = p[0] * s + dx;
    p[1] = p[1] * s + dy;
    p[2] = p[2] * s + dz;
  });
  // its label, pinned to the board's edge
  item.push().translate(0.1555, y, top - 0.02).face();
  item.mat('paper', TAG).slab(rect(0.05, 0.026, 0.004, 2), 0, 0.0035, 0.0012, { steps: 1, open: 'back' });
  item.color('#6B4A2E', 0.1);
  print(item, -0.019, -0.0015, 0.034, 0.004, k % 11, 0.0042);
  print(item, -0.019, -0.0075, 0.022, 0.003, (k * 3) % 11, 0.0042);
  item.mat('brass', '#E2CB94').push().translate(0, 0.0085, 0.0035).rivet(0.0022, 6).pop();
  return item.pop();
}

/** Finds farther than this from the camera are not drawn (they are smaller than a pixel well before). */
const DRAW_RANGE = 90;
/** Glints drawn at once, at most (one per find in range). */
const MAX_GLINTS = 16;
/** A glint flares once in this long, seconds; each find at its own moment. */
const GLINT_PERIOD = 1.7;
/** How long a picked-up find takes to rise, turn and go, seconds of display time. */
export const LIFT_TIME = 0.9;

const GLINT_VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec4 aGlint;   // corner x, corner y (-1..1), half size in metres, strength 0..1
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
out vec2 vC;
out float vA;
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 w = position + (right * aGlint.x + up * aGlint.y) * aGlint.z;
  vC = aGlint.xy;
  vA = aGlint.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;

const GLINT_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vC;
in float vA;
out vec4 fragColor;
void main() {
  vec2 c = abs(vC);
  float r = length(vC);
  // a four-pointed twinkle: a soft core and two thin crossed rays
  float core = exp(-r * r * 16.0);
  float rays = exp(-c.y * 30.0) * (1.0 - c.x) + exp(-c.x * 30.0) * (1.0 - c.y);
  float a = clamp((core + 0.75 * rays) * vA, 0.0, 1.0);
  if (a < 0.004) discard;
  fragColor = vec4(finalize(vec3(3.4, 3.1, 2.5)).rgb, a);
}
`;

const _p = new Float64Array(3);
const _q = new Float64Array(3);
const _m = new Matrix4();
const _spin = new Matrix4();
const _v = new Vector3();

export interface FindsFrame {
  /** Where the camera is (world), and which way it looks and which way is up on screen. */
  cam: Vector3;
  fwd: Vector3;
  up: Vector3;
  reduceFlashing: boolean;
  reducedMotion: boolean;
  /** Where their shadows on the glaze go. */
  casts: Casts;
}

/** Where a picked-up find is shown to the player: this far ahead of the eye, and this far below the middle of the view. */
const SHOW_AHEAD = 0.95;
const SHOW_BELOW = 0.18;

export class FindsView {
  readonly group = new Group();
  /** For tests: finds drawn on the glaze in the last frame, glints shown, finds rising. */
  drawn = 0;
  glints = 0;
  lifting = 0;

  private readonly solid: RawShaderMaterial;
  private readonly geos: (BufferGeometry | null)[] = [];
  /** How tall each stands on the glaze, metres (its glint is over it). */
  private readonly tops = new Float64Array(FINDS.length);
  private readonly meshes: (Mesh | null)[] = [];
  /** Per find, display seconds since it was picked up (-1: not rising). */
  private readonly lift: number[] = [];
  /** Finds drawn lying bared since they were uncovered (recorded once each: the feedback table's findUncovered), and the shift that was for. */
  private readonly bared = new Set<number>();
  private baredSim: Sim | null = null;
  private readonly glintMesh: Mesh;
  private readonly glintPos: Float32Array;
  private readonly glintAttr: Float32Array;
  private time = 0;
  /** Every find as it stands on the shelf in the diner, until the last is made and the shelf's one mesh of them. */
  private readonly pieces: (MeshBuilder | null)[] = [];
  /** How many finds are made: the model and the piece of the shelf of each. */
  private made = 0;
  /** The Lost & Found shelf: all the finds in one mesh; `links`, every triangle of it, and `shown`, the ones it draws (its index). */
  private shelfMesh: Mesh | null = null;
  private links: Uint16Array | Uint32Array = new Uint16Array(0);
  private shown: Uint16Array | Uint32Array = this.links;
  /** Where each find's part of `links` begins (and after the last one's, where it ends). */
  private readonly from = new Uint32Array(FINDS.length + 1);
  /** Per find: 1 while the shelf shows it. */
  private readonly onShelf = new Uint8Array(FINDS.length);
  /** For tests: finds standing on the shelf. */
  shelved = 0;

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    this.solid = makeSolidMaterial(shared, hdr);
    for (let k = 0; k < FINDS.length; k++) {
      this.geos.push(null);
      this.meshes.push(null);
      this.lift.push(-1);
      this.pieces.push(null);
    }
    this.glintPos = new Float32Array(MAX_GLINTS * 4 * 3);
    this.glintAttr = new Float32Array(MAX_GLINTS * 4 * 4);
    const idx: number[] = [];
    for (let i = 0; i < MAX_GLINTS; i++) {
      const a = i * 4;
      idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.glintPos, 3));
    g.setAttribute('aGlint', new BufferAttribute(this.glintAttr, 4));
    g.setIndex(idx);
    g.setDrawRange(0, 0);
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: GLINT_VERT,
      fragmentShader: GLINT_FRAG,
      uniforms: { ...shared },
      defines: hdr ? { HDR_TARGET: 1 } : {},
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.glintMesh = new Mesh(g, mat);
    this.glintMesh.matrixAutoUpdate = false;
    this.glintMesh.frustumCulled = false;
    this.glintMesh.renderOrder = 7;
    this.group.add(this.glintMesh);
    this.group.matrixAutoUpdate = false;
  }

  /** Make find `k`, once: its model, and its piece of the shelf (kept only until the shelf's mesh is made). */
  private make(k: number): void {
    if (this.geos[k]) return;
    const model = new MeshBuilder();
    buildFind(k, model);
    this.geos[k] = model.geometry();
    this.tops[k] = extent(model).z1;
    const piece = shelfPiece(k, model);
    const prop = passProp('shelf');
    wrapOnto(piece, prop.x / R_MAJOR, prop.y / R_TUBE, prop.facing);
    this.pieces[k] = piece;
    this.made++;
  }

  private mesh(k: number): Mesh {
    let m = this.meshes[k];
    if (!m) {
      // made now if its turn has not come yet
      this.make(k);
      m = new Mesh(this.geos[k]!, this.solid);
      m.geometry.computeBoundingBox();
      m.matrixAutoUpdate = false;
      m.renderOrder = 0;
      this.meshes[k] = m;
      this.group.add(m);
    }
    return m;
  }

  /** A find was picked up: it rises and turns where it lay. */
  pickUp(k: number): void {
    if (k >= 0 && k < this.lift.length) {
      this.lift[k] = 0;
      saw('findRise');
    }
  }

  /** A new shift or a save loaded: a find still rising belonged to the last one. */
  reset(): void {
    this.lift.fill(-1);
    this.lifting = 0;
    this.baredSim = null;
  }

  /** The shelf's mesh, every find on it (those whose turn has not come yet are made now). */
  private makeShelf(): Mesh {
    for (let k = 0; k < FINDS.length; k++) {
      this.make(k);
      this.from[k + 1] = this.from[k] + this.pieces[k]!.idx.length;
    }
    const g = MeshBuilder.join(this.pieces as MeshBuilder[]);
    this.pieces.fill(null);
    this.shown = g.getIndex()!.array as Uint16Array | Uint32Array;
    this.links = this.shown.slice();
    const m = new Mesh(g, this.solid);
    m.matrixAutoUpdate = false;
    m.visible = false;
    this.shelfMesh = m;
    this.group.add(m);
    return m;
  }

  /** The shelf follows the finds picked up (a new shift or a save loaded changes them all at once). */
  private updateShelf(sim: Sim): void {
    // a find a frame from the first frame on, then the mesh of them all
    if (!this.shelfMesh) {
      if (this.made < FINDS.length) this.make(this.geos.indexOf(null));
      else this.makeShelf();
    }
    const s = sim.s;
    const had = this.onShelf;
    let n = 0;
    let changed = false;
    for (let k = 0; k < had.length; k++) {
      const on = k < sim.world.finds.length && s.finds[k] === FIND_TAKEN ? 1 : 0;
      if (had[k] !== on) {
        had[k] = on;
        changed = true;
      }
      n += on;
    }
    if (!changed) return;
    this.shelved = n;
    const m = this.shelfMesh ?? this.makeShelf();
    let drawn = 0;
    for (let k = 0; k < had.length; k++) {
      if (had[k] === 1) for (let i = this.from[k]; i < this.from[k + 1]; i++) this.shown[drawn++] = this.links[i];
    }
    m.geometry.setDrawRange(0, drawn);
    m.geometry.getIndex()!.needsUpdate = true;
    m.visible = drawn > 0;
  }

  /** Follow the rules' finds: what lies uncovered, what glints, what is rising, what is on the shelf. */
  update(sim: Sim, dt: number, f: FindsFrame): void {
    this.time += dt;
    this.updateShelf(sim);
    const s = sim.s;
    let drawn = 0;
    let glints = 0;
    let lifting = 0;
    // what lies bared already when a shift is first drawn (a save loaded) is not news
    const news = sim === this.baredSim;
    if (!news) this.bared.clear();
    this.baredSim = sim;
    for (let k = 0; k < FINDS.length && k < sim.world.finds.length; k++) {
      const out = s.finds[k] === FIND_OUT;
      if (!out) this.bared.delete(k);
      else if (!news) this.bared.add(k);
      let t = this.lift[k];
      if (t >= 0) {
        t += dt;
        this.lift[k] = t >= LIFT_TIME ? -1 : t;
        if (t >= LIFT_TIME) t = -1;
      }
      const m = this.meshes[k];
      if (!out && t < 0) {
        if (m) m.visible = false;
        continue;
      }
      const u = findU(sim, k);
      const v = findV(sim, k);
      surfacePoint(u, v, 0, _p);
      const dx = _p[0] - f.cam.x;
      const dy = _p[1] - f.cam.y;
      const dz = _p[2] - f.cam.z;
      const camD = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (camD > DRAW_RANGE && t < 0) {
        if (m) m.visible = false;
        continue;
      }
      const mesh = this.mesh(k);
      mesh.visible = true;
      if (out && !this.bared.has(k)) {
        this.bared.add(k);
        saw('findBare');
      }
      standAt(u, v, facing(k), mesh.matrix);
      if (t >= 0) {
        // It rises and turns, coming up in front of the eye where it can be seen, and
        // then goes into the pocket. With reduced motion it only rises a little and goes.
        lifting++;
        const x = t / LIFT_TIME;
        const ease = 1 - (1 - x) * (1 - x) * (1 - x);
        const turn = f.reducedMotion ? 0 : Math.PI * 2.5 * ease;
        const shrink = x < 0.7 ? 1 : Math.max(0.001, 1 - (x - 0.7) / 0.3);
        _spin.makeRotationZ(turn);
        _m.makeScale(shrink, shrink, shrink);
        mesh.matrix.multiply(_spin).multiply(_m);
        surfacePoint(u, v, 0, _p);
        if (f.reducedMotion) {
          surfacePoint(u, v, 0.25 * ease, _p);
          mesh.matrix.setPosition(_p[0], _p[1], _p[2]);
        } else {
          _v.copy(f.cam).addScaledVector(f.fwd, SHOW_AHEAD).addScaledVector(f.up, -SHOW_BELOW);
          // from where it lay to the spot in front of the eye, on a small arc up from the glaze
          const arc = 0.25 * Math.sin(Math.PI * Math.min(1, ease));
          surfacePoint(u, v, arc, _q);
          mesh.matrix.setPosition(_q[0] + (_v.x - _p[0]) * ease, _q[1] + (_v.y - _p[1]) * ease, _q[2] + (_v.z - _p[2]) * ease);
        }
      } else {
        drawn++;
        const b = mesh.geometry.boundingBox!;
        const a = facing(k);
        f.casts.box(u, v, Math.cos(a), Math.sin(a), (b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.max.x - b.min.x) * 0.42, (b.max.y - b.min.y) * 0.42, 0.04, 0, b.max.z * 0.85, 1);
      }
      mesh.matrixWorld.copy(mesh.matrix);
      // the glint: within the glint range of the player, as the rules see it (never the Hair)
      if (!out || FINDS[k].hair || glints >= MAX_GLINTS) continue;
      const d = findDist(sim, k);
      const range = sim.d.glintRange;
      if (d > range) continue;
      const fade = Math.min(1, (range - d) / 0.5 + 0.2);
      const phase = (this.time / GLINT_PERIOD + k * 0.37) % 1;
      const flare = f.reduceFlashing ? 0.5 : 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
      const strength = fade * (f.reduceFlashing ? 0.75 : 0.45 + 0.55 * flare * flare * flare);
      surfacePoint(u, v, this.tops[k] + 0.07, _p);
      const half = Math.max(0.09, camD * 0.008) * (0.8 + 0.4 * flare);
      this.glintQuad(glints++, _p, half, strength);
    }
    this.glintMesh.geometry.setDrawRange(0, glints * 6);
    if (glints > 0) {
      (this.glintMesh.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
      (this.glintMesh.geometry.getAttribute('aGlint') as BufferAttribute).needsUpdate = true;
    }
    this.glintMesh.visible = glints > 0;
    this.drawn = drawn;
    this.glints = glints;
    this.lifting = lifting;
  }

  private glintQuad(i: number, at: Float64Array, half: number, strength: number): void {
    for (let c = 0; c < 4; c++) {
      const o = (i * 4 + c) * 3;
      this.glintPos[o] = at[0];
      this.glintPos[o + 1] = at[1];
      this.glintPos[o + 2] = at[2];
      const a = (i * 4 + c) * 4;
      // the quad's corners in turn: (-1, -1), (1, -1), (1, 1), (-1, 1)
      this.glintAttr[a] = c === 1 || c === 2 ? 1 : -1;
      this.glintAttr[a + 1] = c >= 2 ? 1 : -1;
      this.glintAttr[a + 2] = half;
      this.glintAttr[a + 3] = strength;
    }
  }

  /** Where find `k` is drawn this frame (world), or null when it is not. */
  drawnAt(k: number): Vector3 | null {
    const m = this.meshes[k];
    if (!m || !m.visible) return null;
    return _v.setFromMatrixPosition(m.matrixWorld).clone();
  }

  dispose(): void {
    for (const g of this.geos) g?.dispose();
    this.shelfMesh?.geometry.dispose();
    this.glintMesh.geometry.dispose();
  }
}

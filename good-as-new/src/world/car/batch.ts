/**
 * Many parts, one call, and every one of them free to move. An engine rocks, a bolt turns, a door
 * swings, a part lies on the cloth: drawing each by itself would take three hundred calls. Here all
 * of them share one mesh whose "bones" are the parts themselves, so a part is wherever its object in
 * the scene is, and nothing has to be merged or taken apart again when somebody picks it up.
 *
 * Three meshes share the vertices and differ in which triangles they draw:
 *   seen    what the camera can see right now, each part as fine as it has to be
 *   shade   what throws a shadow, wherever the camera looks; small things don't
 *   loose   what is off the car, in a hand or on the cloth, even while the car is out of sight
 */
import { BufferAttribute, BufferGeometry, Frustum, Matrix4, Object3D, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import type { Box3, PerspectiveCamera, Scene } from 'three';
import type { Book } from '../render/book.ts';
import { mergeStill } from '../render/merge.ts';
import { UNPAINTED } from '../render/palette.ts';
import type { QualityName } from '../render/quality.ts';
import { CASTS } from '../render/shadows.ts';
import type { SceneMaterial } from '../render/materials.ts';
import { coarser } from './coarse.ts';

/** How many pixels a simpler copy may be off. The same numbers as in render/model.ts. */
const PIXELS_OFF: Readonly<Record<QualityName, number>> = { low: 2.4, medium: 1.2, high: 0.7 };
/** Parts smaller than this many pixels are left out. */
const SPECK: Readonly<Record<QualityName, number>> = { low: 3.2, medium: 2, high: 1.3 };
/** A hose or a lead shows every corner of its outline against whatever is behind it, so its copies count as so many times further off. */
const BENT = 2;
/** Metres a copy may be off that only throws the shadow. The same numbers as in render/thrower.ts. */
const SHADE_OFF: Readonly<Record<QualityName, number>> = { low: 0.006, medium: 0.004, high: 0.003 };
/** Metres: what is smaller throws no shadow that anybody would miss. */
const NO_SHADE = 0.016;
/** Metres round the view in which parts are already drawn, so one that comes into view is there. */
const MARGIN = 0.05;

/** Something with a place in the world: the object of a part, or a bone worked out from two of them. */
export interface Placed { readonly matrixWorld: Matrix4 }

export interface PieceOptions {
  name: string;
  /** Best first, with how far each is off in metres. */
  levels: readonly { geometry: BufferGeometry; error: number }[];
  /** What it moves with. */
  at: Placed;
  /** One slice of something longer. */
  cut?: boolean;
  /** Always as it is. Simpler copies only know shapes: of what is there for its colours they'd leave a patch, or nothing. */
  painted?: boolean;
  /** A second thing it hangs on, with how much each vertex belongs to that one, 0 to 1. */
  other?: { at: Placed; share: (level: number) => Float32Array };
}

/** One part of a batch: where its vertices and triangles are. */
export interface Piece {
  readonly name: string;
  readonly at: Placed;
  /** Vertices of all levels. */
  readonly from: number;
  readonly count: number;
  readonly spans: readonly { from: number; count: number; error: number }[];
  readonly ball: Sphere;
  /** Null if it bends between two things: then no box is true for long. */
  readonly box: Box3 | null;
  shown: boolean;
  /** Off the car. */
  loose: boolean;
  /** Never simpler: something can be seen that its copies leave out. */
  whole: boolean;
}

/** Copies the places of all parts for the graphics card. There is nothing to bind: vertices are in the part's own space. */
class Places extends Skeleton {
  readonly #all: readonly Placed[];
  before: (() => void) | null = null;

  constructor(all: readonly Placed[]) {
    super(all.map(() => null) as never[], all.map(() => new Matrix4()));
    this.#all = all;
    this.computeBoneTexture();
  }

  override update(): void {
    this.before?.();
    const { boneMatrices, boneTexture } = this;
    if (boneMatrices === null) return;
    this.#all.forEach(copyPlace, boneMatrices);
    if (boneTexture !== null) boneTexture.needsUpdate = true;
  }
}

/** A function of its own, so that no closure is made in every frame. */
function copyPlace(this: Float32Array, { matrixWorld }: Placed, i: number): void {
  matrixWorld.toArray(this, i * 16);
}

class Drawing extends SkinnedMesh<BufferGeometry, SceneMaterial> {
  readonly #choose: (() => void) | null;

  constructor(name: string, whole: BufferGeometry, material: SceneMaterial, places: Places, choose: (() => void) | null) {
    const geometry = new BufferGeometry();
    for (const [key, attribute] of Object.entries(whole.attributes)) geometry.setAttribute(key, attribute);
    const all = whole.index as BufferAttribute;
    geometry.setIndex(new BufferAttribute(new (all.array.constructor as Uint32ArrayConstructor)(all.count), 1));
    geometry.setDrawRange(0, 0);
    super(geometry, material);
    this.name = name;
    this.bind(places, new Matrix4());
    this.boundingSphere = new Sphere(new Vector3(), Infinity);
    this.frustumCulled = false;
    this.#choose = choose;
  }

  /** The parts answer for themselves. */
  override raycast(): void {}

  /** The last thing before drawing: by now the camera stands where it will be in this picture. */
  override updateMatrixWorld(force?: boolean): void {
    super.updateMatrixWorld(force);
    this.#choose?.();
  }
}

export interface Eye {
  readonly camera: PerspectiveCamera;
  /** Of the picture, in pixels. */
  readonly height: number;
  readonly quality: QualityName;
  /** How many times further off than usual a simpler copy may be, because there is too much to see at once. */
  readonly crowded: number;
  /** Whether something big stands before this ball. */
  hides(ball: Sphere): boolean;
  /** The same for a box that stands in `place`. */
  hidesBox(box: Box3, place: Matrix4): boolean;
}

export class Batch {
  readonly pieces: readonly Piece[];
  readonly geometry: BufferGeometry;
  readonly seen: Drawing;
  readonly shade: Drawing;
  readonly loose: Drawing;
  /** The triangles of every copy of every part. */
  readonly #whole: Uint32Array;
  readonly #places: Places;
  /** Which level of each part is in `seen` now, -1 for none. */
  readonly #now: Int8Array;
  readonly #eye: () => Eye | null;
  #stale = true;
  #quality: QualityName = 'high';

  constructor(name: string, parts: readonly PieceOptions[], material: SceneMaterial, book: Book, eye: () => Eye | null) {
    const places: Placed[] = parts.map(({ at }) => at);
    const second = parts.map(({ other }) => (other === undefined ? -1 : places.push(other.at) - 1));
    const whole = mergeStill(parts.flatMap(({ levels }) => levels.map(({ geometry }) => ({ geometry, slots: UNPAINTED }))), book);
    const total = whole.getAttribute('position').count;
    const joints = new Uint16Array(total * 4);
    const weights = new Uint8Array(total * 4);
    const simpler: { index: Uint32Array; to: number }[] = [];
    let [vertex, corner] = [0, 0];
    let extra = (whole.index as BufferAttribute).count;
    this.pieces = parts.map(({ name: part, at, levels, other, cut = false, painted = false }, i): Piece => {
      const from = vertex;
      const counts = other === undefined ? 1 : BENT;
      const spans: Piece['spans'][number][] = levels.map(({ geometry, error }, level) => {
        const { count } = geometry.getAttribute('position');
        const share = other?.share(level);
        for (let v = 0; v < count; v++) {
          const o = (vertex + v) * 4;
          joints[o] = i;
          joints[o + 1] = second[i] as number < 0 ? i : second[i] as number;
          const w = Math.round((share?.[v] ?? 0) * 255);
          weights[o] = 255 - w;
          weights[o + 1] = w;
        }
        vertex += count;
        const span = { from: corner, count: (geometry.index as BufferAttribute).count, error: error * counts };
        corner += span.count;
        return span;
      });
      const first = (levels[0] as { geometry: BufferGeometry }).geometry;
      if (first.boundingSphere === null) first.computeBoundingSphere();
      if (levels.length === 1 && !painted) {
        for (const { index, error } of coarser(first, cut)) {
          simpler.push({ index: index.map((v) => v + from), to: extra });
          spans.push({ from: extra, count: index.length, error: error * counts });
          extra += index.length;
        }
      }
      return { name: part, at, from, count: vertex - from, spans, ball: (first.boundingSphere as Sphere).clone(), box: other === undefined && at instanceof Object3D ? boxOf(first) : null, shown: true, loose: false, whole: false };
    });
    whole.setAttribute('skinIndex', new BufferAttribute(joints, 4));
    whole.setAttribute('skinWeight', new BufferAttribute(weights, 4, true));
    this.geometry = whole;
    const list = new Uint32Array(extra);
    list.set((whole.index as BufferAttribute).array);
    for (const { index, to } of simpler) list.set(index, to);
    this.#whole = list;
    this.#now = new Int8Array(parts.length).fill(-1);
    this.#eye = eye;
    this.#places = new Places(places);
    this.seen = new Drawing(name, whole, material, this.#places, () => this.#look());
    this.shade = new Drawing(`${name} shade`, whole, material, this.#places, null);
    this.loose = new Drawing(`${name} loose`, whole, material, this.#places, null);
    this.shade.layers.set(CASTS);
    this.loose.layers.enable(CASTS);
    this.loose.visible = false;
  }

  /** `car` takes what is on it, the scene what is off it. */
  join(car: Object3D, scene: Scene): void {
    car.add(this.shade, this.seen);
    scene.add(this.loose);
  }

  /** Runs once the scene knows where everything is, right before the places are copied. */
  set before(work: () => void) {
    this.#places.before = work;
  }

  set visible(on: boolean) {
    this.seen.visible = this.shade.visible = on;
  }

  show(piece: Piece, shown: boolean, loose: boolean): void {
    if (piece.shown === shown && piece.loose === loose) return;
    piece.shown = shown;
    piece.loose = loose;
    this.#stale = true;
  }

  /** Triangles in the picture right now. */
  get triangles(): number {
    return (this.seen.visible ? this.seen.geometry.drawRange.count : 0) / 3 + (this.loose.visible ? this.loose.geometry.drawRange.count : 0) / 3;
  }

  /** Works out which parts the camera sees. Only when that changes a new list goes to the graphics card. */
  #look(): void {
    const eye = this.#eye();
    let changed = this.#stale;
    if (eye !== null) {
      const { camera, height, quality } = eye;
      if (quality !== this.#quality) {
        this.#quality = quality;
        this.#stale = changed = true;
      }
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const pixels = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
      for (let i = 0; i < this.pieces.length; i++) {
        const level = levelOf(this.pieces[i] as Piece, this.#now[i] as number, pixels, eye);
        if (level === this.#now[i]) continue;
        this.#now[i] = level;
        changed = true;
      }
    } else if (changed) for (let i = 0; i < this.pieces.length; i++) this.#now[i] = (this.pieces[i] as Piece).shown ? 0 : -1;
    if (!changed) return;
    let count = 0;
    const list = this.seen.geometry.index as BufferAttribute;
    for (let i = 0; i < this.pieces.length; i++) {
      const level = this.#now[i] as number;
      const piece = this.pieces[i] as Piece;
      if (level >= 0 && !piece.loose) count = this.#copy(list, piece.spans[level] as { from: number; count: number }, count);
    }
    commit(this.seen, count);
    if (!this.#stale) return;
    this.#stale = false;
    let [shaded, off] = [0, 0];
    for (const piece of this.pieces) {
      if (!piece.shown) continue;
      if (piece.loose) off = this.#copy(this.loose.geometry.index as BufferAttribute, piece.spans[0] as { from: number; count: number }, off);
      else if (piece.ball.radius > NO_SHADE) shaded = this.#copy(this.shade.geometry.index as BufferAttribute, this.#shadowOf(piece), shaded);
    }
    commit(this.shade, shaded);
    commit(this.loose, off);
    this.loose.visible = off > 0;
  }

  /** The coarsest copy whose shadow nobody can tell from its own, and never the finest where there is another. */
  #shadowOf({ spans }: Piece): { from: number; count: number } {
    const most = SHADE_OFF[this.#quality];
    return spans.findLast(({ error }, level) => level > 1 && error <= most) ?? spans[Math.min(1, spans.length - 1)]!;
  }

  #copy(list: BufferAttribute, { from, count }: { from: number; count: number }, at: number): number {
    const to = list.array;
    for (let c = 0; c < count; c++) to[at + c] = this.#whole[from + c] as number;
    return at + count;
  }

  /** Says that vertices of a part have changed. */
  touch(piece: Piece, ...names: readonly string[]): void {
    for (const name of names) {
      const attribute = this.geometry.getAttribute(name) as BufferAttribute;
      attribute.addUpdateRange(piece.from * attribute.itemSize, piece.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of [this.seen, this.shade, this.loose]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    this.geometry.dispose();
    this.#places.dispose();
  }
}

const frustum = new Frustum();
const view = new Matrix4();
const ball = new Sphere();
const p = new Vector3();
/** Metres a part may stick out of its box: a hose swells, fur grows. */
const GROWS = 0.008;

function boxOf(geometry: BufferGeometry): Box3 {
  if (geometry.boundingBox === null) geometry.computeBoundingBox();
  return (geometry.boundingBox as Box3).clone().expandByScalar(GROWS);
}

/** Whether a box is wholly on the outer side of one of the planes of the view. `place` only turns and moves. */
function outside({ min, max }: Box3, { elements: m }: Matrix4, margin: number): boolean {
  for (const { normal: { x, y, z }, constant } of frustum.planes) {
    const a = (m[0] as number) * x + (m[1] as number) * y + (m[2] as number) * z;
    const b = (m[4] as number) * x + (m[5] as number) * y + (m[6] as number) * z;
    const c = (m[8] as number) * x + (m[9] as number) * y + (m[10] as number) * z;
    const d = (m[12] as number) * x + (m[13] as number) * y + (m[14] as number) * z + constant;
    if (a * (a > 0 ? max.x : min.x) + b * (b > 0 ? max.y : min.y) + c * (c > 0 ? max.z : min.z) + d < -margin) return true;
  }
  return false;
}

/** How far something is beside a box along one of its axes. */
function beside(m: readonly number[], axis: number, x: number, y: number, z: number, low: number, high: number): number {
  const along = (m[axis] as number) * x + (m[axis + 1] as number) * y + (m[axis + 2] as number) * z;
  return Math.max(low - along, 0, along - high);
}

/** A part with all the copies its model brought, as one shape in its own space: whoever bends it has to bend them all. */
export function copiesOf({ geometry }: Batch, { from, count, spans }: Piece): BufferGeometry {
  const all = new BufferGeometry();
  for (const [name, { array, itemSize, normalized }] of Object.entries(geometry.attributes) as [string, BufferAttribute][]) {
    all.setAttribute(name, new BufferAttribute(array.slice(from * itemSize, (from + count) * itemSize), itemSize, normalized));
  }
  const list = (geometry.index as BufferAttribute).array;
  all.setIndex(spans.flatMap((span) => Array.from(list.subarray(span.from, span.from + span.count), (corner) => corner - from)));
  return all;
}

/** Metres from a point to a box. */
function awayFrom(point: Vector3, { min, max }: Box3, { elements: m }: Matrix4): number {
  p.set(point.x - (m[12] as number), point.y - (m[13] as number), point.z - (m[14] as number));
  const { x, y, z } = p;
  p.set(beside(m, 0, x, y, z, min.x, max.x), beside(m, 4, x, y, z, min.y, max.y), beside(m, 8, x, y, z, min.z, max.z));
  return p.length();
}

function levelOf({ shown, loose, whole, ball: own, box, at, spans }: Piece, now: number, pixels: number, eye: Eye): number {
  if (!shown || loose) return -1;
  const { camera, quality, crowded } = eye;
  ball.copy(own).applyMatrix4(at.matrixWorld);
  const away = Math.max(camera.near, box === null ? camera.position.distanceTo(ball.center) - ball.radius : awayFrom(camera.position, box, at.matrixWorld));
  const perMetre = pixels / away;
  if (ball.radius * 2 * perMetre < SPECK[quality] * (now < 0 ? 1.2 : 1)) return -1;
  // Whoever is in the list stays a little longer, so nobody comes and goes at the edge.
  ball.radius += now < 0 ? MARGIN : MARGIN * 1.6;
  if (!frustum.intersectsSphere(ball)) return -1;
  ball.radius = own.radius + (now < 0 ? 0 : 0.01);
  if (eye.hides(ball)) return -1;
  // For small things the ball is good enough.
  if (box !== null && own.radius > 0.05 && (outside(box, at.matrixWorld, now < 0 ? MARGIN : MARGIN * 1.6) || eye.hidesBox(box, at.matrixWorld))) return -1;
  let level = 0;
  if (whole) return level;
  while (level < spans.length - 1 && (spans[level + 1] as { error: number }).error * perMetre <= PIXELS_OFF[quality] * crowded * (now > level ? 1.25 : 1)) level++;
  return level;
}

function commit(mesh: Drawing, count: number): void {
  const index = mesh.geometry.index as BufferAttribute;
  index.clearUpdateRanges();
  index.addUpdateRange(0, count);
  index.needsUpdate = true;
  mesh.geometry.setDrawRange(0, count);
}

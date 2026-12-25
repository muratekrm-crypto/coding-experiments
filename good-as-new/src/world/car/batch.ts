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
import type { QualityName } from '../render/quality.ts';
import { CASTS } from '../render/shadows.ts';
import type { SceneMaterial } from '../render/materials.ts';
import { coarser } from './coarse.ts';
import { atOnce, CORNERS } from './steps.ts';
import type { Steps } from './steps.ts';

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
/** How much more room a list of triangles gets than it needs just now. */
const SPARE = 1.15;

/** Something with a place in the world: the object of a part, or a bone worked out from two of them. */
export interface Placed { readonly matrixWorld: Matrix4 }

/** A part as its model has it. */
export interface Form {
  name: string;
  /** Best first, with how far each is off in metres. */
  levels: readonly { geometry: BufferGeometry; error: number }[];
  /** One slice of something longer. */
  cut?: boolean;
  /** Always as it is. Simpler copies only know shapes: of what is there for its colours they'd leave a patch, or nothing. */
  painted?: boolean;
  /** For what hangs on two things: how much each vertex of a copy belongs to the second, 0 to 1. */
  share?: (level: number) => Float32Array;
  /** It goes with something that bends. */
  rides?: boolean;
}

/** Where the vertices and triangles of a part are in its sheet. */
export interface Outline {
  readonly name: string;
  /** Vertices of all levels. */
  readonly from: number;
  readonly count: number;
  /** Triangles of each level. Those that are `own` have vertices of their own, the others use those of the finest. */
  readonly spans: readonly { from: number; count: number; error: number; own: boolean }[];
  readonly ball: Sphere;
  /** Null for what bends, and for what goes with it: then no box is true for long. */
  readonly box: Box3 | null;
}

/** The vertices and triangles of many parts, as their model has them. All cars have the same one, so nobody writes into it. */
export interface Sheet {
  readonly name: string;
  readonly outlines: readonly Outline[];
  /** Its index has the triangles of every copy of every part. */
  readonly geometry: BufferGeometry;
  /** Its parts may change their shape. */
  readonly soft: boolean;
}

/** One part of a batch. */
export interface Piece extends Outline {
  readonly at: Placed;
  shown: boolean;
  /** Off the car. */
  loose: boolean;
  /** Never simpler: something can be seen that its copies leave out. */
  whole: boolean;
}

/** What a part moves with, and the second thing it hangs on, if there is one. */
export interface Hung { at: Placed; other?: Placed }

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
    super(geometry, material);
    this.name = name;
    this.room(whole, 0);
    geometry.setDrawRange(0, 0);
    this.bind(places, new Matrix4());
    this.boundingSphere = new Sphere(new Vector3(), Infinity);
    this.frustumCulled = false;
    this.#choose = choose;
  }

  /** A list with room for so many corners. It grows with what is to be seen: all parts in all their copies never are. */
  room({ index: all }: BufferGeometry, corners: number): BufferAttribute {
    const { geometry } = this;
    if (geometry.index === null || geometry.index.count < corners) {
      const List = (all as BufferAttribute).array.constructor as Uint32ArrayConstructor;
      geometry.setIndex(new BufferAttribute(new List(Math.max(3, Math.ceil(corners * SPARE))), 1));
    }
    return geometry.index as BufferAttribute;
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

/** Puts parts on a sheet, one after the other. */
export function* sheetOf(name: string, forms: readonly Form[], soft = false): Steps<Sheet> {
  yield;
  const total = forms.reduce((sum, { levels }) => levels.reduce((all, { geometry }) => all + geometry.getAttribute('position').count, sum), 0);
  const whole = {
    position: new Float32Array(total * 3), normal: new Int8Array(total * 4), uv: new Float32Array(total * 2), mat: new Uint8Array(total * 4), mask: new Uint8Array(total * 4),
    skinIndex: new Uint16Array(total * 4), skinWeight: new Uint8Array(total * 4),
  };
  const lists: { from: number; index: ArrayLike<number> }[] = [];
  yield;
  const outlines: Outline[] = [];
  /** Forms that hang on two things have the second one of each behind all the first ones. */
  let second = forms.length;
  let [vertex, corner] = [0, 0];
  for (const [i, { name: part, levels, share, cut = false, painted = false, rides = false }] of forms.entries()) {
    const from = vertex;
    const counts = share === undefined ? 1 : BENT;
    const spans: Outline['spans'][number][] = [];
    const add = (index: ArrayLike<number>, first: number, error: number, own: boolean) => {
      spans.push({ from: corner, count: index.length, error: error * counts, own });
      lists.push({ from: first, index });
      corner += index.length;
    };
    const other = share === undefined ? i : second++;
    levels.forEach(({ geometry, error }, level) => {
      const { count } = geometry.getAttribute('position');
      for (const key of ['position', 'uv', 'mat', 'mask'] as const) whole[key].set(geometry.getAttribute(key).array, vertex * geometry.getAttribute(key).itemSize);
      evened(geometry.getAttribute('normal').array, whole.normal, vertex * 4);
      const shares = share?.(level);
      for (let v = 0, o = vertex * 4; v < count; v++, o += 4) {
        const w = shares === undefined ? 0 : Math.round((shares[v] as number) * 255);
        whole.skinIndex[o] = i;
        whole.skinIndex[o + 1] = other;
        whole.skinWeight[o] = 255 - w;
        whole.skinWeight[o + 1] = w;
      }
      add((geometry.index as BufferAttribute).array, vertex, error, true);
      vertex += count;
    });
    const first = (levels[0] as { geometry: BufferGeometry }).geometry;
    if (first.boundingSphere === null) first.computeBoundingSphere();
    if (levels.length === 1 && !painted) for (const { index, error } of coarser(first, cut)) add(index, from, error, false);
    outlines.push({ name: part, from, count: vertex - from, spans, ball: (first.boundingSphere as Sphere).clone(), box: share === undefined && !rides ? boxOf(first) : null });
    yield;
  }
  const index = total > 65535 ? new Uint32Array(corner) : new Uint16Array(corner);
  let to = 0;
  for (const { index: list, from } of lists) {
    for (let k = 0; k < list.length; k++) {
      index[to++] = (list[k] as number) + from;
      if (to % (8 * CORNERS) === 0) yield;
    }
  }
  const geometry = new BufferGeometry();
  for (const [key, array] of Object.entries(whole)) geometry.setAttribute(key, new BufferAttribute(array, array.length / total, BYTES_OF_ONE.has(key)));
  geometry.setIndex(new BufferAttribute(index, 1));
  yield;
  return { name, outlines, geometry, soft };
}
/** Attributes whose whole numbers stand for shares of one. */
const BYTES_OF_ONE: ReadonlySet<string> = new Set(['normal', 'mask', 'skinWeight']);

/** Ways that are one unit long. */
function evened(from: ArrayLike<number>, to: Int8Array, at: number): void {
  for (let i = 0; i < from.length; i += 4) {
    const [x, y, z] = [Math.max((from[i] as number) / 127, -1), Math.max((from[i + 1] as number) / 127, -1), Math.max((from[i + 2] as number) / 127, -1)];
    const one = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    to[at + i] = Math.round(x * one * 127);
    to[at + i + 1] = Math.round(y * one * 127);
    to[at + i + 2] = Math.round(z * one * 127);
  }
}

/** What each car has of its own: dirt, and where the corners are of what can change its shape. */
const OWN = ['mat', 'mask'] as const;

export class Batch {
  readonly sheet: Sheet;
  readonly pieces: readonly Piece[];
  /** The vertices as they are on this car. All that never changes is the sheet's. */
  readonly geometry = new BufferGeometry();
  readonly seen: Drawing;
  readonly shade: Drawing;
  readonly loose: Drawing;
  readonly #places: Places;
  /** Which level of each part is in `seen` now, -1 for none. */
  readonly #now: Int8Array;
  #eye: () => Eye | null = () => null;
  #stale = true;
  #quality: QualityName = 'high';

  /** `hung`: what each part of the sheet moves with on this car. */
  constructor(sheet: Sheet, hung: readonly Hung[], material: SceneMaterial) {
    this.sheet = sheet;
    const { geometry: whole, soft, name } = sheet;
    for (const [key, attribute] of Object.entries(whole.attributes) as [string, BufferAttribute][]) this.geometry.setAttribute(key, attribute);
    for (const key of soft ? [...OWN, 'position'] : OWN) this.geometry.setAttribute(key, (whole.getAttribute(key) as BufferAttribute).clone());
    this.geometry.setIndex(whole.index);
    this.pieces = sheet.outlines.map((outline, i) => ({ ...outline, at: (hung[i] as Hung).at, shown: true, loose: false, whole: false }));
    this.#now = new Int8Array(hung.length).fill(-1);
    this.#places = new Places([...hung.map(({ at }) => at), ...hung.flatMap(({ other }) => other ?? [])]);
    this.seen = new Drawing(name, this.geometry, material, this.#places, () => this.#look());
    this.shade = new Drawing(`${name} shade`, this.geometry, material, this.#places, null);
    this.loose = new Drawing(`${name} loose`, this.geometry, material, this.#places, null);
    this.shade.layers.set(CASTS);
    this.loose.layers.enable(CASTS);
    this.loose.visible = false;
  }

  /** `car` takes what is on it, the scene what is off it, and `eye` says who looks. */
  join(car: Object3D, scene: Scene, eye: () => Eye | null): void {
    this.#eye = eye;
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
    lists.seen.length = lists.shade.length = lists.loose.length = 0;
    for (let i = 0; i < this.pieces.length; i++) {
      const level = this.#now[i] as number;
      const piece = this.pieces[i] as Piece;
      if (level >= 0 && !piece.loose) lists.seen.push(piece.spans[level] as Span);
      if (!this.#stale || !piece.shown) continue;
      if (piece.loose) lists.loose.push(piece.spans[0] as Span);
      else if (piece.ball.radius > NO_SHADE) lists.shade.push(this.#shadowOf(piece));
    }
    this.#draw(this.seen, lists.seen);
    if (!this.#stale) return;
    this.#stale = false;
    this.#draw(this.shade, lists.shade);
    this.#draw(this.loose, lists.loose);
    this.loose.visible = lists.loose.length > 0;
  }

  /** The coarsest copy whose shadow nobody can tell from its own, and never the finest where there is another. */
  #shadowOf({ spans }: Piece): Span {
    const most = SHADE_OFF[this.#quality];
    return spans.findLast(({ error }, level) => level > 1 && error <= most) ?? spans[Math.min(1, spans.length - 1)]!;
  }

  /** From now on this mesh draws these triangles. */
  #draw(mesh: Drawing, spans: readonly Span[]): void {
    const { geometry } = this.sheet;
    let count = 0;
    for (const span of spans) count += span.count;
    const list = mesh.room(geometry, count);
    const [from, to] = [(geometry.index as BufferAttribute).array, list.array];
    let at = 0;
    for (const { from: first, count: many } of spans) for (let c = first; c < first + many; c++) to[at++] = from[c] as number;
    list.clearUpdateRanges();
    list.addUpdateRange(0, count);
    list.needsUpdate = true;
    mesh.geometry.setDrawRange(0, count);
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
    for (const { geometry } of [this.seen, this.shade, this.loose]) {
      // What a geometry still has when it goes, the graphics card forgets. Other cars go on using the sheet.
      for (const [key, attribute] of Object.entries(this.sheet.geometry.attributes)) if (geometry.getAttribute(key) === attribute) geometry.deleteAttribute(key);
      geometry.dispose();
    }
    for (const mesh of [this.seen, this.shade, this.loose]) mesh.removeFromParent();
    this.#places.dispose();
  }
}

type Span = Outline['spans'][number];
/** What is drawn, while it is being worked out. */
const lists = { seen: [] as Span[], shade: [] as Span[], loose: [] as Span[] };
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

/** A part with all the copies its model brought, as one shape: whoever bends it has to bend them all. */
export const copiesOf = (levels: Form['levels']): Sheet => atOnce(sheetOf('', [{ name: '', levels, painted: true }]));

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

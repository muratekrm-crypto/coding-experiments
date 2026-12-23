/**
 * Packs become things in the scene. A `Mould` holds what all copies of a pack share, a `Model` is
 * one copy with its own places, bones, colours and dirt:
 *
 *     const models = new Models(stage.materials, stage.book);
 *     const car = (await models.load('keklik_body')).make({ slots: { paint_a: 'cream' }, grime: { dust: 0.2 } });
 *     stage.join(car);
 *     car.find('door:bonnet').rotateOnAxis(axis, angle);
 *
 * The manual is in docs/rendering.md, "Models".
 */
import {
  Bone, Box3, BufferAttribute, BufferGeometry, Matrix4, Mesh, Object3D, Quaternion, Skeleton, SkinnedMesh, Sphere, Vector3,
} from 'three';
import type { PerspectiveCamera, Texture } from 'three';
import type { Book } from './book.ts';
import type { Grime, Materials, SceneMaterial } from './materials.ts';
import { mergeStill } from './merge.ts';
import type { StillPart } from './merge.ts';
import { parsePack } from './pack.ts';
import type { Pack, PackMesh, PackNode, Triple } from './pack.ts';
import { SLOTS } from './palette.ts';
import type { Colour, Slots } from './palette.ts';
import { loadFile } from './pictures.ts';
import type { QualityName } from './quality.ts';
import { ATTRIBUTES } from './vertex.ts';
import type { AttributeName } from './vertex.ts';

/** three.js has its own names for these two. */
const RENAMED: Partial<Record<AttributeName, string>> = { joints: 'skinIndex', weights: 'skinWeight' };

/** How many pixels a simpler copy may be off before the better one is taken. */
const PIXELS_OFF: Readonly<Record<QualityName, number>> = { low: 2.4, medium: 1.2, high: 0.7 };
/** A little more than that before it goes back, so nothing flickers at the border. */
const STAY = 1.25;

/** Slots that stay slots when parts are merged, so the whole can still be painted. */
const UNPAINTED = Object.fromEntries(SLOTS.map((slot) => [slot, slot as string as Colour])) as Slots;

/** The arrays of a pack as the graphics card gets them. Nothing is copied. */
export function geometryOf({ attributes, index, low, high }: PackMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  for (const [name, { size, normalized }] of Object.entries(ATTRIBUTES)) {
    const array = attributes[name as AttributeName];
    if (array !== undefined) geometry.setAttribute(RENAMED[name as AttributeName] ?? name, new BufferAttribute(array, size, normalized));
  }
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.boundingBox = new Box3(new Vector3(...low), new Vector3(...high));
  geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new Sphere());
  return geometry;
}

// ---- Loading ------------------------------------------------------------------------------------

/** All packs in use, each loaded once. */
export class Models {
  readonly #materials: Materials;
  readonly #book: Book;
  readonly #moulds = new Map<string, Promise<Mould>>();
  /** The sheet of stains and letters that nodes drawn as `decal` are cut from. */
  ink: Texture | null = null;

  constructor(materials: Materials, book: Book) {
    this.#materials = materials;
    this.#book = book;
  }

  /** `keklik_body` is `assets/packs/keklik_body.wasm`. */
  load(name: string): Promise<Mould> {
    let mould = this.#moulds.get(name);
    if (mould === undefined) {
      const path = `assets/packs/${name}.wasm`;
      mould = loadFile(path).then(async (file) => {
        try {
          return this.of(await parsePack(new Uint8Array(await file.arrayBuffer())));
        } catch (error) {
          throw new Error(`${path}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
        }
      });
      this.#moulds.set(name, mould);
      // A failed download may work the next time.
      mould.catch(() => this.#moulds.delete(name));
    }
    return mould;
  }

  /** A pack that is already there. */
  of(pack: Pack): Mould {
    return new Mould(pack, this.#materials, this.#book, () => this.ink);
  }

  /** Lets go of everything. Dispose the copies first. */
  async dispose(): Promise<void> {
    const moulds = [...this.#moulds.values()];
    this.#moulds.clear();
    for (const mould of await Promise.allSettled(moulds)) if (mould.status === 'fulfilled') mould.value.dispose();
  }
}

export interface ModelOptions {
  /** Colours of its own. Slots left out look as the pack says. */
  slots?: Slots;
  grime?: Grime;
}

/** A part that may be merged: `mergeStill` takes it as it is. */
export interface PackPart extends StillPart {
  pack: string;
  name: string;
  node: PackNode;
  mesh: PackMesh;
  matrix: Matrix4;
}

/** What all copies of a pack share: its geometry, and the materials of copies without wishes of their own. */
export class Mould {
  readonly pack: Pack;
  readonly plain: Dress;
  readonly #materials: Materials;
  readonly #book: Book;
  readonly #ink: () => Texture | null;
  readonly #geometries: (BufferGeometry | undefined)[] = [];

  constructor(pack: Pack, materials: Materials, book: Book, ink: () => Texture | null) {
    this.pack = pack;
    this.#materials = materials;
    this.#book = book;
    this.#ink = ink;
    this.plain = this.dress({});
  }

  get book(): Book {
    return this.#book;
  }

  dress({ slots, grime }: ModelOptions): Dress {
    return new Dress(this.#materials, { ...this.pack.slots, ...slots }, grime ?? {}, this.#ink);
  }

  make(options: ModelOptions = {}): Model {
    return new Model(this, options);
  }

  geometry(mesh: number): BufferGeometry {
    const made = this.#geometries[mesh];
    if (made !== undefined) return made;
    return this.#geometries[mesh] = geometryOf(this.mesh(mesh));
  }

  mesh(index: number): PackMesh {
    const mesh = this.pack.meshes[index];
    if (mesh === undefined) throw new Error(`The pack ${this.pack.name} has no mesh ${index}`);
    return mesh;
  }

  /** The mesh of a node and its simpler copies, best first, with how far each is off in metres. */
  levels(node: PackNode): Level[] {
    if (node.mesh === null) return [];
    return [{ mesh: node.mesh, error: 0 }, ...this.mesh(node.mesh).lods].map(({ mesh, error }) => {
      const geometry = this.geometry(mesh);
      if (node.draw === 'decal') {
        // Where in the sheet a point lies is what a pack knows as `uv1`.
        if (!geometry.hasAttribute('uv1')) throw new Error(`${node.name} is a decal without uv1`);
        geometry.setAttribute('ink', geometry.getAttribute('uv1'));
      }
      return { geometry, error };
    });
  }

  /** Where the nodes stand in the pack, in their order. */
  places(): Matrix4[] {
    const places: Matrix4[] = [];
    for (const { position, rotation, parent } of this.pack.nodes) {
      const own = new Matrix4().compose(new Vector3(...position), new Quaternion(...rotation), new Vector3(1, 1, 1));
      places.push(parent < 0 ? own : own.premultiply(places[parent] as Matrix4));
    }
    return places;
  }

  /**
   * Everything drawn by the `set` material, for merging. `wanted` is asked for every node with its
   * name and the names of what it hangs on, nearest first; `at` puts the whole pack somewhere.
   */
  still(wanted: (name: string, above: readonly string[]) => boolean = () => true, at = new Matrix4(), slots: Slots = {}): PackPart[] {
    const places = this.places();
    const above: string[][] = [];
    return this.pack.nodes.flatMap((node, i): PackPart[] => {
      above.push(node.parent < 0 ? [] : [(this.pack.nodes[node.parent] as PackNode).name, ...(above[node.parent] as string[])]);
      if (node.mesh === null || node.draw !== 'set' || !wanted(node.name, above[i] as string[])) return [];
      if (node.skin !== null) throw new Error(`${node.name} has bones and can't be merged`);
      return [{
        pack: this.pack.name, name: node.name, node, mesh: this.mesh(node.mesh), geometry: this.geometry(node.mesh),
        matrix: new Matrix4().multiplyMatrices(at, places[i] as Matrix4), slots: { ...this.pack.slots, ...slots },
      }];
    });
  }

  dispose(): void {
    this.plain.dispose();
    for (const geometry of this.#geometries) geometry?.dispose();
    this.#geometries.length = 0;
  }
}

/** The materials of a copy: one of each kind the pack asks for, made when it is first needed. */
class Dress {
  readonly #materials: Materials;
  readonly #ink: () => Texture | null;
  readonly #made = new Map<string, SceneMaterial>();
  slots: Slots;
  grime: Grime;

  constructor(materials: Materials, slots: Slots, grime: Grime, ink: () => Texture | null) {
    this.#materials = materials;
    this.#ink = ink;
    this.slots = slots;
    this.grime = grime;
  }

  /** The material for a node. What sort of glass or liquid it is, its properties say. */
  of({ name, draw, props }: PackNode): SceneMaterial {
    const { tint, clean, murk, stir, part, fading } = props as {
      tint?: number; clean?: number; murk?: number; stir?: number; part?: readonly [number, number, number, number]; fading?: number;
    };
    const key = draw === 'set' ? draw : JSON.stringify([draw, tint, clean, murk, stir, part, fading]);
    let material = this.#made.get(key);
    if (material !== undefined) return material;
    if (draw === 'set') material = this.#materials.set();
    else if (draw === 'glass') material = this.#materials.glass({ ...(tint !== undefined && { tint }), ...(clean !== undefined && { clean }) });
    else if (draw === 'liquid') material = this.#materials.liquid({ ...(murk !== undefined && { murk }), ...(stir !== undefined && { stir }) });
    else {
      const ink = this.#ink();
      if (ink === null) throw new Error(`${name} is a decal: give Models.ink its picture first`);
      material = this.#materials.decal({ ink, ...(part !== undefined && { part }), ...(fading !== undefined && { fading }) });
    }
    if (Object.keys(this.slots).length > 0) material.slots = this.slots;
    material.grime = this.grime;
    this.#made.set(key, material);
    return material;
  }

  paint(slots: Slots): void {
    this.slots = slots;
    for (const material of this.#made.values()) material.slots = slots;
  }

  soil(grime: Grime): void {
    this.grime = grime;
    for (const material of this.#made.values()) material.grime = grime;
  }

  dispose(): void {
    for (const material of this.#made.values()) material.dispose();
    this.#made.clear();
  }
}

// ---- One copy ---------------------------------------------------------------------------------

/** One of the copies of a mesh, from fine to coarse, and how far it is off in metres. */
interface Level {
  geometry: BufferGeometry;
  error: number;
}

/** What is drawn for a node, or for several that were bundled. */
interface Drawn {
  mesh: Mesh<BufferGeometry, SceneMaterial>;
  levels: Level[];
  level: number;
}

/** A part inside a bundle: where its corners are in the index of every level. */
interface Bundled {
  bundle: Bundle;
  spans: { from: number; count: number }[];
}

interface Bundle extends Drawn {
  /** The indices as merged, to put back what was taken out. */
  whole: ArrayLike<number>[];
}

/** Things that move by themselves, by their names or by what the pack says about them. */
const moves = ({ name, props }: PackNode): boolean =>
  /^(door|bone):/.test(name) || ['spins', 'swings', 'slide'].some((key) => key in props);

export class Model extends Object3D {
  readonly mould: Mould;
  #dress: Dress;
  readonly #nodes: Object3D[];
  readonly #byName = new Map<string, number>();
  readonly #drawn: (Drawn | null)[];
  readonly #bundled = new Map<number, Bundled>();
  readonly #bundles: Bundle[] = [];
  readonly #weights = new Map<string, number>();
  readonly #skeletons: Skeleton[] = [];

  constructor(mould: Mould, options: ModelOptions = {}) {
    super();
    this.mould = mould;
    this.#dress = options.slots === undefined && options.grime === undefined ? mould.plain : mould.dress(options);
    const { pack } = mould;
    this.name = pack.name;
    const bones = new Set(pack.skins.flatMap(({ joints }) => joints));

    this.#nodes = pack.nodes.map((node, i) => {
      const object = bones.has(i) ? new Bone() : new Object3D();
      object.name = node.name;
      object.position.set(...node.position);
      object.quaternion.set(...node.rotation);
      object.userData = { ...node.props };
      this.#byName.set(node.name, i);
      return object;
    });
    pack.nodes.forEach((node, i) => {
      const object = this.#nodes[i] as Object3D;
      (node.parent < 0 ? this : this.#nodes[node.parent] as Object3D).add(object);
      if (node.name.startsWith('dock:')) aimDock(object);
    });

    this.#drawn = pack.nodes.map((node, i): Drawn | null => {
      const levels = mould.levels(node);
      const first = levels[0];
      if (first === undefined) return null;
      const material = this.#dress.of(node);
      const mesh = node.skin === null ? new Mesh(first.geometry, material) : this.#skinned(node.skin, first.geometry, material);
      // The node stays an object of its own: a hidden mesh must not hide what hangs on it.
      (this.#nodes[i] as Object3D).add(mesh);
      return { mesh, levels, level: 0 };
    });
  }

  #skinned(skin: number, geometry: BufferGeometry, material: SceneMaterial): SkinnedMesh<BufferGeometry, SceneMaterial> {
    const { joints, inverse } = this.mould.pack.skins[skin] as Pack['skins'][number];
    const mesh = new SkinnedMesh(geometry, material);
    const skeleton = new Skeleton(joints.map((joint) => this.#nodes[joint] as Bone), joints.map((_, k) => new Matrix4().fromArray(inverse, k * 16)));
    this.#skeletons.push(skeleton);
    mesh.bind(skeleton, new Matrix4());
    // An arm that is stretched out leaves the ball round the bent one. Measuring it anew in every
    // step would cost more than now and then drawing something that is just out of the picture.
    mesh.boundingSphere = (geometry.boundingSphere as Sphere).clone();
    mesh.boundingSphere.radius = mesh.boundingSphere.radius * 1.6 + 0.1;
    return mesh;
  }

  /** One more like this one, in its first pose. */
  another(options: ModelOptions = this.#dress === this.mould.plain ? {} : { slots: this.slots, grime: this.grime }): Model {
    return this.mould.make(options);
  }

  // ---- What is in it

  #index(name: string): number {
    const index = this.#byName.get(name);
    if (index === undefined) throw new Error(`There is no "${name}" in ${this.name}`);
    return index;
  }

  has(name: string): boolean {
    return this.#byName.has(name);
  }

  /** The object that stands for a node. Throws if there is none. */
  find(name: string): Object3D {
    return this.#nodes[this.#index(name)] as Object3D;
  }

  /** What the pack says about a node. */
  props(name: string): PackNode['props'] {
    return (this.mould.pack.nodes[this.#index(name)] as PackNode).props;
  }

  /** The name of the node that something in this model belongs to, for what a pointer hit. */
  nameOf(object: Object3D): string | null {
    for (let o: Object3D | null = object; o !== null && o !== this; o = o.parent) if (this.#nodes.includes(o)) return o.name;
    return null;
  }

  /** The mesh drawn for a node by itself. */
  meshOf(name: string): Mesh<BufferGeometry, SceneMaterial> | null {
    return this.#drawn[this.#index(name)]?.mesh ?? null;
  }

  // ---- Colours and dirt

  #ownDress(): Dress {
    if (this.#dress === this.mould.plain) {
      const { slots, grime } = this.#dress;
      this.#wear(this.mould.dress({ slots, grime }));
    }
    return this.#dress;
  }

  #wear(dress: Dress): void {
    this.#dress = dress;
    this.mould.pack.nodes.forEach((node, i) => {
      const drawn = this.#drawn[i];
      if (drawn !== null && drawn !== undefined) drawn.mesh.material = dress.of(node);
      const bundle = this.#bundled.get(i)?.bundle;
      if (bundle !== undefined) bundle.mesh.material = dress.of(node);
    });
  }

  get slots(): Slots {
    return this.#dress.slots;
  }

  /** Paints this copy. Slots left out look as the pack says. */
  set slots(slots: Slots) {
    this.#ownDress().paint({ ...this.mould.pack.slots, ...slots });
  }

  get grime(): Grime {
    return this.#dress.grime;
  }

  set grime(grime: Grime) {
    this.#ownDress().soil(grime);
  }

  // ---- Bones

  get poses(): string[] {
    return [...this.mould.pack.poses.keys()];
  }

  /**
   * How much of a pose there is, 0 to 1. Several add up, each as its difference to how the pack was
   * modelled: `calm` goes over to `doubting` with weights that sum to 1, and `blink` comes on top.
   */
  pose(name: string, weight = 1): void {
    if (!this.mould.pack.poses.has(name)) throw new Error(`${this.name} has no pose "${name}", only ${this.poses.join(', ')}`);
    if ((this.#weights.get(name) ?? 0) === weight) return;
    this.#weights.set(name, weight);
    const { nodes, poses } = this.mould.pack;
    // Only bones of this pose can have changed; the others keep what the game did to them.
    for (const index of (poses.get(name) as ReadonlyMap<number, unknown>).keys()) {
      const base = new Quaternion(...(nodes[index] as PackNode).rotation);
      const back = base.clone().invert();
      const sum = new Vector3();
      const turn = new Quaternion();
      for (const [other, share] of this.#weights) {
        const goal = poses.get(other)?.get(index);
        if (goal !== undefined && share !== 0) sum.addScaledVector(bend(turn.copy(back).multiply(new Quaternion(...goal))), share);
      }
      const angle = sum.length();
      if (angle > 1e-9) base.multiply(turn.setFromAxisAngle(sum.divideScalar(angle), angle));
      (this.#nodes[index] as Object3D).quaternion.copy(base);
    }
  }

  // ---- Fewer calls

  /**
   * Draws everything that never moves against each other as one mesh: an engine bay of two hundred
   * parts costs a handful of calls. Doors, bones and whatever spins, swings or slides stay apart,
   * and so do the nodes in `apart`, each with what hangs on it. The parts stay in the tree and can
   * be hit; `free` takes one out again.
   */
  bundle(apart: readonly string[] = []): void {
    if (this.#bundles.length > 0) throw new Error(`${this.name} is bundled already`);
    const { pack } = this.mould;
    const alone = new Set(apart.map((name) => this.#index(name)));
    const places = this.mould.places();
    const anchors: number[] = [];
    const groups = new Map<number, number[]>();
    pack.nodes.forEach((node, i) => {
      const anchor = alone.has(i) || moves(node) ? i : node.parent < 0 ? -1 : anchors[node.parent] as number;
      anchors.push(anchor);
      if (node.mesh === null || node.skin !== null || node.draw !== 'set') return;
      groups.set(anchor, [...(groups.get(anchor) ?? []), i]);
    });
    for (const [anchor, members] of groups) {
      if (members.length < 2) continue;
      const back = anchor < 0 ? new Matrix4() : (places[anchor] as Matrix4).clone().invert();
      const parts = members.map((i) => ({ levels: (this.#drawn[i] as Drawn).levels, matrix: back.clone().multiply(places[i] as Matrix4) }));
      const depth = Math.max(...parts.map(({ levels }) => levels.length));
      const levels = Array.from({ length: depth }, (_, k) => {
        const chosen = parts.map(({ levels, matrix }) => ({ ...(levels[Math.min(k, levels.length - 1)] as Level), matrix, slots: UNPAINTED }));
        return { geometry: mergeStill(chosen, this.mould.book), error: Math.max(...chosen.map(({ error }) => error)), counts: chosen.map(({ geometry }) => (geometry.index as BufferAttribute).count) };
      });
      const node = pack.nodes[members[0] as number] as PackNode;
      const mesh = new Mesh((levels[0] as Level).geometry, this.#dress.of(node));
      mesh.name = `${this.name} bundle`;
      mesh.raycast = () => {}; // The parts answer for themselves.
      mesh.layers.mask = (this.#drawn[members[0] as number] as Drawn).mesh.layers.mask;
      const bundle: Bundle = { mesh, levels, level: 0, whole: levels.map(({ geometry }) => (geometry.index as BufferAttribute).array.slice()) };
      this.#bundles.push(bundle);
      (anchor < 0 ? this : this.#nodes[anchor] as Object3D).add(mesh);
      const from = levels.map(() => 0);
      members.forEach((i, m) => {
        const spans = levels.map(({ counts }, k) => {
          const span = { from: from[k] as number, count: counts[m] as number };
          from[k] = span.from + span.count;
          return span;
        });
        this.#bundled.set(i, { bundle, spans });
        (this.#drawn[i] as Drawn).mesh.visible = false;
      });
    }
  }

  /** Draws a part and all that hangs on it by itself again, to be moved or taken away. */
  free(name: string): Object3D {
    return this.#release(name, true);
  }

  /** Puts it back into its bundle. It has to stand where it stood. */
  settle(name: string): void {
    this.#release(name, false);
  }

  #release(name: string, free: boolean): Object3D {
    const object = this.find(name);
    this.#nodes.forEach((node, i) => {
      const bundled = this.#bundled.get(i);
      if (bundled === undefined || !hangsOn(node, object)) return;
      const { bundle: { levels, whole }, spans } = bundled;
      (this.#drawn[i] as Drawn).mesh.visible = free;
      spans.forEach(({ from, count }, k) => {
        const index = (levels[k] as Level).geometry.index as BufferAttribute;
        // Triangles with three equal corners draw nothing, and nothing else has to move up.
        for (let c = from; c < from + count; c++) index.array[c] = free ? 0 : (whole[k] as ArrayLike<number>)[c] as number;
        index.addUpdateRange(from, count);
        index.needsUpdate = true;
      });
    });
    return object;
  }

  // ---- Detail

  /** Chooses simpler copies for what is far away. `height` is the picture's, in pixels. Call it after the camera moved. */
  refine(camera: PerspectiveCamera, height: number, quality: QualityName): void {
    const allowed = PIXELS_OFF[quality];
    const pixels = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const ball = new Sphere();
    for (const drawn of [...this.#drawn, ...this.#bundles]) {
      if (drawn === null || drawn.levels.length < 2) continue;
      const { mesh, levels } = drawn;
      const bounds = (levels[0] as Level).geometry.boundingSphere;
      if (bounds === null) continue;
      ball.copy(bounds).applyMatrix4(mesh.matrixWorld);
      const perMetre = pixels / Math.max(camera.position.distanceTo(ball.center) - ball.radius, camera.near);
      const fits = (level: number, limit: number) => ((levels[level] as Level).error * perMetre) <= limit;
      let level = drawn.level;
      while (level > 0 && !fits(level, allowed * STAY)) level--;
      while (level < levels.length - 1 && fits(level + 1, allowed)) level++;
      drawn.level = level;
      mesh.geometry = (levels[level] as Level).geometry;
    }
  }

  get triangles(): number {
    return [...this.#drawn, ...this.#bundles].reduce((sum, drawn) => (
      sum + (drawn?.mesh.visible === true ? (drawn.mesh.geometry.index as BufferAttribute).count / 3 : 0)), 0);
  }

  /** Lets go of what only this copy has. The pack stays for others. */
  override dispose(): void {
    super.dispose();
    this.removeFromParent();
    if (this.#dress !== this.mould.plain) this.#dress.dispose();
    for (const { levels } of this.#bundles) for (const { geometry } of levels) geometry.dispose();
    for (const skeleton of this.#skeletons) skeleton.dispose();
  }
}

const hangsOn = (object: Object3D, above: Object3D): boolean => {
  for (let o: Object3D | null = object; o !== null; o = o.parent) if (o === above) return true;
  return false;
};

/** A turn as axis times angle, the short way round. Such vectors can be weighted and added. */
function bend(q: Quaternion): Vector3 {
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const sine = Math.hypot(q.x, q.y, q.z);
  const share = sine < 1e-9 ? 2 : (2 * Math.atan2(sine, q.w)) / sine;
  return new Vector3(q.x, q.y, q.z).multiplyScalar(share);
}

/** Packs say how far away the target of a dock is, `docksOf` wants to know where. */
function aimDock(dock: Object3D): void {
  const { distance, ...rest } = dock.userData as { distance?: number };
  if (distance === undefined) return;
  dock.userData = { ...rest, target: new Vector3(0, 0, -distance).applyQuaternion(dock.quaternion).add(dock.position).toArray() };
}

/** Walls are drawn as one picture from the front, so where a point stands in the world says it all. */
function fromTheFront(geometry: BufferGeometry, matrix: Matrix4, flat: readonly number[]): BufferAttribute {
  const [ax, ay, az, a, bx, by, bz, b] = flat as readonly [number, number, number, number, number, number, number, number];
  const position = geometry.getAttribute('position');
  const uv1 = new Float32Array(position.count * 2);
  const v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(matrix);
    uv1.set([v.x * ax + v.y * ay + v.z * az + a, v.x * bx + v.y * by + v.z * bz + b], i * 2);
  }
  return new BufferAttribute(uv1, 2);
}

// ---- Lightmaps ------------------------------------------------------------------------------------

/**
 * Where still parts lie in their lightmap: the file `<name>-seams.wasm` beside it, written by
 * `assets-src/lib/light.py`. It is a pack whose meshes only say which point of the real one each of
 * theirs is, because a point on a seam lies in two places of the lightmap.
 */
export class Seams {
  readonly name: string;
  readonly #seams: Pack;

  constructor(name: string, seams: Pack) {
    this.name = name;
    this.#seams = seams;
  }

  static async load(folder: string, name: string): Promise<Seams> {
    const file = await loadFile(`${folder}${name}-seams.wasm`);
    return new Seams(name, await parsePack(new Uint8Array(await file.arrayBuffer())));
  }

  /** Gives parts that have a place in the lightmap their `uv1`. The rest takes its light from the volume. */
  sort(parts: readonly PackPart[]): { lit: PackPart[]; rest: PackPart[] } {
    const lit: PackPart[] = [];
    const rest: PackPart[] = [];
    for (const part of parts) {
      const seam = this.#find(part);
      if (seam === undefined) rest.push(part);
      else lit.push({ ...part, geometry: this.#lit(part, seam) });
    }
    return { lit, rest };
  }

  /** The same thing may stand somewhere else as well, where no light was baked for it. */
  #find({ pack, name, mesh, matrix }: PackPart): PackNode | undefined {
    const at = new Vector3().setFromMatrixPosition(matrix);
    const seam = this.#seams.nodes.find((node) => node.name === `${pack}/${name}` && at.distanceTo(new Vector3(...node.position)) < 2e-3);
    if (seam === undefined) return undefined;
    const { points, triangles, span } = seam.props as { points: number; triangles: number; span: Triple };
    if (points !== mesh.points || triangles !== mesh.triangles || span.some((size, i) => Math.abs(mesh.high[i]! - mesh.low[i]! - size) > 1e-3)) {
      throw new Error(`The light of ${this.name} was baked before ${pack} got another ${name}. Run: python assets-src/light/${this.name}.py`);
    }
    return seam;
  }

  /** Gives something flat that lies on a lit wall or floor, such as a stain, its part of the lightmap. */
  drawOn(part: PackPart, geometry: BufferGeometry): BufferGeometry {
    const { flat } = (this.#find(part)?.props ?? {}) as { flat?: readonly number[] };
    if (flat === undefined) throw new Error(`${part.name} is no flat part of the light of ${this.name}`);
    return geometry.setAttribute('uv1', fromTheFront(geometry, new Matrix4(), flat));
  }

  #lit({ geometry, matrix }: PackPart, seam: PackNode): BufferGeometry {
    const lit = new BufferGeometry();
    const { flat } = seam.props as { flat?: readonly number[] };
    if (flat !== undefined) {
      for (const [name, attribute] of Object.entries(geometry.attributes)) lit.setAttribute(name, attribute);
      return lit.setAttribute('uv1', fromTheFront(geometry, matrix, flat)).setIndex(geometry.index);
    }
    const { attributes, index, points } = this.#seams.meshes[seam.mesh as number] as PackMesh;
    for (const [name, from] of Object.entries(geometry.attributes)) {
      const { array, itemSize, normalized } = from as BufferAttribute;
      const to = new (array.constructor as Float32ArrayConstructor)(points * itemSize);
      for (let i = 0; i < points; i++) {
        const source = attributes.position[i * 3]! * itemSize;
        to.set(array.subarray(source, source + itemSize), i * itemSize);
      }
      lit.setAttribute(name, new BufferAttribute(to, itemSize, normalized));
    }
    lit.setAttribute('uv1', new BufferAttribute(attributes.uv1 as Uint16Array, 2, true));
    return lit.setIndex(new BufferAttribute(index, 1));
  }
}

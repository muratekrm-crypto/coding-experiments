/**
 * Many different things in one draw call each for what is solid, for glass and for their shadows. Before every picture
 * the batch lists what the camera sees, nearest first, and in which version. Solids use it, and people do.
 */
import { Frustum, Matrix4, Vector3, type Camera, type IUniform, type Scene } from 'three';
import type { Materials, Variant } from '../material/materials';
import { SPLIT } from '../material/split';
import type { Pass, PassHook } from '../passes';
import { DrawList } from './drawlist';
import { createInstances } from './instances';
import type { Lod, Shape, Shapes } from './shapes';

export interface Batch {
  /** A new thing of this shape. Nothing is known about it yet: set its place, inks and look. */
  add(shape: Shape): number;
  remove(id: number): void;
  setPlace(id: number, matrix: Matrix4): void;
  /** Numbers of inks for the colour slots 1 to 3, −1 for the material's own. `pattern` is the number of a material, 0 for none. */
  setInks(id: number, first: number, second: number, third: number, pattern: number): void;
  /** `layer` is the row of a person in the texture of joints. */
  setLook(id: number, highlight: number, glow: number, openness: number, layer: number): void;
  show(id: number, isShown: boolean): void;
  /** Still there for the sun, but not for the eye: a head that one looks out of. */
  setSeen(id: number, isSeen: boolean): void;
  /** Small things need not stop the sun. */
  setShadow(id: number, stopsSun: boolean): void;
  /** Things that exist. */
  readonly count: number;
  dispose(): void;
}

export interface BatchOptions {
  name: string;
  shapes: Shapes;
  materials: Materials;
  world: Scene;
  casters: Scene;
  /** Calls the batch before every pass, until it is disposed of. */
  passes: Set<PassHook>;
  /** Who has something to outline. The batch adds itself while one of its things is highlighted. */
  marks: Set<unknown>;
  /** False for whoever walks about: the small picture that polished things mirror is taken only now and then. */
  mirrored?: boolean;
  /** What else the shader needs to know: { skinned: true } for people. */
  variant?: Variant;
  uniforms?: Record<string, IUniform>;
}

const SHOWN = 1;
const SHADOW = 2;
const UNSEEN = 4;
/** Beyond this many times its radius a thing is drawn in its light version, but never nearer than NEVER_NEARER metres. */
const FAR = 8;
const NEVER_NEARER = 2.2;

export function createBatch({ name, shapes, materials, world, casters, passes, marks, mirrored = true, variant = {}, uniforms }: BatchOptions): Batch {
  const instances = createInstances(`${name} rows`);
  /** All by the number of the thing. */
  const shapeOf: (Shape | undefined)[] = [];
  let spheres = new Float32Array(256 * 4);
  let far = new Float32Array(256);
  let flags = new Uint8Array(256);
  let version = new Uint8Array(256);
  /** Numbers of all things, roughly in the order of their distance: kept from picture to picture, so that sorting is quick. */
  const order: number[] = [];
  /** What the camera sees of them right now. */
  const seen: number[] = [];
  const marked = new Set<number>();
  function mark(id: number, isMarked: boolean): void {
    if (isMarked) marked.add(id);
    else marked.delete(id);
    if (marked.size > 0) marks.add(marked);
    else marks.delete(marked);
  }

  const material = (more: Variant) => materials.get({ batched: true, ...variant, ...more }, uniforms);
  const list = (what: string, more: Variant) => new DrawList(`${name} ${what}`, material(more), () => instances.texture);
  const lists = {
    solid: list('solid', {}),
    glass: list('glass', { glass: true }),
    /** Glass leaves the mark for the outline as it is, so marked things with glass are drawn once more, for the mark alone. */
    mark: list('mark', { mark: true }),
    shadow: list('shadow', { depth: true }),
  };
  lists.glass.renderOrder = 200;
  lists.mark.renderOrder = 210;
  world.add(lists.solid, lists.glass, lists.mark);
  casters.add(lists.shadow);

  const frustum = new Frustum();
  const matrix = new Matrix4();
  const place = new Vector3();

  const hook: PassHook = (camera, pass, detail) => {
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    if (pass === 'eye' || pass === 'mirror') listVisible(camera, pass, detail);
    else listShadows(pass);
  };
  passes.add(hook);

  function isInView(id: number): boolean {
    const at = id * 4;
    const [x, y, z, radius] = [spheres[at] as number, spheres[at + 1] as number, spheres[at + 2] as number, spheres[at + 3] as number];
    for (const { normal, constant } of frustum.planes) if (normal.x * x + normal.y * y + normal.z * z + constant < -radius) return false;
    return true;
  }

  function listVisible(camera: Camera, pass: Pass, detail: number): void {
    if (pass === 'eye') {
      place.setFromMatrixPosition(camera.matrixWorld);
      sortByDistance();
    }
    const { solid, glass, mark: marking } = lists;
    solid.begin();
    glass.begin();
    marking.begin();
    seen.length = 0;
    for (const id of order) {
      if (((flags[id] as number) & (SHOWN | UNSEEN)) !== SHOWN || (pass === 'mirror' && !mirrored) || !isInView(id)) continue;
      const { lods, hasGlass } = shapeOf[id] as Shape;
      if (pass === 'eye') version[id] = chooseVersion(id, lods.length - 1, detail);
      solid.push(id, (lods[pass === 'eye' ? (version[id] as number) : lods.length - 1] as Lod).solid);
      if (hasGlass) seen.push(id);
    }
    // Glass from the back to the front.
    for (let i = seen.length - 1; i >= 0; i--) {
      const id = seen[i] as number;
      const { lods } = shapeOf[id] as Shape;
      const range = (lods[pass === 'eye' ? (version[id] as number) : lods.length - 1] as Lod).glass;
      if (range.count === 0) continue;
      glass.push(id, range);
      if (pass === 'eye' && marked.has(id)) marking.push(id, range);
    }
    solid.end(shapes);
    glass.end(shapes);
    marking.end(shapes);
  }

  /** A little room between the switch out and the switch back, so that nothing flickers between its versions. */
  function chooseVersion(id: number, last: number, detail: number): number {
    if (last === 0) return 0;
    const limit = Math.max(NEVER_NEARER, FAR * (spheres[id * 4 + 3] as number)) * detail * (version[id] === last ? 0.94 : 1.06);
    return (far[id] as number) < limit * limit ? 0 : last;
  }

  function listShadows(pass: Pass): void {
    const { shadow } = lists;
    shadow.begin();
    for (const id of order) {
      if (((flags[id] as number) & (SHOWN | SHADOW)) !== (SHOWN | SHADOW) || !isInView(id)) continue;
      const [z, radius] = [spheres[id * 4 + 2] as number, spheres[id * 4 + 3] as number];
      if (pass === 'inside' ? z - radius > SPLIT : z + radius < SPLIT) continue;
      shadow.push(id, ((shapeOf[id] as Shape).lods.at(-1) as Lod).solid);
    }
    shadow.end(shapes);
  }

  function sortByDistance(): void {
    for (const id of order) {
      const at = id * 4;
      far[id] = ((spheres[at] as number) - place.x) ** 2 + ((spheres[at + 1] as number) - place.y) ** 2 + ((spheres[at + 2] as number) - place.z) ** 2;
    }
    for (let i = 1; i < order.length; i++) {
      const id = order[i] as number;
      const key = far[id] as number;
      let j = i - 1;
      for (; j >= 0 && (far[order[j] as number] as number) > key; j--) order[j + 1] = order[j] as number;
      order[j + 1] = id;
    }
  }

  function makeRoom(id: number): void {
    if (id < flags.length) return;
    const size = flags.length * 2;
    const [oldSpheres, oldFar, oldFlags, oldVersion] = [spheres, far, flags, version];
    (spheres = new Float32Array(size * 4)).set(oldSpheres);
    (far = new Float32Array(size)).set(oldFar);
    (flags = new Uint8Array(size)).set(oldFlags);
    (version = new Uint8Array(size)).set(oldVersion);
  }

  return {
    add(shape) {
      const id = instances.take();
      makeRoom(id);
      shapeOf[id] = shape;
      flags[id] = SHOWN | SHADOW;
      version[id] = 0;
      order.push(id);
      return id;
    },
    remove(id) {
      if (!shapeOf[id]) return;
      shapeOf[id] = undefined;
      flags[id] = 0;
      mark(id, false);
      order.splice(order.indexOf(id), 1);
      instances.give(id);
    },
    setPlace(id, to) {
      instances.setPlace(id, to);
      const { middle, radius } = shapeOf[id] as Shape;
      place.copy(middle).applyMatrix4(to).toArray(spheres, id * 4);
      spheres[id * 4 + 3] = radius * to.getMaxScaleOnAxis();
    },
    setInks: instances.setInks,
    setLook(id, highlight, glow, openness, layer) {
      instances.setLook(id, highlight, glow, openness, layer);
      mark(id, highlight > 0);
    },
    show(id, isShown) {
      flags[id] = isShown ? (flags[id] as number) | SHOWN : (flags[id] as number) & ~SHOWN;
    },
    setSeen(id, isSeen) {
      flags[id] = isSeen ? (flags[id] as number) & ~UNSEEN : (flags[id] as number) | UNSEEN;
    },
    setShadow(id, stopsSun) {
      flags[id] = stopsSun ? (flags[id] as number) | SHADOW : (flags[id] as number) & ~SHADOW;
    },
    get count() {
      return order.length;
    },
    dispose() {
      passes.delete(hook);
      marks.delete(marked);
      for (const one of Object.values(lists)) {
        // Materials with uniforms of their own were made for this batch.
        if (uniforms) one.material.dispose();
        one.free();
      }
      instances.dispose();
    },
  };
}

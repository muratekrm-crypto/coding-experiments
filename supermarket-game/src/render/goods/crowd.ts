/**
 * Draws all goods: one shape many times in one draw call. Units that stand together and show the same product are a
 * bunch: a slot, a carton, a thing in a hand. The camera sees bunches or does not, from near or from afar, and only
 * then, or when something in a bunch has changed, are rows written anew.
 */
import { Frustum, Matrix4, Vector3, type Camera, type RawShaderMaterial, type Scene } from 'three';
import type { ProductId } from '../../data/types';
import type { Materials } from '../material/materials';
import type { PassHook } from '../passes';
import { IN_HAND } from '../finish';
import { changeRows, createCopies, createRows, IN_THE_OPEN, type Copies, type Rows } from '../solids/copies';
import type { Lod, Shapes } from '../solids/shapes';
import { ROOM, type Closeups } from './closeup';
import type { Shades } from './shades';

/** What of a product never changes, or only when its label arrives. */
export interface Dress {
  shape: string;
  /** Numbers of the inks of colour slots 1 to 3 and of a pattern. */
  inks: readonly [number, number, number, number];
  layer: number;
}

const FIELDS = { iPlace: 4, iTurn: 4, iInks: 4, iLook: 4, iShelf: 4, iBody: 2 } as const satisfies Record<keyof Rows, number>;
type Field = keyof typeof FIELDS;
const NAMES = Object.keys(FIELDS) as Field[];
type Lists = Record<Field, Float32Array | Int16Array>;

/** A stretch of rows, ready to be copied. */
interface Part {
  lists: Lists;
  count: number;
}

/** How a bunch is seen. */
const HIDDEN = 0;
const AFAR = 1;
const MIDDLE = 2;
const NEAR = 3;

export interface Limits {
  /** Metres from the eye up to which the good version is drawn, for something with a radius of a decimetre. */
  near: number;
  /** Metres up to which one sees between two tins what stands behind them. */
  between: number;
  /** Metres to the nearest point of a bunch up to which its first row shows labels of double size, and up to which they are printed. */
  close: number;
  ask: number;
}
/**
 * Measured at 1920 × 1080 with `node tests/goods/browser.mjs switch`: beyond this nobody sees the versions change. Up to
 * `close` a label has fewer pixels than the screen, on a large one. It is asked for from `ask` on.
 */
export const LIMITS: Limits = { near: 3.8, between: 3.8, close: 0.9, ask: 1.8 };

export class Bunch {
  readonly product: ProductId;
  /** Metres of its bounding sphere, set with bounds(). */
  x = 0;
  y = 0;
  z = 0;
  radius = 0;
  count = 0;
  /** Dark places around it: twelve numbers each, see shades.ts. */
  shades = new Float32Array(0);
  /** For the crowd alone. */
  state = HIDDEN;
  /** Layer of its label of double size while that is shown, else −1. */
  close = -1;
  far = 0;
  hasChanged = true;
  isShown = true;
  dress: Dress;
  shapeRadius = 0.1;
  isMarked = false;
  parts: { open: Part; rest: Part; always: Part; all: Part };
  private room = 0;
  private lists: Lists;
  private open = 0;
  private always = 0;
  private front: { x: number; z: number; at: number } | null = null;

  constructor(product: ProductId, dress: Dress) {
    this.product = product;
    this.dress = dress;
    this.lists = createLists(0);
    const none: Part = { lists: this.lists, count: 0 };
    this.parts = { open: none, rest: none, always: none, all: none };
  }

  /** How many there are; the first `open` are worth the good version, the ones after `always` are only seen from near. */
  resize(count: number, open = count, always = count): void {
    if (count > this.room) {
      this.room = Math.max(count, this.room * 2);
      const lists = createLists(this.room);
      for (const name of NAMES) lists[name].set(this.lists[name]);
      this.lists = lists;
    } else if (count === this.count && open === this.open && always === this.always) return;
    this.count = count;
    this.open = open;
    this.always = always;
    const part = (from: number, to: number): Part => ({
      count: to - from,
      lists: Object.fromEntries(NAMES.map((name) => [name, this.lists[name].subarray(from * FIELDS[name], to * FIELDS[name])])) as Lists,
    });
    this.parts = { open: part(0, open), rest: part(open, count), always: part(0, always), all: part(0, count) };
    this.hasChanged = true;
  }

  place(i: number, x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number): void {
    const { iPlace, iTurn } = this.lists;
    i *= 4;
    iPlace[i] = x;
    iPlace[i + 1] = y;
    iPlace[i + 2] = z;
    iPlace[i + 3] = 1;
    iTurn[i] = qx;
    iTurn[i + 1] = qy;
    iTurn[i + 2] = qz;
    iTurn[i + 3] = qw;
    this.hasChanged = true;
  }

  /** The same numbers as Rows.iShelf and the first of Rows.iBody. */
  shelf(i: number, depth: number, ceiling: number, cover: number, beside: number, reach: number): void {
    const { iShelf, iBody } = this.lists;
    iBody[i * 2] = reach;
    i *= 4;
    iShelf[i] = depth;
    iShelf[i + 1] = ceiling;
    iShelf[i + 2] = cover;
    iShelf[i + 3] = beside;
    this.hasChanged = true;
  }

  /** Nothing around it. */
  free(i: number): void {
    const [depth, ceiling, cover, beside] = IN_THE_OPEN;
    this.shelf(i, depth, ceiling, cover, beside, 0.5);
  }

  size(i: number, size: number, give: number): void {
    this.lists.iPlace[i * 4 + 3] = size;
    this.lists.iBody[i * 2 + 1] = give;
    this.hasChanged = true;
  }

  openness(i: number, openness: number): void {
    this.lists.iLook[i * 4 + 2] = openness;
    this.hasChanged = true;
  }

  /** The outline around the first `count` of them, starting with `from`. */
  mark(from: number, count: number): void {
    const { iLook } = this.lists;
    for (let i = 0; i * 4 < iLook.length; i++) iLook[i * 4] = i >= from && i < from + count ? 1 : 0;
    this.isMarked = count > 0;
    this.hasChanged = true;
  }

  /** In a hand of the player they cover the outline of what is behind them and get none, as the hand does. */
  hold(): void {
    const { iLook } = this.lists;
    for (let i = 0; i < iLook.length; i += 4) iLook[i] = IN_HAND;
    this.hasChanged = true;
  }

  bounds(x: number, y: number, z: number, radius: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.radius = radius;
  }

  /** Goods in a shelf are only seen from the side it is open to: the point and direction of its front edge. */
  openTo(x: number, z: number, atX: number, atZ: number): void {
    this.front = { x, z, at: x * atX + z * atZ };
  }

  isBehind(eye: Vector3): boolean {
    return this.front !== null && this.front.x * eye.x + this.front.z * eye.z < this.front.at;
  }

  /** What depends on the product and not on the unit. */
  wear(): void {
    const { iInks, iLook } = this.lists;
    const { inks, layer } = this.dress;
    for (let i = 0; i < this.count; i++) {
      iInks[i * 4] = inks[0];
      iInks[i * 4 + 1] = inks[1];
      iInks[i * 4 + 2] = inks[2];
      iInks[i * 4 + 3] = inks[3];
      iLook[i * 4 + 1] = 1;
      iLook[i * 4 + 3] = i < this.open && this.close >= 0 ? this.close : layer;
    }
  }
}

function createLists(room: number): Lists {
  const look = new Float32Array(room * 4);
  for (let i = 0; i < room; i++) look[i * 4 + 2] = 1;
  return {
    iPlace: new Float32Array(room * 4), iTurn: new Float32Array(room * 4), iInks: new Int16Array(room * 4), iLook: look,
    iShelf: new Float32Array(room * 4), iBody: new Float32Array(room * 2),
  };
}

/** All copies of one version of one shape. */
interface Group {
  shape: string;
  lod: Lod;
  rows: Rows;
  room: number;
  count: number;
  isMarked: boolean;
  hasChanged: boolean;
  solid: Copies;
  glass: Copies | null;
  /** The glass once more, for the outline alone. */
  mark: Copies | null;
}

export interface Crowd {
  add(product: ProductId): Bunch;
  remove(bunch: Bunch): void;
  /** Labels have arrived, or something else has changed about the look of a product. */
  dressAnew(): void;
  /** All there are, in no order one may rely on. */
  readonly bunches: readonly Bunch[];
  /** Bunches, units in them, how many of these the last picture has shown, and the milliseconds it took to choose them. */
  readonly stats: { bunches: number; units: number; drawn: number; script: number };
  dispose(): void;
}

export interface CrowdOptions {
  shapes: Shapes;
  materials: Materials;
  uniforms: Record<string, { value: unknown }>;
  world: Scene;
  passes: Set<PassHook>;
  marks: Set<unknown>;
  dressOf(product: ProductId): Dress;
  shades: Shades;
  closeups?: Closeups | undefined;
}

export function createCrowd({ shapes, materials, uniforms, world, passes, marks, dressOf, shades, closeups }: CrowdOptions): Crowd {
  const solidMaterial = materials.get({ instanced: true, labels: true }, uniforms);
  const glassMaterial = materials.get({ instanced: true, labels: true, glass: true }, uniforms);
  const markMaterial = materials.get({ instanced: true, mark: true }, uniforms);
  /** The same with the texture of large labels; there is none before the first of them has been printed. */
  let closeMaterial: RawShaderMaterial | null = null;
  const groups = new Map<string, [light: Group, near: Group]>();
  const closeGroups = new Map<string, Group>();
  /** The nearest products, for `closeups`. */
  const wanted: ProductId[] = [];
  /** Roughly in the order of their distance, kept from picture to picture. */
  const order: Bunch[] = [];
  const frustum = new Frustum();
  const matrix = new Matrix4();
  const eye = new Vector3();
  let drawn = 0;
  let script = 0;
  let hasGone = false;

  function groupsOf(shape: string): [Group, Group] {
    let pair = groups.get(shape);
    if (!pair) {
      const { lods } = shapes.get(shape);
      const near = createGroup(shape, lods[0] as Lod, 'near');
      pair = [lods.length > 1 ? createGroup(shape, lods.at(-1) as Lod, 'far') : near, near];
      groups.set(shape, pair);
    }
    return pair;
  }

  /** The good version once more, for those whose label is large. */
  function closeGroupOf(shape: string): Group | null {
    let group = closeGroups.get(shape) ?? null;
    if (!group && closeups?.uniform) {
      closeMaterial ??= materials.get({ instanced: true, labels: true }, { ...uniforms, uLabels: closeups.uniform });
      group = createGroup(shape, shapes.get(shape).lods[0] as Lod, 'close', closeMaterial);
      closeGroups.set(shape, group);
    }
    return group;
  }

  function createGroup(shape: string, lod: Lod, version: string, solids = solidMaterial): Group {
    const rows = createRows(0);
    const copies = (what: string, range: Lod['solid'], material: RawShaderMaterial, renderOrder: number) => {
      const mesh = createCopies(`${shape} ${version} ${what}`, shapes, range, rows, material);
      mesh.visible = false;
      mesh.renderOrder = renderOrder;
      world.add(mesh);
      return mesh;
    };
    const hasGlass = lod.glass.count > 0;
    return {
      shape, lod, rows, room: 0, count: 0, isMarked: false, hasChanged: false,
      solid: copies('solid', lod.solid, solids, 0),
      glass: hasGlass ? copies('glass', lod.glass, glassMaterial, 201) : null,
      mark: hasGlass ? copies('mark', lod.glass, markMaterial, 211) : null,
    };
  }

  const meshesOf = ({ solid, glass, mark }: Group) => [solid, glass, mark].filter((mesh) => mesh !== null);

  function makeRoom(group: Group, count: number): void {
    group.room = Math.max(32, Math.ceil(count * 1.5));
    const rows = createRows(group.room);
    for (const mesh of meshesOf(group)) changeRows(mesh, rows);
    group.rows = rows;
  }

  /** Which units of a bunch a version shows. A shape with a single one shows everything with it. */
  type Version = 'close' | 'near' | 'light' | 'only';
  const partOf = (version: Version, { state, parts, close }: Bunch): Part | null => {
    if (state === HIDDEN) return null;
    if (version === 'close' || version === 'near') return state === NEAR && close >= 0 === (version === 'close') ? parts.open : null;
    if (state === AFAR) return parts.always;
    return state === NEAR && version === 'light' ? parts.rest : parts.all;
  };

  function write(group: Group, version: Version): void {
    let count = 0;
    for (const bunch of order) if (bunch.dress.shape === group.shape) count += partOf(version, bunch)?.count ?? 0;
    if (count > group.room) makeRoom(group, count);
    const { rows } = group;
    let at = 0;
    group.isMarked = false;
    for (const bunch of order) {
      if (bunch.dress.shape !== group.shape) continue;
      const part = partOf(version, bunch);
      if (!part || part.count === 0) continue;
      for (const name of NAMES) rows[name].array.set(part.lists[name], at * FIELDS[name]);
      at += part.count;
      group.isMarked ||= bunch.isMarked;
    }
    for (const name of NAMES) {
      const attribute = rows[name];
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, at * FIELDS[name]);
      attribute.needsUpdate = true;
    }
    group.count = at;
    for (const mesh of meshesOf(group)) mesh.geometry.instanceCount = at;
  }

  function stateOf(bunch: Bunch, detail: number): number {
    if (!bunch.isShown || bunch.count === 0 || bunch.isBehind(eye)) return HIDDEN;
    const { x, y, z, radius } = bunch;
    for (const { normal, constant } of frustum.planes) if (normal.x * x + normal.y * y + normal.z * z + constant < -radius) return HIDDEN;
    const far = Math.max(0, bunch.far - radius);
    // A little room between the switch out and the switch back, so that nothing flickers.
    const near = LIMITS.near * detail * (bunch.shapeRadius / 0.1) * (bunch.state === NEAR ? 1.04 : 1);
    if (far < near) return NEAR;
    return far < LIMITS.between * detail * (bunch.state === MIDDLE ? 1.04 : 1) ? MIDDLE : AFAR;
  }

  /** The layer of its large label, if it is close enough and that is there. Whoever comes near is asked for before. */
  function closeOf({ far, radius, product, close }: Bunch, state: number, hasVersions: boolean): number {
    if (!closeups || state !== NEAR || !hasVersions || far - radius > LIMITS.ask) return -1;
    // `order` was sorted when something changed last, so the nearest are roughly the first.
    if (wanted.length < ROOM && !wanted.includes(product)) wanted.push(product);
    return far - radius < LIMITS.close * (close >= 0 ? 1.1 : 1) ? closeups.layerOf(product) : -1;
  }

  function sort(): void {
    for (let i = 1; i < order.length; i++) {
      const bunch = order[i] as Bunch;
      let j = i - 1;
      for (; j >= 0 && (order[j] as Bunch).far > bunch.far; j--) order[j + 1] = order[j] as Bunch;
      order[j + 1] = bunch;
    }
  }

  function look(camera: Camera, detail: number): void {
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    eye.setFromMatrixPosition(camera.matrixWorld);
    let isNew = hasGone;
    wanted.length = 0;
    for (const bunch of order) {
      bunch.far = Math.hypot(bunch.x - eye.x, bunch.y - eye.y, bunch.z - eye.z);
      const state = stateOf(bunch, detail);
      const [light, near] = groupsOf(bunch.dress.shape);
      const close = closeOf(bunch, state, light !== near);
      if (state === bunch.state && close === bunch.close && (!bunch.hasChanged || state === HIDDEN)) continue;
      if (bunch.hasChanged || close !== bunch.close) {
        bunch.close = close;
        bunch.wear();
      }
      if (state === NEAR || bunch.state === NEAR) {
        near.hasChanged = true;
        const large = closeGroups.get(bunch.dress.shape) ?? (close >= 0 ? closeGroupOf(bunch.dress.shape) : null);
        if (large) large.hasChanged = true;
      }
      light.hasChanged = true;
      bunch.state = state;
      if (state !== HIDDEN) bunch.hasChanged = false;
      isNew = true;
    }
    closeups?.want(wanted);
    if (isNew) {
      // From near to far, so that what is in front hides the rest before it is worked out.
      sort();
      drawn = 0;
      let hasMarks = false;
      for (const [light, near] of groups.values()) {
        if (light.hasChanged) write(light, light === near ? 'only' : 'light');
        if (near !== light && near.hasChanged) write(near, 'near');
        light.hasChanged = false;
        near.hasChanged = false;
        drawn += light.count + (near === light ? 0 : near.count);
        hasMarks ||= light.isMarked || near.isMarked;
      }
      for (const group of closeGroups.values()) {
        if (group.hasChanged) write(group, 'close');
        group.hasChanged = false;
        drawn += group.count;
        hasMarks ||= group.isMarked;
      }
      if (hasMarks) marks.add(groups);
      else marks.delete(groups);
      shades.write(order);
      hasGone = false;
    }
  }

  function show({ count, isMarked, solid, glass, mark }: Group, isEye: boolean): void {
    solid.visible = isEye && count > 0;
    if (glass) glass.visible = solid.visible;
    if (mark) mark.visible = solid.visible && isMarked;
  }

  const hook: PassHook = (camera, pass, detail) => {
    if (pass === 'eye') {
      const began = performance.now();
      look(camera, detail);
      script = performance.now() - began;
    } else if (pass !== 'mirror') return;
    // In the tiny picture that polished things mirror nobody misses them.
    const isEye = pass === 'eye';
    for (const pair of groups.values()) pair.forEach((group) => show(group, isEye));
    for (const group of closeGroups.values()) show(group, isEye);
    shades.show(isEye);
  };
  passes.add(hook);

  return {
    bunches: order,
    add(product) {
      const dress = dressOf(product);
      const bunch = new Bunch(product, dress);
      bunch.shapeRadius = shapes.get(dress.shape).radius;
      order.push(bunch);
      return bunch;
    },
    remove(bunch) {
      const at = order.indexOf(bunch);
      if (at < 0) return;
      order.splice(at, 1);
      for (const group of groups.get(bunch.dress.shape) ?? []) group.hasChanged = true;
      const large = closeGroups.get(bunch.dress.shape);
      if (large) large.hasChanged = true;
      hasGone = true;
    },
    dressAnew() {
      for (const bunch of order) {
        const dress = dressOf(bunch.product);
        if (dress.layer === bunch.dress.layer && dress.shape === bunch.dress.shape) continue;
        bunch.dress = dress;
        bunch.hasChanged = true;
      }
    },
    get stats() {
      return { bunches: order.length, units: order.reduce((sum, { count }) => sum + count, 0), drawn, script };
    },
    dispose() {
      passes.delete(hook);
      marks.delete(groups);
      for (const group of [...[...groups.values()].flat(), ...closeGroups.values()]) {
        for (const mesh of meshesOf(group)) {
          mesh.removeFromParent();
          changeRows(mesh, null);
        }
      }
      groups.clear();
      closeGroups.clear();
      for (const material of [solidMaterial, glassMaterial, markMaterial, closeMaterial]) material?.dispose();
    },
  };
}

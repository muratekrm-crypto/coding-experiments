/** All shapes of a kind in one set of buffers, so that a single draw call can show any mixture of them. */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { Ink } from '../../data/types';
import type { List, Pack } from '../pack';

/** From and how many, in indices of the shared buffer. */
export interface Range {
  first: number;
  count: number;
}

/** One version of a shape for a range of distances. */
export interface Lod {
  solid: Range;
  glass: Range;
}

/** A named point: where something hangs, is held or stuck on. */
export interface Socket {
  at: readonly [number, number, number];
  /** Radians, like the heading of a body. */
  heading?: number;
  pitch?: number;
}

export interface MovingPart {
  name: string;
  kind: 'turn' | 'slide';
  /** In the frame of the piece at rest. The points of the part count from here. */
  pivot: Vector3;
  axis: Vector3;
  /** Smallest and largest value, in radians or metres. */
  limits: readonly [number, number];
  /** Another part that takes this one along, like a door its letter flap. */
  parent: MovingPart | null;
  shape: Shape;
}

export interface Shape {
  name: string;
  min: Vector3;
  max: Vector3;
  /** The sphere around it. */
  middle: Vector3;
  radius: number;
  /** Nearest first. */
  lods: Lod[];
  hasGlass: boolean;
  sockets: Record<string, Socket>;
  /** What the colour slots 1 to 3 usually have, for whoever adds it and knows nothing better. */
  inks: readonly Ink[];
  /** Parents come before their children. */
  moving: MovingPart[];
}

type Corner = [number, number, number];

interface LodMeta {
  v: [first: number, count: number];
  i: [first: number, count: number];
  /** The last so many indices are glass. */
  glass?: number;
}

/** What `meta` of a pack of solids holds: docs/architecture.md 7.2. */
export interface SolidsMeta {
  meshes: Record<string, {
    bounds: [Corner, Corner];
    lods: LodMeta[];
    colours?: { part: string; ink: Ink }[];
    sockets?: Record<string, Socket>;
    moving?: Record<string, { kind: 'turn' | 'slide'; pivot: Corner; axis: Corner; limits?: [number, number]; parent?: string; bounds: [Corner, Corner]; lods: LodMeta[] }>;
  }>;
}

/** Blocks of a pack that become attributes: numbers per vertex, and whether whole numbers stand for 0 to 1. */
const ATTRIBUTES = {
  position: [3, false], normal: [4, true], uv: [2, false], mat: [4, false], joints: [4, false], weights: [4, true],
} as const satisfies Record<string, readonly [number, boolean]>;
type AttributeName = keyof typeof ATTRIBUTES;

export interface Shapes {
  /** Takes over all meshes of a pack. A name that is there already is replaced for whatever is added from now on. */
  add(pack: Pack<SolidsMeta>): void;
  has(name: string): boolean;
  get(name: string): Shape;
  readonly names: readonly string[];
  /** The buffers of all shapes. Another object after a pack was added, so always read it from here. */
  readonly geometry: BufferGeometry;
  /** Grows when a pack is added. */
  readonly version: number;
  dispose(): void;
}

/** `names` are the attributes the shader needs: people bring joints and weights as well. */
export function createShapes(names: readonly AttributeName[] = ['position', 'normal', 'uv', 'mat']): Shapes {
  const shapes = new Map<string, Shape>();
  const packs: { blocks: Record<string, List>; index: Uint32Array }[] = [];
  let [vertices, indices, version] = [0, 0, 0];
  let geometry = new BufferGeometry();
  let isOld = false;

  /** Indices of a pack count from the first vertex of their mesh, in the shared buffer they count from its beginning. */
  function takeLods(lods: readonly LodMeta[], source: List, target: Uint32Array): Lod[] {
    return lods.map(({ v, i: [first, count], glass = 0 }) => {
      for (let k = first; k < first + count; k++) target[k] = (source[k] as number) + v[0] + vertices;
      return { solid: { first: indices + first, count: count - glass }, glass: { first: indices + first + count - glass, count: glass } };
    });
  }

  function createShape(name: string, [low, high]: [Corner, Corner], lods: Lod[], sockets: Record<string, Socket> = {}): Shape {
    const [min, max] = [new Vector3(...low), new Vector3(...high)];
    return {
      name, min, max, lods, sockets, inks: [], moving: [],
      middle: min.clone().add(max).multiplyScalar(0.5), radius: min.distanceTo(max) / 2,
      hasGlass: lods.some(({ glass }) => glass.count > 0),
    };
  }

  function merge(): void {
    geometry.dispose();
    geometry = new BufferGeometry();
    for (const name of names) {
      const [size, isShare] = ATTRIBUTES[name];
      const lists = packs.map(({ blocks }) => blocks[name] as List);
      const Kind = (lists[0]?.constructor ?? Float32Array) as new (length: number) => List;
      const all = new Kind(vertices * size);
      let at = 0;
      for (const list of lists) {
        all.set(list, at);
        at += list.length;
      }
      geometry.setAttribute(name, new BufferAttribute(all, size, isShare));
    }
    const index = new Uint32Array(indices);
    let at = 0;
    for (const { index: part } of packs) {
      index.set(part, at);
      at += part.length;
    }
    geometry.setIndex(new BufferAttribute(index, 1));
    isOld = false;
  }

  return {
    add({ name: packName, blocks, meta }) {
      const { position, index } = blocks;
      const missing = names.find((name) => !blocks[name]);
      if (missing || !position || !index) throw new Error(`The pack "${packName}" has no block "${missing ?? 'index'}"`);
      const absolute = new Uint32Array(index.length);
      for (const [name, { bounds, lods, sockets, colours = [], moving = {} }] of Object.entries(meta.meshes)) {
        const shape = createShape(name, bounds, takeLods(lods, index, absolute), sockets);
        shape.inks = colours.map(({ ink }) => ink);
        const waiting = Object.entries(moving);
        while (waiting.length > 0) {
          const next = waiting.findIndex(([, { parent }]) => !parent || shape.moving.some((part) => part.name === parent));
          const [[partName, part] = []] = waiting.splice(Math.max(0, next), 1);
          if (!partName || !part) break;
          const { kind, pivot, axis, limits = [-Math.PI, Math.PI], parent, bounds: partBounds, lods: partLods } = part;
          shape.moving.push({
            name: partName, kind, limits, pivot: new Vector3(...pivot), axis: new Vector3(...axis).normalize(),
            parent: shape.moving.find((one) => one.name === parent) ?? null,
            shape: createShape(`${name}.${partName}`, partBounds, takeLods(partLods, index, absolute)),
          });
        }
        shapes.set(name, shape);
      }
      packs.push({ blocks, index: absolute });
      vertices += position.length / 3;
      indices += index.length;
      version++;
      isOld = true;
    },
    has: (name) => shapes.has(name),
    get(name) {
      const shape = shapes.get(name);
      if (!shape) throw new Error(`There is no shape "${name}"`);
      return shape;
    },
    get names() {
      return [...shapes.keys()];
    },
    get geometry() {
      if (isOld) merge();
      return geometry;
    },
    get version() {
      return version;
    },
    dispose() {
      geometry.dispose();
    },
  };
}

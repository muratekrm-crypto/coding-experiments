/**
 * Reads packs: groups of named models built by `assets-src/build.py`. The format is described in
 * `assets-src/lib/packfile.py`, which writes it.
 *
 * Needs nothing but `fetch` and `DecompressionStream`, so it runs in Node as well.
 */
import { ATTRIBUTES, SHINE_NEUTRAL, colourIndex, craftIndex } from './vertex.ts';
import type { ColourName, SlotName } from './vertex.ts';

export type Triple = readonly [number, number, number];
export type Quaternion = readonly [number, number, number, number];

/** Arrays the graphics card takes as they are. Sizes and meaning: `ATTRIBUTES` in vertex.ts. */
export interface PackAttributes {
  position: Float32Array<ArrayBuffer>;
  normal: Int8Array<ArrayBuffer>;
  uv: Float32Array<ArrayBuffer>;
  mat: Uint8Array<ArrayBuffer>;
  mask: Uint8Array<ArrayBuffer>;
  uv1?: Uint16Array<ArrayBuffer>;
  joints?: Uint8Array<ArrayBuffer>;
  weights?: Uint8Array<ArrayBuffer>;
}

export interface PackMesh {
  points: number;
  triangles: number;
  attributes: PackAttributes;
  index: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;
  low: Triple;
  high: Triple;
  /** Simpler copies, best first. `error` is how far they are off, in metres. */
  lods: readonly { mesh: number; error: number }[];
}

export interface PackNode {
  /** `slot:alternator`, `bolt:alternator.1`, `dock:engine` …: docs/architecture.md, section 4. */
  name: string;
  /** Index into `nodes`, always lower than its own, or -1. */
  parent: number;
  position: Triple;
  rotation: Quaternion;
  mesh: number | null;
  /** Which kind of material draws it. */
  draw: 'set' | 'glass' | 'liquid' | 'decal';
  skin: number | null;
  props: Readonly<Record<string, unknown>>;
}

export interface PackSkin {
  /** Nodes that `joints` counts. */
  joints: readonly number[];
  /** Sixteen numbers per joint, column by column: from the mesh to the bone. */
  inverse: Float32Array<ArrayBuffer>;
}

export interface Pack {
  name: string;
  nodes: readonly PackNode[];
  meshes: readonly PackMesh[];
  skins: readonly PackSkin[];
  /** Rotations by node that replace those the pack was modelled in. */
  poses: ReadonlyMap<string, ReadonlyMap<number, Quaternion>>;
  /** What the slots of the palette look like on these models until the game says otherwise. */
  slots: Readonly<Partial<Record<SlotName, ColourName>>>;
  byName: ReadonlyMap<string, PackNode>;
}

type Place = readonly [start: number, length: number];
type Stream = 'position' | 'normal' | 'uv' | 'uv1' | 'surface' | 'mask' | 'joints' | 'weights' | 'index';

interface MeshEntry {
  points: number;
  tris: number;
  step: number;
  origin: Triple;
  uvStep: number;
  uvOrigin: readonly [number, number];
  /** Which rows of `Header.surfaces` the bytes of the `surface` stream mean. */
  surfaces: readonly number[];
  at: Partial<Record<Stream, Place>>;
  lods?: readonly { mesh: number; error: number }[];
}

interface Header {
  v: number;
  name: string;
  surfaces: readonly (readonly [craft: string, colour: string, shine: number, flags: number])[];
  slots: Pack['slots'];
  nodes: readonly {
    name: string; parent: number; t: Triple; r: Quaternion;
    mesh?: number; draw?: PackNode['draw']; skin?: number; props?: Record<string, unknown>;
  }[];
  meshes: readonly MeshEntry[];
  skins: readonly { joints: readonly number[]; inverse: readonly (readonly number[])[] }[];
  poses: Readonly<Record<string, Readonly<Record<string, Quaternion>>>>;
}

const VERSION = 1;

export async function loadPack(url: string): Promise<Pack> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`);
  try {
    return await parsePack(new Uint8Array(await response.arrayBuffer()));
  } catch (error) {
    throw new Error(`${url}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
}

export async function parsePack(file: Uint8Array<ArrayBuffer>): Promise<Pack> {
  const body = await unzip(section(file));
  const headerEnd = 4 + new DataView(body.buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(body.subarray(4, headerEnd))) as Header;
  if (header.v !== VERSION) throw new Error(`this pack has version ${header.v}, the game reads ${VERSION}: build it again`);

  const surfaces = header.surfaces.map(([craft, colour, shine, flags]) => (
    [craftIndex(craft), colourIndex(colour), SHINE_NEUTRAL + Math.round(shine * 127), flags] as const));
  const streams = body.subarray(headerEnd);
  const nodes = header.nodes.map((node): PackNode => ({
    name: node.name,
    parent: node.parent,
    position: node.t,
    rotation: node.r,
    mesh: node.mesh ?? null,
    draw: node.draw ?? 'set',
    skin: node.skin ?? null,
    props: node.props ?? {},
  }));
  return {
    name: header.name,
    nodes,
    meshes: header.meshes.map((entry) => readMesh(entry, streams, surfaces)),
    skins: header.skins.map(({ joints, inverse }) => ({ joints, inverse: new Float32Array(inverse.flat()) })),
    poses: new Map(Object.entries(header.poses).map(([name, turns]) => (
      [name, new Map(Object.entries(turns).map(([node, turn]) => [Number(node), turn]))]))),
    slots: header.slots,
    byName: new Map(nodes.map((node) => [node.name, node])),
  };
}

/** The content of the custom section `gan` that comes first in an otherwise empty WebAssembly module. */
function section(file: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const start = [0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, 0];
  if (start.some((byte, i) => file[i] !== byte)) throw new Error('not a pack');
  let at = start.length;
  let size = 0;
  for (let shift = 0; ; shift += 7) {
    const byte = file[at++] ?? 0;
    size += (byte & 127) * 2 ** shift;
    if (byte < 128) break;
  }
  const end = at + size;
  const nameEnd = at + 1 + (file[at] ?? 0);
  if (new TextDecoder().decode(file.subarray(at + 1, nameEnd)) !== 'gan') throw new Error('not a pack');
  if (end !== file.length) throw new Error(`the file is ${file.length} bytes long instead of ${end}`);
  return file.subarray(nameEnd, end);
}

async function unzip(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Whole numbers of `width` bytes. They are stored column by column as steps from the row before,
 * folded so that small steps of either sign are small numbers (0, -1, 1, -2 … as 0, 1, 2, 3 …),
 * with all low bytes first and all high bytes behind them.
 */
function unpack<T extends Uint8Array | Uint16Array | Uint32Array>(
  out: T, streams: Uint8Array, [start, length]: Place, columns: number, width: number,
): T {
  const rows = out.length / columns;
  if (length !== out.length * width || start + length > streams.length) throw new Error('a stream has the wrong length');
  let at = start;
  for (let column = 0; column < columns; column++) {
    let value = 0;
    for (let row = 0; row < rows; row++, at++) {
      let folded = 0;
      for (let byte = width - 1; byte >= 0; byte--) folded = folded * 256 + streams[at + byte * out.length]!;
      value += folded % 2 === 0 ? folded / 2 : -(folded + 1) / 2;
      out[row * columns + column] = value; // The array itself wraps round at its size.
    }
  }
  return out;
}

function readMesh(entry: MeshEntry, streams: Uint8Array, surfaces: readonly (readonly number[])[]): PackMesh {
  const { points, tris, step, origin, uvStep, uvOrigin, at } = entry;
  const place = (name: Stream): Place => {
    const found = at[name];
    if (found === undefined) throw new Error(`a mesh has no ${name}`);
    return found;
  };
  const bytes = (name: Stream, columns: number) => unpack(new Uint8Array(points * columns), streams, place(name), columns, 1);
  const shorts = (name: Stream, columns: number) => unpack(new Uint16Array(points * columns), streams, place(name), columns, 2);

  const position = new Float32Array(points * 3);
  const low = [Infinity, Infinity, Infinity] as [number, number, number];
  const high = [-Infinity, -Infinity, -Infinity] as [number, number, number];
  shorts('position', 3).forEach((value, i) => {
    const axis = i % 3;
    const metres = value * step + origin[axis]!;
    position[i] = metres;
    low[axis] = Math.min(low[axis]!, metres);
    high[axis] = Math.max(high[axis]!, metres);
  });

  const normal = new Int8Array(points * ATTRIBUTES.normal.size);
  bytes('normal', 3).forEach((value, i) => { normal[Math.floor(i / 3) * 4 + (i % 3)] = value; });
  const uv = Float32Array.from(shorts('uv', 2), (value, i) => value * uvStep + uvOrigin[i % 2]!);

  const mat = new Uint8Array(points * ATTRIBUTES.mat.size);
  bytes('surface', 1).forEach((local, i) => mat.set(surfaces[entry.surfaces[local]!]!, i * 4));

  const attributes: PackAttributes = { position, normal, uv, mat, mask: bytes('mask', 4) };
  if (at.uv1 !== undefined) attributes.uv1 = shorts('uv1', 2);
  if (at.weights !== undefined) {
    attributes.joints = bytes('joints', 4);
    attributes.weights = bytes('weights', 4);
  }
  const index = points <= 0xffff
    ? unpack(new Uint16Array(tris * 3), streams, place('index'), 1, 2)
    : unpack(new Uint32Array(tris * 3), streams, place('index'), 1, 4);
  return { points, triangles: tris, attributes, index, low, high, lods: entry.lods ?? [] };
}

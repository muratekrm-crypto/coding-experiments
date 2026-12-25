/**
 * Everything hard on a car that is being taken apart, as a hand meets it. What has come off is no longer in
 * anybody's way, and where the fan was there is room for a fist.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { SlotId } from '../../sim/index.ts';
import type { CarModels } from '../../world/car/view.ts';
import type { StillPart } from '../../world/render/merge.ts';
import { SHOWN_LATER } from '../../world/render/model.ts';
import type { Mould } from '../../world/render/model.ts';
import type { PackNode } from '../../world/render/pack.ts';
import { Once } from '../once.ts';
import { Tris } from '../tris.ts';
import type { Ground, Metal, Net } from '../tris.ts';

/** A piece of a car in its pack, in the space of the car, with every door as it stands while somebody works. */
interface Piece extends StillPart {
  readonly matrix: Matrix4;
  readonly slot: SlotId | null;
  readonly bolt: boolean;
}

const ONE = new Vector3(1, 1, 1);

/** Where every node stands with the bonnet up. */
export function placesOf({ pack }: Mould): Matrix4[] {
  const open = pack.poses.get('open');
  const places: Matrix4[] = [];
  pack.nodes.forEach(({ position, rotation, parent }, i) => {
    const own = new Matrix4().compose(new Vector3(...position), new Quaternion(...(open?.get(i) ?? rotation)), ONE);
    places.push(parent < 0 ? own : own.premultiply(places[parent]!));
  });
  return places;
}

/** The nearest one of these that a node is or hangs on. */
export function above(nodes: readonly PackNode[], at: number, kind: 'slot:' | 'bolt:'): string | null {
  for (let i = at; i >= 0; i = nodes[i]!.parent) if (nodes[i]!.name.startsWith(kind)) return nodes[i]!.name.slice(kind.length);
  return null;
}

function piecesOf(mould: Mould): Piece[] {
  const { nodes } = mould.pack;
  const places = placesOf(mould);
  const hidden = nodes.map(({ name, parent }, i) => {
    for (let at = i; at >= 0; at = nodes[at]!.parent) if (SHOWN_LATER.test(nodes[at]!.name)) return true;
    return parent < 0 && name.startsWith('dock:');
  });
  return nodes.flatMap((node, i) => (node.mesh === null || node.draw === 'decal' || hidden[i] ? [] : [
    { geometry: mould.geometry(node.mesh), matrix: places[i]!, slot: above(nodes, i, 'slot:'), bolt: above(nodes, i, 'bolt:') !== null }]));
}

/** Where everything was measured. */
const NOWHERE = new Matrix4();
const heaps = new Once<Tris>();
const trisOf = (parts: readonly Piece[]): Tris => heaps.get(parts, null, () => new Tris(parts));

export class Layers implements Metal, Ground {
  /** All of the car in one heap: a line that asks it goes through the cells once, and not through those of every part. */
  #all: Tris | null = null;
  /** Whose each piece of it is, and a 1 for each that is on. */
  #whose: readonly (SlotId | null)[] = [];
  #counts = new Uint8Array(0);
  /** Each part once more by itself, for whoever has one in hand. */
  readonly #parts = new Map<SlotId, Tris>();
  readonly #on = new Set<SlotId>();
  /** What counts for a part that is only in the way of others. */
  #others: { readonly but: SlotId; readonly changes: number; readonly counts: Uint8Array } | null = null;
  /** Counts how often something has come off or gone back, for whoever keeps sums about what is in the way. */
  changes = 0;
  /** From the shop into the space of the car. */
  #inside: Matrix4 | null = null;
  readonly #root = new Matrix4();

  /** From now on it is this car, whole, which stands at `root`. */
  take({ body, bay }: CarModels, root: Matrix4): this {
    this.clear();
    const pieces = [body, bay].flatMap(piecesOf).filter(({ bolt }) => !bolt);
    const own = new Map<SlotId, Piece[]>();
    for (const piece of pieces) if (piece.slot !== null) own.set(piece.slot, [...(own.get(piece.slot) ?? []), piece]);
    this.#all = trisOf(pieces);
    this.#whose = pieces.map(({ slot }) => slot);
    this.#counts = new Uint8Array(pieces.length).fill(1);
    for (const [slot, parts] of own) {
      const heap = trisOf(parts);
      if (heap.count > 0) this.#parts.set(slot, heap);
    }
    this.#root.copy(root);
    this.#inside = root.equals(NOWHERE) ? null : root.clone().invert();
    this.has(() => true);
    return this;
  }

  /** There is no car, and nothing is in anybody's way. */
  clear(): void {
    this.#all = null;
    this.#parts.clear();
    this.#on.clear();
    this.changes++;
  }

  /** Says which parts are on. */
  has(on: (slot: SlotId) => boolean): void {
    if (this.#all === null) return;
    const now = [...this.#parts.keys()].filter(on);
    if (now.length === this.#on.size && now.every((slot) => this.#on.has(slot))) return;
    this.#on.clear();
    for (const slot of now) this.#on.add(slot);
    this.#whose.forEach((slot, i) => { this.#counts[i] = slot === null || this.#on.has(slot) ? 1 : 0; });
    this.changes++;
  }

  tops(net: Net): void {
    this.#all?.tops({ ...net, matrix: net.matrix.clone().multiply(this.#root) }, this.#counts);
  }

  cast(from: Vector3, way: Vector3, most: number): number | null {
    return this.meets(from, way, most)?.far ?? null;
  }

  meets(from: Vector3, way: Vector3, most: number): ReturnType<Tris['meets']> {
    if (this.#all === null) return null;
    if (this.#inside === null) return this.#all.meets(from, way, most, this.#counts);
    return this.#all.meets(at.copy(from).applyMatrix4(this.#inside), along.copy(way).transformDirection(this.#inside), most, this.#counts);
  }

  /** The part that is met first, or null for the body and for nothing at all. */
  whose(from: Vector3, way: Vector3, most: number): SlotId | null {
    const hit = this.meets(from, way, most);
    return hit === null ? null : this.#whose[hit.part]!;
  }

  /** The same for one part alone, wherever it is: `moved` is how far that is from where it belongs, in the space of the car. */
  meetsOne(slot: SlotId, moved: Matrix4 | null, from: Vector3, way: Vector3, most: number): ReturnType<Metal['meets']> {
    const heap = this.#parts.get(slot);
    if (heap === undefined) return null;
    at.copy(from);
    along.copy(way);
    if (this.#inside !== null) {
      at.applyMatrix4(this.#inside);
      along.transformDirection(this.#inside);
    }
    if (moved !== null) {
      back.copy(moved).invert();
      at.applyMatrix4(back);
      along.transformDirection(back);
    }
    return heap.meets(at, along, most);
  }

  /** Parts that aren't on, but would be met there if they were, before anything else: the nearest first. */
  gaps(from: Vector3, way: Vector3, most: number): { readonly slot: SlotId; readonly far: number }[] {
    const least = this.cast(from, way, most) ?? most;
    return [...this.#parts.keys()].filter((slot) => !this.#on.has(slot))
      .map((slot) => ({ slot, far: this.meetsOne(slot, null, from, way, least)?.far ?? Infinity }))
      .filter(({ far }) => far < Infinity).sort((a, b) => a.far - b.far);
  }

  /** Whether a line meets anything but this one. */
  crossesBut(but: SlotId, a: Vector3, b: Vector3): boolean {
    if (this.#others?.but !== but || this.#others.changes !== this.changes) {
      this.#others = { but, changes: this.changes, counts: this.#counts.map((on, i) => (this.#whose[i] === but ? 0 : on)) };
    }
    return this.#crosses(a, b, this.#others.counts);
  }

  crosses(a: Vector3, b: Vector3): boolean {
    return this.#crosses(a, b, this.#counts);
  }

  #crosses(a: Vector3, b: Vector3, on: Uint8Array): boolean {
    if (this.#all === null) return false;
    if (this.#inside === null) return this.#all.crosses(a, b, on);
    return this.#all.crosses(at.copy(a).applyMatrix4(this.#inside), along.copy(b).applyMatrix4(this.#inside), on);
  }
}

const [at, along, back] = [new Vector3(), new Vector3(), new Matrix4()];

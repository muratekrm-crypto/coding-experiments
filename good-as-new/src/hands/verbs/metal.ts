/**
 * Everything hard on a car that is being taken apart, as a hand meets it. Each part is a heap of its own, so
 * what has come off is no longer in anybody's way, and where the fan was there is room for a fist.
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
  #body: Tris | null = null;
  readonly #parts = new Map<SlotId, Tris>();
  readonly #on: Tris[] = [];
  /** Counts how often something has come off or gone back, for whoever keeps sums about what is in the way. */
  changes = 0;
  /** From the shop into the space of the car. */
  #inside: Matrix4 | null = null;
  readonly #root = new Matrix4();

  /** From now on it is this car, whole, which stands at `root`. */
  take({ body, bay }: CarModels, root: Matrix4): this {
    this.clear();
    const pieces = [body, bay].flatMap(piecesOf).filter(({ bolt }) => !bolt);
    const own = new Map<SlotId | null, Piece[]>();
    for (const piece of pieces) own.set(piece.slot, [...(own.get(piece.slot) ?? []), piece]);
    this.#body = trisOf(own.get(null) ?? []);
    for (const [slot, parts] of own) if (slot !== null) {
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
    this.#body = null;
    this.#parts.clear();
    this.#on.length = 0;
    this.changes++;
  }

  /** Says which parts are on. */
  has(on: (slot: SlotId) => boolean): void {
    if (this.#body === null) return;
    const now = [this.#body, ...[...this.#parts].filter(([slot]) => on(slot)).map(([, heap]) => heap)];
    if (now.length === this.#on.length && now.every((heap, i) => heap === this.#on[i])) return;
    this.#on.splice(0, Infinity, ...now);
    this.changes++;
  }

  tops(net: Net): void {
    const own = { ...net, matrix: net.matrix.clone().multiply(this.#root) };
    for (const heap of this.#on) heap.tops(own);
  }

  cast(from: Vector3, way: Vector3, most: number): number | null {
    return this.meets(from, way, most)?.far ?? null;
  }

  meets(from: Vector3, way: Vector3, most: number): ReturnType<Metal['meets']> {
    const [at, along] = this.#inside === null ? [from, way] : [from.clone().applyMatrix4(this.#inside), way.clone().transformDirection(this.#inside)];
    let best: ReturnType<Metal['meets']> = null;
    let least = most;
    for (const heap of this.#on) {
      const hit = heap.meets(at, along, least);
      if (hit !== null) [best, least] = [hit, hit.far];
    }
    return best;
  }

  /** The part that is met first, or null for the body and for nothing at all. */
  whose(from: Vector3, way: Vector3, most: number): SlotId | null {
    const [at, along] = this.#inside === null ? [from, way] : [from.clone().applyMatrix4(this.#inside), way.clone().transformDirection(this.#inside)];
    let [far, whose] = [this.#body?.cast(at, along, most) ?? most, null as SlotId | null];
    for (const [slot, heap] of this.#parts) {
      if (!this.#on.includes(heap)) continue;
      const hit = heap.cast(at, along, far);
      if (hit !== null && hit < far) [far, whose] = [hit, slot];
    }
    return whose;
  }

  /** The same for one part alone, wherever it is: `moved` is how far that is from where it belongs, in the space of the car. */
  meetsOne(slot: SlotId, moved: Matrix4 | null, from: Vector3, way: Vector3, most: number): ReturnType<Metal['meets']> {
    const heap = this.#parts.get(slot);
    if (heap === undefined) return null;
    const [at, along] = [from.clone(), way.clone()];
    if (this.#inside !== null) {
      at.applyMatrix4(this.#inside);
      along.transformDirection(this.#inside);
    }
    if (moved !== null) {
      const back = moved.clone().invert();
      at.applyMatrix4(back);
      along.transformDirection(back);
    }
    return heap.meets(at, along, most);
  }

  /** Parts that aren't on, but would be met there if they were, before anything else: the nearest first. */
  gaps(from: Vector3, way: Vector3, most: number): { readonly slot: SlotId; readonly far: number }[] {
    const least = this.cast(from, way, most) ?? most;
    return [...this.#parts].filter(([, heap]) => !this.#on.includes(heap))
      .map(([slot]) => ({ slot, far: this.meetsOne(slot, null, from, way, least)?.far ?? Infinity }))
      .filter(({ far }) => far < Infinity).sort((a, b) => a.far - b.far);
  }

  /** Whether a line meets anything but this one. */
  crossesBut(but: SlotId, a: Vector3, b: Vector3): boolean {
    const [from, to] = this.#inside === null ? [a, b] : [a.clone().applyMatrix4(this.#inside), b.clone().applyMatrix4(this.#inside)];
    const own = this.#parts.get(but);
    return this.#on.some((heap) => heap !== own && heap.crosses(from, to));
  }

  crosses(a: Vector3, b: Vector3): boolean {
    const [from, to] = this.#inside === null ? [a, b] : [a.clone().applyMatrix4(this.#inside), b.clone().applyMatrix4(this.#inside)];
    return this.#on.some((heap) => heap.crosses(from, to));
  }
}

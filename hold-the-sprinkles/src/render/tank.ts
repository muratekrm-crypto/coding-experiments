// The candy in the Glazier's tank as it is drawn. It lies in layers, and each layer is of the topping that was being
// taken as the candy rose to it: who drives from the rock candy into the gold leaf has the one lying under the other.
// The buffers are made once, with a place for every layer; a layer is written again when the candy rises to it with
// another topping, which is seldom.

import { BufferAttribute, DynamicDrawUsage, type BufferGeometry } from 'three';
import { LAYERS, layerModel } from './glaziermodel.ts';
import { rewritten } from './making.ts';

/** Room for one layer: more corners, and more corners of triangles, than one of any topping takes (tests/rules/crewmodels.test.ts). */
export const LAYER_ROOM = { corners: 440, links: 540 } as const;

const PARTS = [['position', 3], ['normal', 3], ['color', 4], ['surf', 4], ['tan', 4]] as const;

export class TankCandy {
  /** What each layer is of (a topping; -1: not laid yet), and its triangles. */
  private readonly of = new Int8Array(LAYERS).fill(-1);
  private readonly links: Uint16Array[] = [];
  /** Where the triangles of the first n layers end. */
  private readonly upTo = new Uint32Array(LAYERS + 1);
  private level = 0;
  private safe = false;
  private readonly geo: BufferGeometry;

  constructor(geo: BufferGeometry) {
    this.geo = geo;
    for (const [name, size] of PARTS) geo.setAttribute(name, new BufferAttribute(new Float32Array(LAYERS * LAYER_ROOM.corners * size), size).setUsage(DynamicDrawUsage));
    geo.setIndex(new BufferAttribute(new Uint16Array(LAYERS * LAYER_ROOM.links), 1).setUsage(DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    for (let n = 0; n < LAYERS; n++) this.links.push(new Uint16Array(0));
  }

  /** The topping of the uppermost layer (-1: the tank is empty). */
  get top(): number {
    return this.level > 0 ? this.of[this.level - 1] : -1;
  }

  /** The candy stands `n` layers high now, and `topping` is what is being taken; `safe`: in the colour-blind colours. */
  fill(n: number, topping: number, safe: boolean): void {
    let first = LAYERS;
    if (safe !== this.safe) {
      this.safe = safe;
      for (let i = LAYERS - 1; i >= 0; i--) if (this.of[i] >= 0) this.lay((first = i), this.of[i]);
    }
    for (let i = n - 1; i >= this.level; i--) if (this.of[i] !== topping) this.lay((first = Math.min(first, i)), topping);
    if (first < LAYERS) this.string(first);
    if (n !== this.level || first < LAYERS) this.geo.setDrawRange(0, this.upTo[n]);
    this.level = n;
  }

  /** Nobody drives: the tank is filled from its floor up when it is next seen. */
  empty(): void {
    this.level = 0;
  }

  private lay(i: number, topping: number): void {
    this.of[i] = topping;
    const b = layerModel(i, topping, this.safe);
    const start = i * LAYER_ROOM.corners;
    const lists = [b.pos, b.nor, b.col, b.surf, b.tan];
    for (let k = 0; k < PARTS.length; k++) {
      const [name, size] = PARTS[k];
      const to = this.geo.getAttribute(name) as BufferAttribute;
      (to.array as Float32Array).set(lists[k], start * size);
      rewritten(to, start * size, lists[k].length);
    }
    // last made first, as every model is drawn (build.ts, `join`): the pieces hide what is behind them before that is lit
    const n = b.idx.length;
    const links = new Uint16Array(n);
    for (let k = 0; k < n; k += 3) for (let c = 0; c < 3; c++) links[k + c] = start + b.idx[n - 3 - k + c];
    this.links[i] = links;
  }

  /** The triangles of the layers one after another again, from layer `first` up. */
  private string(first: number): void {
    const index = this.geo.index as BufferAttribute;
    for (let i = first; i < LAYERS; i++) {
      (index.array as Uint16Array).set(this.links[i], this.upTo[i]);
      this.upTo[i + 1] = this.upTo[i] + this.links[i].length;
    }
    rewritten(index, this.upTo[first], this.upTo[LAYERS] - this.upTo[first]);
  }
}

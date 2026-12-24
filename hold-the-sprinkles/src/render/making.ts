// Models made when their turn comes (D466): one a frame behind the title, so that the start does not wait for them, or
// at once when one is wanted in play.
//
// A model waits as an empty geometry, which draws nothing; what it is made of is put into that same geometry, so
// every mesh that has it shows it from then on. A great one is made in pieces of work, one a frame (a generator).

import { BufferGeometry, type BufferAttribute } from 'three';
import { MeshBuilder } from './build.ts';

/** A model made in pieces of work, with a pause after each. */
export type Pieces = Generator<undefined, MeshBuilder>;
type Model = () => MeshBuilder | BufferGeometry | Generator<undefined, MeshBuilder | BufferGeometry>;
interface Waiting {
  geo: BufferGeometry;
  model: Model;
  /** Its pieces, once begun. */
  under: Generator<undefined, MeshBuilder | BufferGeometry> | null;
}

/** All of a model's pieces at once. */
export function whole(pieces: Pieces): MeshBuilder {
  let it = pieces.next();
  while (it.done !== true) it = pieces.next();
  return it.value;
}

export class Making {
  private readonly waiting: Waiting[] = [];
  /** Make each as it is asked for (without a renderer to take the turns). */
  private readonly atOnce: boolean;
  /** Play has begun: what is on screen is wanted now. */
  private begun = false;

  constructor(atOnce = false) {
    this.atOnce = atOnce;
  }

  /** The geometry of `model`, empty until it is made. */
  geo(model: Model): BufferGeometry {
    const geo = new BufferGeometry();
    const it: Waiting = { geo, model, under: null };
    if (this.atOnce) finish(it);
    else this.waiting.push(it);
    return geo;
  }

  /** This one is on screen: behind the title it is next, in play it is made now. */
  need(geo: BufferGeometry): void {
    if (geo.index !== null || this.waiting.length === 0) return;
    for (let i = 0; i < this.waiting.length; i++) {
      const it = this.waiting[i];
      if (it.geo !== geo) continue;
      this.waiting.splice(i, 1);
      if (this.begun) finish(it);
      else this.waiting.unshift(it);
      return;
    }
  }

  /** This one is not wanted any more, made or not. */
  drop(geo: BufferGeometry): void {
    for (let i = 0; i < this.waiting.length; i++) if (this.waiting[i].geo === geo) this.waiting.splice(i--, 1);
    geo.dispose();
  }

  /** Make the next one, or the next piece of it, if any is waiting: once a frame. */
  step(): void {
    if (this.waiting.length === 0) return;
    if (piece(this.waiting[0])) this.waiting.shift();
  }

  /** The title is gone: from now on what is on screen is made at once, if its turn has not come. */
  begin(): void {
    this.begun = true;
  }
}

function finish(it: Waiting): void {
  while (!piece(it));
}

/** One piece of work on a model; true when it is made. */
function piece(it: Waiting): boolean {
  if (it.under === null) {
    const made = it.model();
    if (made instanceof BufferGeometry || made instanceof MeshBuilder) {
      fill(it.geo, made);
      return true;
    }
    it.under = made;
  }
  const next = it.under.next();
  if (next.done !== true) return false;
  fill(it.geo, next.value);
  return true;
}

function fill(geo: BufferGeometry, made: MeshBuilder | BufferGeometry): void {
  const g = made instanceof BufferGeometry ? made : made.geometry();
  for (const name in g.attributes) geo.setAttribute(name, g.attributes[name]);
  geo.setIndex(g.index);
  geo.boundingSphere = g.boundingSphere;
}

/** A model made again as another one: the same geometry, so that every mesh that has it shows it from the next frame on. */
export function remade(geo: BufferGeometry, made: MeshBuilder): void {
  // (what the graphics card holds of it goes first: it is found by the buffers it was made from)
  geo.dispose();
  fill(geo, made);
}

/**
 * `n` numbers of a buffer from `start` on are written anew: only those go to the graphics card. What was written and has
 * not gone there yet (nothing was drawn meanwhile) becomes one stretch with it, so that the list never grows.
 */
export function rewritten(a: BufferAttribute, start: number, n: number): void {
  const last = a.updateRanges[0];
  if (last === undefined) a.addUpdateRange(start, n);
  else {
    const end = Math.max(last.start + last.count, start + n);
    last.start = Math.min(last.start, start);
    last.count = end - last.start;
  }
  a.needsUpdate = true;
}

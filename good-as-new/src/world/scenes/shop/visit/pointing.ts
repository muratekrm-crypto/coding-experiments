/**
 * "This one." With the pad in one hand the other one points: at an engine one leans over, at a wheel one stands
 * beside, at what is behind an open door. A finger over a part says what it is called and nothing else, whatever is
 * the matter with it.
 */
import { Box3, Mesh, Ray, Raycaster, Sphere, Vector3 } from 'three';
import type { Intersection, Object3D } from 'three';
import type { Under, Verb } from '../../../../hands/verbs/verb.ts';
import { Touch } from '../../../../hands/touch.ts';
import type { SlotId } from '../../../../sim/index.ts';
import type { CarView } from '../../../car/view.ts';
import { SHOWN_LATER } from '../../../render/model.ts';
import { boxOf } from '../../../shop/things.ts';
import type { Thing } from '../../../shop/things.ts';
import type { Shop } from '../../shop.ts';

/** What the hands know the pad by. */
export const PAD = 'card';
/** Metres from the eye of somebody who stands: an arm, and a step. */
const REACH = 2.1;
/** Somebody who points at a car means the car, and not what one could use on it: the bonnet, the engine under it, a door. */
const ON_IT: ReadonlySet<string> = new Set(['engine', 'roof', 'bonnet', 'boot', 'door_fl', 'door_fr', 'door_rl', 'door_rr']);

/** Reused, because this is asked in every frame. */
const [ball, spot, hits] = [new Sphere(), new Vector3(), [] as Intersection[]];

export class Pointing {
  /** Told which part is meant. */
  meant: (slot: SlotId) => void = () => {};
  /** The pad on its nail, and its place there. */
  readonly #pad: Object3D;
  readonly #shop: Shop;
  readonly #takeDown: () => void;
  readonly #ray = new Raycaster(undefined, undefined, 0, REACH);
  #on = false;
  #car: { readonly view: CarView; readonly pieces: readonly Mesh[] } | null = null;

  /** `takes`: the pad comes off its nail. */
  constructor(shop: Shop, takes: () => void) {
    this.#shop = shop;
    // Whatever layer a part is drawn on, a finger finds it.
    this.#ray.layers.enableAll();
    this.#pad = shop.room.small.find('take:job_card');
    const box = boxOf(this.#pad, new Box3());
    this.#takeDown = shop.things.add({ name: 'card', box, ready: () => this.#pad.visible, use: takes });
    shop.hands.verbs.add({
      id: PAD, tool: PAD,
      grab: (under) => this.#grab(under),
      hover: () => null,
      leaves: () => { this.on = false; },
    } satisfies Verb);
  }

  /** Whether the pad is in the hand. */
  get on(): boolean {
    return this.#on;
  }

  set on(on: boolean) {
    this.#on = on;
    this.#pad.visible = !on;
    this.holds();
  }

  /** Whatever else has been put down or taken meanwhile: a hand that points holds nothing. */
  holds(): void {
    const { verbs } = this.#shop.hands;
    if (verbs.tool !== PAD && this.#on) verbs.take(PAD);
    else if (verbs.tool === PAD && !this.#on) verbs.take(null);
  }

  #grab(under: Under): ReturnType<Verb['grab']> {
    const { slot } = under;
    if (slot === null) return null;
    const { work } = this.#shop.hands.verbs;
    work.start(new Touch(work, under));
    return { click: { spec: {}, end: () => this.meant(slot) } };
  }

  /** What one points at there, or null. */
  under(ray: Ray): SlotId | null {
    const { hands: { verbs, on }, things } = this.#shop;
    if (on === null) return null;
    if (verbs.work.here) return verbs.under(ray).slot;
    const met = this.#met(on.view, ray);
    if (met === null || met.slot === null) return null;
    // Somebody who stands in the way is meant, and no part behind them.
    const thing = things.under(ray);
    return thing === null || ON_IT.has(thing.name) || met.far < farTo(thing, ray) ? met.slot : null;
  }

  /** Whether anything of the car is between an eye and what it looks for: a roof, a raised bonnet, a door. */
  hides(eye: Vector3, what: Vector3): boolean {
    const { on } = this.#shop.hands;
    const way = what.clone().sub(eye);
    const far = way.length();
    return on !== null && this.#met(on.view, new Ray(eye, way.divideScalar(far)), far) !== null;
  }

  /** The first of the car on the way, as it stands there with its doors open. No `slot`: only sheet metal, and nobody's part. */
  #met(view: CarView, { origin, direction }: Ray, reach = REACH): { readonly slot: SlotId | null; readonly far: number } | null {
    const ray = this.#ray;
    ray.set(origin, direction);
    ray.far = reach;
    // A car has a quarter of a million triangles. The balls they lie in are asked first, and nothing behind the nearest hit at all.
    const near: { mesh: Mesh; from: number }[] = [];
    for (const mesh of this.#piecesOf(view)) {
      const { center, radius } = ball.copy(mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld);
      if (ray.ray.distanceSqToPoint(center) <= radius * radius) near.push({ mesh, from: ray.ray.closestPointToPoint(center, spot).distanceTo(origin) - radius });
    }
    let met: { slot: SlotId | null; far: number } | null = null;
    for (const { mesh, from } of near.sort((a, b) => a.from - b.from)) {
      if (from > ray.far) break;
      const { slot } = view.whose(mesh);
      // What has come off, or lies under a lid, has its place there all the same.
      if (slot !== null && !view.sees(slot)) continue;
      hits.length = 0;
      mesh.raycast(ray, hits);
      for (const { distance } of hits) if (distance < ray.far) [met, ray.far] = [{ slot, far: distance }, distance];
    }
    return met;
  }

  /** All that a car is put together from. What is off it is still in there. */
  #piecesOf(view: CarView): readonly Mesh[] {
    if (this.#car?.view === view) return this.#car.pieces;
    const pieces: Mesh[] = [];
    view.root.traverse((mesh) => {
      if (!(mesh instanceof Mesh) || SHOWN_LATER.test(mesh.name)) return;
      // With both of them known three asks no triangle of anything the ray goes past.
      mesh.geometry.computeBoundingSphere();
      mesh.geometry.computeBoundingBox();
      pieces.push(mesh);
    });
    this.#car = { view, pieces };
    return pieces;
  }

  stop(): void {
    this.#takeDown();
  }
}

/** Metres to the box of a thing that the ray meets. */
function farTo({ box, on }: Thing, ray: Ray): number {
  const seen = on === undefined ? ray : ray.clone().applyMatrix4(on.matrixWorld.clone().invert());
  return box.containsPoint(seen.origin) ? 0 : seen.intersectBox(box, new Vector3())?.distanceTo(seen.origin) ?? Infinity;
}

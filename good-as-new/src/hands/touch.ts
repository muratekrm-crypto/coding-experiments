/**
 * Everything in the bay that can't be worked on can still be touched. A finger goes there, taps it,
 * and it sounds like what it is: a bolt ticks, a wing booms a little, a hose says nearly nothing.
 */
import { Raycaster, Vector3 } from 'three';
import type { Mesh, Object3D, Ray } from 'three';
import type { Foley } from '../audio/foley.ts';
import { CRAFT_NAMES } from '../world/render/craft.ts';
import type { CraftName } from '../world/render/craft.ts';
import { palmAt } from './arm.ts';
import type { Bench } from './bay.ts';
import { FINGER, TIP } from './holds.ts';
import type { Goal, Job } from './job.ts';
import type { Side } from './limb.ts';
import { reachFor } from './reach.ts';
import { AHEAD, RIGHT, STAND, asSeen } from './stand.ts';
import type { Work } from './work.ts';

export type Stuff = Parameters<Foley['knock']>[0];

const STUFF: Readonly<Partial<Record<CraftName, Stuff>>> = {
  paint: 'sheet', sheet: 'sheet', enamel: 'enamel', porcelain: 'enamel', cast: 'iron', rust: 'iron', steel: 'steel', chrome: 'steel', foil: 'steel', brass: 'brass',
  rubber: 'rubber', gasket: 'rubber', sponge: 'rubber', vinyl: 'rubber', lens: 'glass', wood: 'wood', wood_painted: 'wood', concrete: 'concrete', asphalt: 'concrete',
  felt: 'cloth', knit: 'cloth', weave: 'cloth', hair: 'cloth', rope: 'cloth', paper: 'cloth', cardboard: 'cloth',
};
/** Soft things have to be hit harder to be heard at all. */
const FORCE: Readonly<Partial<Record<Stuff, number>>> = { rubber: 0.5, cloth: 0.55, plastic: 0.34, wood: 0.3 };

/** Nothing lies on those that would fall off. */
const CLEAN: ReadonlySet<Stuff> = new Set(['glass', 'cloth']);

/** The way the back of a hand faces that stretches out a finger. */
export const BACK = asSeen(-0.1, 0.8, 0.6);
/** The same for a left one. */
const OTHER = asSeen(0.1, 0.8, 0.6);
/** Metres in front of a thing where the finger stops first. */
const BEFORE = 0.035;
/** Seconds for the ways there, and on it. */
const LATE = { near: 0.55, on: 0.16, stays: 0.09, back: 0.2 } as const;

export interface Found {
  readonly at: Vector3;
  readonly stuff: Stuff;
}

/** What something made of that sounds like. */
export const stuffOf = (craft: number | undefined): Stuff => STUFF[CRAFT_NAMES[craft ?? -1] ?? 'resin'] ?? 'plastic';

function first(ray: Ray, objects: readonly Object3D[]): { far: number; stuff: Stuff } | null {
  const hit = new Raycaster(ray.origin, ray.direction).intersectObjects([...objects], false)[0];
  if (hit === undefined) return null;
  return { far: hit.distance, stuff: stuffOf((hit.object as Mesh).geometry.getAttribute('mat')?.getX(hit.face!.a)) };
}

/**
 * Where a finger would get into something that goes round, or null. A fan has gaps between its blades
 * only as long as it stands: while the engine runs, all of it is one disc.
 */
export function whirl(bay: Bench, ray: Ray): Vector3 | null {
  let best: { far: number; at: Vector3 } | null = null;
  for (const wheel of bay.turning.values()) {
    const { geometry } = wheel as Mesh;
    if (geometry.boundingBox === null) geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    const { origin, direction } = ray.clone().applyMatrix4(wheel.matrixWorld.clone().invert());
    // Into the drum that it fills: through its face, or from above over its rim.
    const [across, along] = [direction.x ** 2 + direction.y ** 2, origin.x * direction.x + origin.y * direction.y];
    const inside = along ** 2 - across * (origin.x ** 2 + origin.y ** 2 - Math.max(max.x, max.y, -min.x, -min.y) ** 2);
    if (inside <= 0) continue;
    const [front, rear] = [min.z, max.z].map((z) => (z - origin.z) / direction.z).sort((a, b) => a - b) as [number, number];
    const way = Math.max(front, (-along - Math.sqrt(inside)) / across);
    if (way <= 0 || way >= Math.min(rear, (-along + Math.sqrt(inside)) / across)) continue;
    const at = wheel.localToWorld(origin.clone().addScaledVector(direction, way));
    const far = at.distanceTo(ray.origin);
    if (best === null || far < best.far) best = { far, at };
  }
  if (best === null) return null;
  // Its own blades, as they stand while nothing moves, aren't in the way of it.
  const before = bay.tris.meets(ray.origin, ray.direction, 1.6);
  return before !== null && before.far < best.far - 0.02 ? null : best.at;
}

/** What one sees there. Past the edge of the car it is the nearest thing on the way to its middle, since that is as far as an arm goes. */
export function whatIs(bay: Bench, { origin, direction }: Ray): Found {
  const middle = new Vector3(...STAND.to).sub(origin).normalize();
  for (let i = 0; ; i++) {
    const way = direction.clone().lerp(middle, i / 12).normalize();
    const still = bay.tris.meets(origin, way, 1.6);
    const moving = first({ origin, direction: way } as Ray, [...bay.turning.values(), bay.dish, bay.cloth]);
    if (still === null && moving === null && i < 12) continue;
    const near = moving !== null && moving.far < (still?.far ?? Infinity) + 0.004 ? moving : null;
    return {
      at: origin.clone().addScaledVector(way, near?.far ?? still?.far ?? 0.7),
      stuff: near?.stuff ?? stuffOf(still?.craft),
    };
  }
}

export class Touch implements Job {
  readonly side: Side;
  readonly #work: Work;
  readonly #found: Found;
  readonly #lean: Vector3;
  readonly #elbow: number;
  readonly #from: Vector3;
  #phase: 'near' | 'on' | 'back' = 'near';
  #time = 0;
  #knocked = false;

  constructor(work: Work, found: Found) {
    [this.#work, this.#found] = [work, found];
    this.side = found.at.clone().sub(new Vector3(...STAND.at)).dot(RIGHT) < -0.02 ? 'left' : 'right';
    const limb = work.limbs[this.side];
    const { lean, elbow, fore } = reachFor(limb.mirror(found.at.clone()), TIP, BACK, limb.shoulder(), work.bay.tris);
    [this.#lean, this.#elbow, this.#from] = [lean, elbow, limb.mirror(fore, true)];
  }

  leave(): void {}

  #next(phase: 'on' | 'back'): void {
    this.#phase = phase;
    this.#time = 0;
  }

  #knock(): void {
    this.#knocked = true;
    const { at, stuff } = this.#found;
    this.#work.foley.knock(stuff, FORCE[stuff] ?? 0.2, at.toArray());
    // Dust of thirty years.
    if (!CLEAN.has(stuff)) this.#work.crumbs(at, 2, 0.6);
    this.#work.note('touched', stuff);
  }

  step(dt: number, into: Goal): boolean {
    this.#time += dt;
    const { at } = this.#found;
    const mirror = this.side === 'left' ? -1 : 1;
    const back = this.side === 'left' ? OTHER : BACK;
    // It comes along its own arm, and a little from above.
    const away = this.#phase === 'near' ? BEFORE : this.#phase === 'on' ? 0 : BEFORE * 1.4;
    palmAt(at.clone().addScaledVector(this.#from, away).addScaledVector(AHEAD, -away * 0.5), TIP, back, this.#from, into, mirror);
    into.lean.copy(this.#lean);
    Object.assign(into, { where: this.#phase === 'on' ? 'touch' : this.#phase, hold: FINGER, closed: 1, elbow: this.#elbow });
    if (this.#phase === 'near' && (this.#work.there(0.012) || this.#time > LATE.near)) this.#next('on');
    else if (this.#phase === 'on') {
      if (!this.#knocked && (this.#work.there(0.004) || this.#time > LATE.on)) {
        this.#knock();
        this.#time = 0;
      } else if (this.#knocked && this.#time > LATE.stays) this.#next('back');
    } else if (this.#phase === 'back') return this.#time < LATE.back;
    return true;
  }
}

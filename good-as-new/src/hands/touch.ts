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
import { AHEAD, EYE, RIGHT, leanBy } from './bay.ts';
import type { Bay } from './bay.ts';
import type { Goal, Job } from './job.ts';
import type { Side } from './limb.ts';
import type { Work } from './work.ts';

type Stuff = Parameters<Foley['knock']>[0];

const STUFF: Readonly<Partial<Record<CraftName, Stuff>>> = {
  paint: 'sheet', sheet: 'sheet', enamel: 'enamel', porcelain: 'enamel', cast: 'iron', rust: 'iron', steel: 'steel', chrome: 'steel', foil: 'steel', brass: 'brass',
  rubber: 'rubber', gasket: 'rubber', sponge: 'rubber', vinyl: 'rubber', lens: 'glass', wood: 'wood', wood_painted: 'wood', concrete: 'concrete', asphalt: 'concrete',
  felt: 'cloth', knit: 'cloth', weave: 'cloth', hair: 'cloth', rope: 'cloth', paper: 'cloth', cardboard: 'cloth',
};
/** Soft things have to be hit harder to be heard at all. */
const FORCE: Readonly<Partial<Record<Stuff, number>>> = { rubber: 0.5, cloth: 0.55, plastic: 0.34, wood: 0.3 };

/** The tip of the first finger when it is stretched out, seen from the wrist, and the way the back of that hand faces. */
const TIP = new Vector3(-0.034, -0.033, -0.183);
const BACK = new Vector3(-0.1, 0.8, 0.6);
/** Metres an arm reaches without its owner leaning in, and how far they lean at most. */
const ARM = 0.56;
const LEANS = 0.7;
/** Metres in front of a thing where the finger stops first. */
const BEFORE = 0.035;
/** Seconds for the ways there, and on it. */
const LATE = { near: 0.55, on: 0.16, stays: 0.09, back: 0.2 } as const;

export interface Found {
  readonly at: Vector3;
  readonly stuff: Stuff;
  /** It goes round when the engine runs, and nobody puts a finger on that then. */
  readonly turns: boolean;
}

const stuffOf = (craft: number | undefined): Stuff => STUFF[CRAFT_NAMES[craft ?? -1] ?? 'resin'] ?? 'plastic';

function first(ray: Ray, objects: readonly Object3D[]): { far: number; stuff: Stuff; object: Object3D } | null {
  const hit = new Raycaster(ray.origin, ray.direction).intersectObjects([...objects], false)[0];
  if (hit === undefined) return null;
  return { far: hit.distance, stuff: stuffOf((hit.object as Mesh).geometry.getAttribute('mat')?.getX(hit.face!.a)), object: hit.object };
}

/** What one sees there. Past the edge of the car it is the nearest thing on the way to its middle, since that is as far as an arm goes. */
export function whatIs(bay: Bay, { origin, direction }: Ray): Found {
  const middle = new Vector3(...EYE.to).sub(origin).normalize();
  for (let i = 0; ; i++) {
    const way = direction.clone().lerp(middle, i / 12).normalize();
    const still = bay.tris.meets(origin, way, 1.6);
    const moving = first({ origin, direction: way } as Ray, [...bay.turning.values(), bay.dish, bay.cloth]);
    if (still === null && moving === null && i < 12) continue;
    const near = moving !== null && moving.far < (still?.far ?? Infinity) + 0.004 ? moving : null;
    return {
      at: origin.clone().addScaledVector(way, near?.far ?? still?.far ?? 0.7),
      stuff: near?.stuff ?? stuffOf(still?.craft),
      turns: near !== null && [...bay.turning.values()].includes(near.object as Mesh),
    };
  }
}

export class Touch implements Job {
  readonly side: Side;
  readonly #work: Work;
  readonly #found: Found;
  readonly #lean = new Vector3();
  readonly #from: Vector3;
  #phase: 'near' | 'on' | 'back' = 'near';
  #time = 0;
  #knocked = false;

  constructor(work: Work, found: Found) {
    [this.#work, this.#found] = [work, found];
    this.side = found.at.clone().sub(new Vector3(...EYE.at)).dot(RIGHT) < -0.02 ? 'left' : 'right';
    const limb = work.limbs[this.side];
    // As far in as it takes, and a little up, so that the sleeve comes over the front of the car.
    const far = limb.root(leanBy([0.05, 0.14, 0], this.#lean)).distanceTo(found.at);
    leanBy([0.05, 0.14, Math.min(LEANS, Math.max(0, far - ARM))], this.#lean);
    this.#from = limb.root(this.#lean).sub(found.at).normalize();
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
    this.#work.note('touched', stuff);
  }

  step(dt: number, into: Goal): boolean {
    this.#time += dt;
    const { at } = this.#found;
    const mirror = this.side === 'left' ? -1 : 1;
    const back = BACK.clone().setX(BACK.x * mirror);
    // It comes along its own arm, and a little from above.
    const away = this.#phase === 'near' ? BEFORE : this.#phase === 'on' ? 0 : BEFORE * 1.4;
    palmAt(at.clone().addScaledVector(this.#from, away).addScaledVector(AHEAD, -away * 0.5), TIP, back, this.#from, into, mirror);
    into.lean.copy(this.#lean);
    Object.assign(into, { where: this.#phase === 'on' ? 'touch' : this.#phase, pointing: 1, closed: 1 });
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

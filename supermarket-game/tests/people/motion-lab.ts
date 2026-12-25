/**
 * How calmly people move their hands, in Node: where both hands and the basket are beside the chest, in thirty pictures a
 * second of a day that a bot plays. `tools/lab-room.mjs --hands` prints it, `room.test.mjs` holds the limits.
 */
import { Vector3 } from 'three';
import type { Actor } from '../../src/render/people/actor';
import type { Sim } from '../../src/sim/types';
import { isInside, type Troupe } from './room-lab';

export const WHAT = ['left hand', 'right hand', 'basket'] as const;
export type What = (typeof WHAT)[number];

/** Pictures a second, and the ticks of the simulation that have three of them. */
const RATE = 30;
/** Something turns back if it goes so many metres one way and so many another within so many pictures. */
const BACK = { far: 0.12, within: 21 };

/** Metres per second that are counted as one. */
const STEP = 0.05;

export interface Motion {
  /** How many pictures were so fast beside the chest, in steps of STEP; how many there are, and the fastest (metres per second). */
  counts: Record<number, number>;
  pictures: number;
  most: number;
  /** Times it turned back. */
  turns: number;
}

export type Motions = Record<What, Motion>;
const still = (): Motion => ({ counts: {}, pictures: 0, most: 0, turns: 0 });
export const newMotions = (): Motions => ({ 'left hand': still(), 'right hand': still(), basket: still() });

export function addMotions(all: Motions, more: Motions): Motions {
  for (const what of WHAT) {
    const { counts, pictures, most, turns } = more[what];
    const sum = all[what];
    for (const [step, count] of Object.entries(counts)) sum.counts[Number(step)] = (sum.counts[Number(step)] ?? 0) + count;
    Object.assign(sum, { pictures: sum.pictures + pictures, most: Math.max(sum.most, most), turns: sum.turns + turns });
  }
  return all;
}

/** Metres per second that this part of all pictures does not go beyond. */
export function fastest({ counts, pictures }: Motion, part: number): number {
  let seen = 0;
  for (const step of Object.keys(counts).map(Number).toSorted((a, b) => a - b)) {
    seen += counts[step] as number;
    if (seen >= part * pictures) return (step + 1) * STEP;
  }
  return 0;
}
/** Times it turned back in a minute. */
export const turnsIn = ({ turns, pictures }: Motion): number => (turns * 60 * RATE) / Math.max(1, pictures);

/** Whether the last of these places is far back from one that was far away from an earlier one. */
function turnsBack(way: readonly Vector3[]): boolean {
  const last = way.at(-1) as Vector3;
  for (const [i, middle] of way.entries()) {
    const [backX, backY, backZ] = [last.x - middle.x, last.y - middle.y, last.z - middle.z];
    const back = Math.hypot(backX, backY, backZ);
    if (back < BACK.far) continue;
    for (const first of way.slice(0, i)) {
      const [x, y, z] = [middle.x - first.x, middle.y - first.y, middle.z - first.z];
      const far = Math.hypot(x, y, z);
      if (far >= BACK.far && x * backX + y * backY + z * backZ < -0.5 * far * back) return true;
    }
  }
  return false;
}

/** Watches the hands of everybody inside. Call `see` after every tick, instead of `follow`. */
export function watchHands(troupe: Troupe, sim: Sim, motions = newMotions(), tell?: (id: number, what: What, speed: number, isBack: boolean) => void): { motions: Motions; see(): void } {
  const ways = new Map<string, Vector3[]>();
  const { puppet } = troupe.kit;
  const places = new Map<number, Partial<Record<What, Vector3>>>();
  const chest = new Vector3();
  troupe.posed = (actor: Actor) => {
    const { body: { places: at, turns }, arms, index } = puppet;
    const joint = index.spine_03 as number;
    const { y: turned, w: rest } = turns[joint] as (typeof turns)[number];
    const { elements: e } = actor.place;
    // Which way the chest faces, however deep it bows.
    const heading = Math.atan2(e[8] as number, e[10] as number) + 2 * Math.atan2(turned, rest);
    chest.copy(at[joint] as Vector3).applyMatrix4(actor.place);
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const beside = (place: Vector3) => {
      const [x, y, z] = [place.x - chest.x, place.y - chest.y, place.z - chest.z];
      return new Vector3(x * cos - z * sin, y, x * sin + z * cos);
    };
    places.set(actor.id, {
      'left hand': beside((at[arms.l.hand] as Vector3).clone().applyMatrix4(actor.place)),
      'right hand': beside((at[arms.r.hand] as Vector3).clone().applyMatrix4(actor.place)),
      ...(actor.hasBasketOn && { basket: beside(new Vector3().setFromMatrixPosition(actor.hands.basket)) }),
    });
  };
  const picture = () => {
    for (const { id, x, z } of Object.values(sim.state.bodies)) {
      const now = places.get(id);
      for (const what of WHAT) {
        const key = `${id} ${what}`;
        const place = now?.[what];
        if (!place || !isInside({ x, z })) {
          ways.delete(key);
          continue;
        }
        const way = ways.get(key) ?? [];
        ways.set(key, way);
        const was = way.at(-1);
        way.push(place);
        if (way.length > BACK.within) way.shift();
        if (!was) continue;
        const speed = place.distanceTo(was) * RATE;
        const motion = motions[what];
        const step = Math.floor(speed / STEP);
        motion.counts[step] = (motion.counts[step] ?? 0) + 1;
        motion.pictures++;
        motion.most = Math.max(motion.most, speed);
        const isBack = turnsBack(way);
        if (isBack) {
          motion.turns++;
          way.splice(0, way.length - 1);
        }
        tell?.(id, what, speed, isBack);
      }
    }
    places.clear();
  };
  return {
    motions,
    see() {
      if (!Object.values(sim.state.bodies).some(isInside) && troupe.crowd.actors.size === 0) return;
      troupe.follow(sim);
      picture();
      for (const alpha of [1 / 3, 2 / 3]) {
        troupe.goOn(alpha);
        picture();
      }
    },
  };
}

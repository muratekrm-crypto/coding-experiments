/** Where everybody's eyes have been in the last seconds. Written down once per tick, whether anybody looks through the glasses or not. */
import { shelvesOf, type Shelf } from '../../sim/look/shelves';
import type { SimContext } from '../../sim/types';
import { TICK } from '../../app';

type World = Pick<SimContext, 'state' | 'derived'>;

/** The eyes rested on this slot. */
export interface Rest {
  shelf: Shelf;
  /** Seconds of the game's clock at which they came there. */
  from: number;
}

/** Something caught an eye. */
export interface Caught {
  who: number;
  shelf: Shelf;
  at: number;
  isWanted: boolean;
}

export interface Trails {
  tick(world: World): void;
  caught(world: World, who: number, slot: string, isWanted: boolean): void;
  forget(): void;
  /** Of each body, the oldest first; the last one is where they look now, if `isLooking`. */
  readonly rests: ReadonlyMap<number, Rest[]>;
  readonly marks: readonly Caught[];
  isLooking(id: number): boolean;
}

/** Seconds a thread and a mark stay. */
export const THREAD = 4;
export const MARK = 7;
/** More of them nobody can follow. */
const MOST = 9;

export const secondsOf = ({ state }: World) => state.tick * TICK;

export function createTrails(): Trails {
  const rests = new Map<number, Rest[]>();
  const looking = new Set<number>();
  let marks: Caught[] = [];

  return {
    rests,
    get marks() {
      return marks;
    },
    isLooking: (id) => looking.has(id),
    tick(world) {
      const { shoppers } = world.state;
      const now = secondsOf(world);
      const { byId } = shelvesOf(world);
      for (const id of rests.keys()) if (!shoppers[id]) rests.delete(id);
      looking.clear();
      for (const { id, gaze } of Object.values(shoppers)) {
        const shelf = gaze === null ? undefined : byId.get(gaze);
        const known = rests.get(id);
        if (shelf) {
          looking.add(id);
          if (!known) rests.set(id, [{ shelf, from: now }]);
          else if (known.at(-1)?.shelf !== shelf) known.push({ shelf, from: now });
        }
        if (!known) continue;
        // The first one goes when there are too many, or when the one after it is old itself.
        const old = known.findIndex((_, i) => known.length - i <= MOST && now - (known[i + 1]?.from ?? now) <= THREAD);
        known.splice(0, old);
      }
      if (marks.length > 0 && now - (marks[0] as Caught).at > MARK) marks = marks.filter(({ at }) => now - at <= MARK);
    },
    caught(world, who, slot, isWanted) {
      const shelf = shelvesOf(world).byId.get(slot);
      if (shelf) marks.push({ who, shelf, at: secondsOf(world), isWanted });
    },
    forget() {
      rests.clear();
      looking.clear();
      marks = [];
    },
  };
}

/**
 * What one can point at, as simple boxes made from the state. Each kind of thing is described once, in src/game/things
 * or wherever a feature lives, and handed to `ctx.player.things`. docs/architecture.md 7.12 shows how.
 */
import type { Ctx } from '../../app';
import type { Point } from '../../shared/grid';
import { TOWN } from '../../sim/nav/grid';

/** Kinds of things, and what tells one from another. Features add their own by declaration merging. */
export interface Targets {
  /** One stretch of a board for one product, by its name in the simulation: "12:3:0". */
  slot: { slot: string };
  /** The price tag in front of it. */
  tag: { slot: string };
  /** A carton or tray that stands somewhere. */
  carton: { carton: number };
  /** A free place for a carton in a rack. */
  place: { place: string };
  /** A piece of furniture as a whole, by its number. */
  furniture: { piece: number };
  /** The radio on a counter, by the number of the counter. */
  radio: { piece: number };
  /** Somebody, by the number of the body. */
  person: { body: number };
  /** A door that leads where one cannot walk to. */
  door: { door: string };
  /** Floor or pavement within reach. Where exactly is in `player.aim.at`. */
  floor: { kerb: boolean };
}

export type TargetKind = keyof Targets;
export type Target<K extends TargetKind = TargetKind> = { [P in K]: { kind: P } & Targets[P] }[K];

export interface Spot3 extends Point {
  y: number;
}

/** A box one can point at, turned around the upright axis like everything that stands. */
export interface AimBox extends Spot3 {
  /** null: only hides what is behind it. */
  target: Target | null;
  /** Middle to edge along its own x, up, and its own z. */
  halfW: number;
  halfH: number;
  halfD: number;
  /** Radians. */
  heading: number;
  /** Metres around it that still count as a hit. Small things get more of them. */
  margin?: number;
  /** One can point at it only from in front (its +z side) or from above, not through its back. */
  isOpenInFront?: boolean;
  /** It is a part of this piece of furniture, whose body does not hide it. */
  piece?: number;
  /** Does not hide what is behind it: a tag, a sign on glass. */
  isThin?: boolean;
  /** The point whose distance decides whether it is in reach; the simulation asks for the same one. Its middle unless given. */
  touch?: Spot3;
}

export interface Description {
  /** "Garden Peas" */
  title?: string;
  /** "18 of 40 · ƒ0.80" */
  detail?: string;
  /** All that is said while the hands are at it: "18 of 40". */
  brief?: string;
  /** Why something is not possible here is only told to whoever tries it. */
  isShy?: boolean;
}

export interface Thing<K extends TargetKind = TargetKind> {
  kind: K;
  /**
   * When its boxes are asked for again:
   * layout  rooms or furniture were changed
   * change  anything has happened: after every event and every tick
   * frame   it moves; give only what is near the player
   */
  asked: 'layout' | 'change' | 'frame';
  boxes(ctx: Ctx, alpha: number): Iterable<AimBox>;
  /** What the prompt says about it. Called in every frame while it is aimed at. */
  describe?(ctx: Ctx, target: Target<K>): Description | null;
  /**
   * All of its kind that lie close together, like the coins in a drawer: the words stand beside the whole of them, always in the
   * same place, and on this side if there is room.
   */
  among?(ctx: Ctx, target: Target<K>): { key: string; boxes: readonly AimBox[]; side?: 'left' | 'right' } | null;
  /** Buttons that have nothing to do with it are for this instead. */
  behind?(target: Target<K>): Target | null;
  /** Draws the outline around it; null takes it away. */
  mark?(ctx: Ctx, target: Target<K> | null): void;
}

/** Any kind, as the lists keep it. */
export type AnyThing = { [K in TargetKind]: Thing<K> }[TargetKind];

export const keyOf = (target: Target): string => Object.values(target).join(' ');
export const isSame = (a: Target | null, b: Target | null): boolean => a === b || (a !== null && b !== null && keyOf(a) === keyOf(b));

/** A box with what the ray needs, worked out once. */
export interface ReadyBox extends AimBox {
  sin: number;
  cos: number;
  /** Number of the search that has looked at it last. */
  seen: number;
}

export const ready = (box: AimBox): ReadyBox => ({ ...box, sin: Math.sin(box.heading), cos: Math.cos(box.heading), seen: 0 });

/** Boxes by the square metres of floor they lie over, for quick answers. */
interface Tiles {
  key: unknown;
  tiles: Map<number, ReadyBox[]>;
}

const WIDE = TOWN.x[1] - TOWN.x[0] + 8;
const tileOf = (x: number, z: number) => Math.floor(x - TOWN.x[0] + 4) + WIDE * Math.floor(z - TOWN.z[0] + 4);
/** The widest margin there is, or a ray could miss a box in the next tile. */
const EDGE = 0.2;

export interface Things {
  /** The same kind again takes the place of the earlier one. Returns a function that takes it away. */
  add<K extends TargetKind>(thing: Thing<K>): () => void;
  of<K extends TargetKind>(kind: K): Thing<K> | undefined;
  /** Something has happened: to be told before the next search. */
  changed(): void;
  /** Counts how often that was. */
  readonly version: number;
  /** From now on only what this says yes to can be pointed at, and the ray goes through everything else. null: all of it again. */
  only(wanted: ((target: Target) => boolean) | null): void;
  /** Another world. */
  forget(): void;
  /** All boxes along a line on the floor, each once. */
  along(ctx: Ctx, from: Point, direction: Point, far: number, alpha: number): readonly ReadyBox[];
}

export function createThings(): Things {
  const things = new Map<TargetKind, AnyThing>();
  const kept = new Map<TargetKind, Tiles>();
  let version = 0;
  let search = 0;
  let found: ReadyBox[] = [];
  let isWanted: ((target: Target) => boolean) | null = null;

  function lay(boxes: Iterable<AimBox>): Map<number, ReadyBox[]> {
    const tiles = new Map<number, ReadyBox[]>();
    for (const each of boxes) {
      const box = ready(each);
      const [sin, cos] = [Math.abs(box.sin), Math.abs(box.cos)];
      const reachX = box.halfW * cos + box.halfD * sin + EDGE;
      const reachZ = box.halfW * sin + box.halfD * cos + EDGE;
      for (let x = Math.floor(box.x - reachX); x <= Math.floor(box.x + reachX); x++) {
        for (let z = Math.floor(box.z - reachZ); z <= Math.floor(box.z + reachZ); z++) {
          const tile = tileOf(x, z);
          const others = tiles.get(tile);
          if (others) others.push(box);
          else tiles.set(tile, [box]);
        }
      }
    }
    return tiles;
  }

  function look(ctx: Ctx, thing: AnyThing, alpha: number): Map<number, ReadyBox[]> {
    // The simulation makes these lists anew whenever something is built or moved, but not for cartons.
    const key = thing.asked === 'layout' ? ctx.sim.derived.slots : version;
    const known = kept.get(thing.kind);
    if (known && known.key === key && thing.asked !== 'frame') return known.tiles;
    const tiles = lay(thing.boxes(ctx, alpha));
    kept.set(thing.kind, { key, tiles });
    return tiles;
  }

  return {
    add(thing) {
      const { kind } = thing;
      things.set(kind, thing as unknown as AnyThing);
      kept.delete(kind);
      return () => void (things.get(kind) === (thing as unknown as AnyThing) && things.delete(kind) && kept.delete(kind));
    },
    of: <K extends TargetKind>(kind: K) => things.get(kind) as unknown as Thing<K> | undefined,
    changed: () => void version++,
    get version() {
      return version;
    },
    only: (wanted) => void (isWanted = wanted),
    forget() {
      kept.clear();
      version++;
    },
    along(ctx, from, direction, far, alpha) {
      search++;
      found = [];
      const steps = Math.max(1, Math.ceil(far / 0.3));
      const tiles: number[] = [];
      for (let i = 0; i <= steps; i++) {
        const tile = tileOf(from.x + (direction.x * far * i) / steps, from.z + (direction.z * far * i) / steps);
        if (!tiles.includes(tile)) tiles.push(tile);
      }
      for (const thing of things.values()) {
        const all = look(ctx, thing, alpha);
        if (all.size === 0) continue;
        for (const tile of tiles) {
          for (const box of all.get(tile) ?? []) {
            if (box.seen === search) continue;
            box.seen = search;
            if (isWanted === null || (box.target !== null && isWanted(box.target))) found.push(box);
          }
        }
      }
      return found;
    },
  };
}

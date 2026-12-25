/**
 * Where one can walk in No. 14 and in front of it. What stands in the way are the nodes that the packs
 * call `solid`; the walls, the pit, the stairs and the loft are measures from docs/shop.md.
 *
 *     const ground = new Ground(moulds);
 *     ground.gate('car', carAt(0, 1.2, 0));            // something stands there now, or null
 *     ground.step(player);                             // every frame, before the player walks
 *
 * A floor has one height at every place, and over the office there are two. So there are two floors,
 * one below and one above, and on the stairs, where both are the same, one is taken for the other.
 */
import { Matrix4, Vector3 } from 'three';
import { SHOP, STREET } from '../../content/places/shop.ts';
import type { Dock } from '../camera/docks.ts';
import { Floor } from '../camera/floor.ts';
import type { FloorPlan, Ground as Level, Solid } from '../camera/floor.ts';
import type { Player } from '../camera/player.ts';
import { Space } from '../camera/space.ts';
import type { Block } from '../camera/space.ts';
import type { Mould } from '../render/model.ts';

const [LEFT, RIGHT, BACK, FRONT] = SHOP.bay;
const [DARK_LEFT, , DARK_BACK] = SHOP.dark;
const OUT = FRONT + 0.27;
const THICK = 0.4;
/** Under the roof and under a car one stoops, and for the eyes that is the same as a lower floor. */
const STOOP = { loft: 0.36, pit: 0.3 } as const;
/** Half way up the stairs. */
const TURN = 1;

const between = (x0: number, x1: number, z0: number, z1: number, more: { from?: number; to?: number } = {}): Solid =>
  ({ kind: 'box', at: [(x0 + x1) / 2, (z0 + z1) / 2], size: [x1 - x0, z1 - z0], ...more });

/** What nobody passes. Along the street it is a kerb for the feet, over which a head may lean. */
const KERB = { from: 0, to: 0.3 } as const;
const [WEST, EAST, , DRAIN] = STREET.apron;
const WALLS: readonly Solid[] = [
  between(RIGHT, RIGHT + THICK, BACK - THICK, OUT), between(LEFT - THICK, RIGHT + THICK, BACK - THICK, BACK),
  between(DARK_LEFT - THICK, LEFT, BACK - THICK, DARK_BACK), between(DARK_LEFT - THICK, DARK_LEFT, DARK_BACK, OUT),
  between(DARK_LEFT - THICK, SHOP.door.from, FRONT, OUT), between(SHOP.door.to, RIGHT + THICK, FRONT, OUT),
  between(WEST - THICK, WEST, OUT, DRAIN + THICK, KERB), between(EAST, EAST + THICK, OUT, DRAIN + THICK, KERB),
  between(WEST - THICK, EAST + THICK, DRAIN, DRAIN + THICK, KERB),
];
/** What nobody has called solid and still can't be walked through. */
const ALSO = /^(dark-sign|suitcase|wedding_photo|loft-(?!joists|railing).+)$/;
/** What hangs or juts out where a head would be, and has nothing solid under it. */
const HEADS: readonly Solid[] = [
  { kind: 'circle', at: [1.69, 4.75], r: 0.06, from: 0.9, to: 2 },       // the chain of the shutter
  { kind: 'circle', at: [0.9, -6.2], r: 0.06, from: 3.2, to: 3.7 },      // the bulb in the loft
  between(2.66, RIGHT, -0.29, 0.21, { from: 1.4, to: 1.8 }),             // the shelf for what one is given
  between(2.55, RIGHT, 1.55, 3.45, { from: 1.05, to: 2 }),       // the shelf with the headlamps
  between(LEFT, -2.36, -2.95, -2.4, { from: 1.4, to: 1.9 }),      // the radio
];

const [STEP_LEFT, STEP_RIGHT] = SHOP.stairs.x;
const [FOOT, HEAD] = SHOP.stairs.z;
const [PIT_LEFT, PIT_RIGHT] = SHOP.pit.x;
const [, PIT_STEPS] = SHOP.pit.z;
const LOFT = SHOP.loft.floor - STOOP.loft;
const PIT = -SHOP.pit.deep - STOOP.pit;
/** Three planks lie over the front of it. */
const PLANKS = -0.95;
const across = (x0: number, x1: number, z0: number, z1: number) => ({ at: [(x0 + x1) / 2, (z0 + z1) / 2], size: [x1 - x0, z1 - z0] }) as const;
const STAIRS: Level = { kind: 'stairs', ...across(STEP_LEFT, STEP_RIGHT, HEAD, FOOT), from: LOFT, to: 0 };
const BELOW: readonly Level[] = [
  STAIRS, { kind: 'level', ...across(PIT_LEFT, PIT_RIGHT, PLANKS, PIT_STEPS), y: PIT },
  { kind: 'stairs', ...across(PIT_LEFT, PIT_RIGHT, SHOP.pit.steps[0], SHOP.pit.steps[1]), from: PIT, to: 0 },
];
const ABOVE: readonly Level[] = [STAIRS, { kind: 'level', ...across(LEFT, RIGHT, BACK, HEAD), y: LOFT }];

/** Everything a pack calls solid, where it stands. The stairs are for walking up. */
export function solidsOf(mould: Mould): Solid[] {
  const places = mould.places();
  return mould.pack.nodes.flatMap(({ mesh, props, name }, i): Solid[] => {
    const { solid } = props as { solid?: boolean | 'round' };
    if (mesh === null || (!solid && !ALSO.test(name)) || name === 'stairs' || name.startsWith('trolley')) return [];
    const { low, high } = mould.mesh(mesh);
    return [solidOf(low, high, places[i]!, solid === 'round')];
  });
}

function solidOf(low: readonly number[], high: readonly number[], place: Matrix4, round: boolean): Solid {
  const at = new Vector3((low[0]! + high[0]!) / 2, (low[1]! + high[1]!) / 2, (low[2]! + high[2]!) / 2).applyMatrix4(place);
  const size = [high[0]! - low[0]!, high[1]! - low[1]!, high[2]! - low[2]!] as const;
  // What stands upright is a turned box, what leans against something is the box round that.
  const { elements: m } = place;
  const upright = m[5]! > 0.98;
  const [w, h, d] = upright ? size : ([0, 1, 2].map((row) => size.reduce((sum, one, i) => sum + Math.abs(m[i * 4 + row]!) * one, 0)) as [number, number, number]);
  const heights = { from: at.y - h / 2, to: at.y + h / 2 };
  if (round) return { kind: 'circle', at: [at.x, at.z], r: Math.max(w, d) / 2, ...heights };
  return { kind: 'box', at: [at.x, at.z], size: [w, d], turn: upright ? Math.atan2(m[8]!, m[0]!) : 0, ...heights };
}

/** A car on its wheels. One can lie down before it, but nobody walks under it. */
export function carAt(x: number, z: number, turn: number): Gate {
  return {
    solids: [{ kind: 'box', at: [x, z], size: [1.66, 4.02], turn, from: 0.25, to: 1.35 }],
    blocks: [{ at: [x, 0.62, z], size: [1.7, 0.75, 3.95], turn }, { at: [x + Math.sin(turn) * 0.45, 1.15, z + Math.cos(turn) * 0.45], size: [1.35, 0.5, 2.1], turn }],
  };
}

/** Something that isn't always there. */
export interface Gate {
  readonly solids?: readonly Solid[];
  /** Only a camera has to go round these. */
  readonly blocks?: readonly Block[];
}

export class Ground {
  /** Places to lean in. Whoever brings one puts it here. */
  readonly docks = new Map<string, readonly Dock[]>();
  readonly #solids: Solid[];
  readonly #gates = new Map<string, Gate>();
  #floors: readonly [Floor, Floor] | null = null;
  #above = false;

  constructor(moulds: readonly Mould[]) {
    this.#solids = [...WALLS, ...HEADS, ...moulds.flatMap(solidsOf)];
  }

  /** What came later than the building. */
  add(mould: Mould): void {
    this.#solids.push(...solidsOf(mould));
    this.#floors = null;
  }

  gate(name: string, gate: Gate | null): void {
    if (gate === null) this.#gates.delete(name);
    else this.#gates.set(name, gate);
    this.#floors = null;
  }

  /** The two floors as they are now. */
  get plans(): readonly [FloorPlan, FloorPlan] {
    const solids = [...this.#solids, ...[...this.#gates.values()].flatMap(({ solids: more = [] }) => more)];
    return [{ solids, ground: BELOW }, { solids, ground: ABOVE }];
  }

  /** Where somebody is put down, before anybody asks how high it is there. */
  put(player: Player, x: number, z: number, above: boolean): void {
    player.rig.walker.feet = above ? LOFT : 0;
    this.#floors = null;
    this.step(player);
    player.rig.walker.put(x, z);
  }

  /** Up in the loft. */
  get above(): boolean {
    return this.#above;
  }

  step({ rig }: Player): void {
    const above = rig.walker.feet > (this.#above ? TURN - 0.05 : TURN);
    if (this.#floors !== null && above === this.#above) return;
    this.#above = above;
    if (this.#floors === null) {
      const [below, over] = this.plans;
      this.#floors = [new Floor(below), new Floor(over)];
    }
    const floor = this.#floors[this.#above ? 1 : 0];
    rig.walker.floor = floor;
    rig.space = new Space(floor, [...this.#gates.values()].flatMap(({ blocks = [] }) => blocks));
  }
}

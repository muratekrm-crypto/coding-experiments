/** The whole house in use: every room, as many shelves as leave room for prams, all of it stocked. Built by commands. */
import { slotPacking } from '../data/fitting';
import { products } from '../data/index';
import type { FurnitureKind, RoomId, ShopStart } from '../data/types';
import type { Point, Turn } from '../shared/grid';
import { forward, headingOfTurn } from '../shared/heading';
import { chance, createRng, int, range } from '../shared/rng';
import { frontOf, slotId, type Spot } from '../sim/state/shop';
import type { CommandOf, CommandResult, CommandType, Sim } from '../sim/types';

/** What cannot be bought. */
export const bareShop: ShopStart = {
  rooms: {
    shop: { use: 'sales', floor: 'old_boards', wall: 'paint_oat' },
    back: { use: 'storage', floor: 'old_boards', wall: 'paint_paper' },
  },
  front: 'as_found',
  furniture: [{ kind: 'dots_counter', x: 6.25, z: -4 }, { kind: 'basket_stack', x: 7.75, z: -0.75, rot: 3 }],
  cartons: [],
};

/** Pieces of one kind side by side, one metre apart. `z` is one number for a row along x, `x` for a row along z. */
type Row = { kind: FurnitureKind; rot: Turn } & ({ x: number[]; z: number } | { x: number; z: number[] });

const wall = (rot: Turn, x: number, z: number[]): Row => ({ kind: 'wall_shelf', rot, x, z });
const wallAlongX = (rot: Turn, x: number[], z: number): Row => ({ kind: 'wall_shelf', rot, x, z });
const racks = (rot: Turn, x: number[], z: number): Row => ({ kind: 'storage_rack', rot, x, z });
const lamps = (x: number[], z: number): Row => ({ kind: 'pendant_lamp', rot: 0, x, z });

/** Low shelves in a line from left to right, with an end at both sides. */
function aisle(x: number[], z: number, ends = true): Row[] {
  const [first = 0, last = 0] = [x[0], x.at(-1)];
  const row: Row = { kind: 'low_aisle_shelf', rot: 0, x, z };
  return ends ? [row, { kind: 'aisle_end', rot: 3, x: [first - 0.75], z }, { kind: 'aisle_end', rot: 1, x: [last + 0.75], z }] : [row];
}

/** In the order in which the rooms can be had. */
const plan: [RoomId, Row[]][] = [
  ['shop', [
    wallAlongX(0, [0.5, 1.5, 2.5, 3.5, 4.5], -5.75),
    wall(1, 0.25, [-4.5, -3.5, -2.5, -1.5]),
    { kind: 'low_aisle_shelf', rot: 1, x: 2.5, z: [-3.5, -2.5] },
    { kind: 'aisle_end', rot: 0, x: [2.5], z: -1.75 },
    lamps([1.25, 3.75, 6.25], -2.25), lamps([1.25, 3.75, 6.25], -4.75),
  ]],
  ['back', [racks(2, [1.5, 2.5, 3.5, 4.5], -6.75), racks(0, [2, 6.5, 7.5], -9.25), { kind: 'cardboard_cage', rot: 2, x: [5.5], z: -6.75 }, lamps([2.25, 5.75], -8.25)]],
  ['tailor', [wallAlongX(0, [9, 14], -5.75), ...aisle([10.5, 11.5, 12.5], -4), ...aisle([10.5, 11.5, 12.5], -1.5, false), wall(1, 8.75, [-1]), wall(3, 14.25, [-1]), lamps([10.25, 12.75], -2.75), lamps([10.25, 12.75], -5.25)]],
  ['workroom', [wall(1, 8.75, [-10.5, -9.5]), wallAlongX(2, [9, 14], -6.75), wallAlongX(0, [14], -11.25), ...aisle([10.5, 11.5, 12.5], -9), lamps([10.25, 12.75], -7.75), lamps([10.25, 12.75], -10.25)]],
  ['yard', [
    wall(1, 0.25, [-14, -13, -12]),
    wallAlongX(2, [6.5, 7.5], -10.25),
    wallAlongX(0, [1, 2, 6.5, 7.5], -14.75),
    { kind: 'low_aisle_shelf', rot: 1, x: 2.5, z: [-12.5, -11.5] },
    { kind: 'low_aisle_shelf', rot: 1, x: 5.5, z: [-13, -12] },
    lamps([1.25, 4.25, 6.75], -11.75), lamps([1.25, 4.25, 6.75], -13.75),
  ]],
  ['terrace', []],
  ['corner', [wallAlongX(0, [15.5, 20], -5.75), ...aisle([17, 18, 19], -4), ...aisle([17, 18, 19], -1.5, false), wall(1, 15.25, [-1]), lamps([16.25, 19.25], -2.75), lamps([16.25, 19.25], -5.25)]],
  ['cornerback', [wall(3, 20.75, [-10.5, -9.5, -8.5, -7.5]), wallAlongX(2, [15.5], -6.75), wallAlongX(0, [15.5], -11.25), ...aisle([17, 18], -9), lamps([16.25, 19.25], -7.75), lamps([16.25, 19.25], -10.25)]],
  ['loft', [wallAlongX(0, [9, 14], -16.75), wallAlongX(2, [9, 14], -12.25), ...aisle([10.5, 11.5, 12.5], -14.5), lamps([10.25, 12.75], -13.25), lamps([10.25, 12.75], -15.75)]],
  ['bay', [racks(2, [0.5, 1.5, 6.5, 7.5], -15.75), { kind: 'storage_rack', rot: 1, x: 0.25, z: [-19, -18, -17] }, { kind: 'cardboard_cage', rot: 0, x: [6.5], z: -19.25 }, lamps([2.25, 5.75], -17.25)]],
  ['shed', [wallAlongX(0, [15.5, 16.5, 17.5, 18.5, 19.5, 20.5], -16.75), wall(3, 20.75, [-14.5, -13.5, -12.5]), ...aisle([17, 18], -14.5), lamps([16.25, 19.25], -13.25), lamps([16.25, 19.25], -15.75)]],
  ['cold', [racks(0, [9, 10, 11, 12, 13, 14], -21.25), { kind: 'storage_rack', rot: 3, x: 14.25, z: [-19.5, -18.5] }, lamps([10.25, 12.75], -19.75)]],
];

/** Every room but the two we begin with, all furniture, two cartons of everything, then the goods on the shelves. */
export function buildFullShop(sim: Sim): void {
  const must = <K extends CommandType>(command: CommandOf<K>): Extract<CommandResult<K>, { ok: true }> => {
    const result = sim.do(command);
    if (!result.ok) throw new Error(`${JSON.stringify(command)} was refused: ${result.reason}`);
    return result as Extract<CommandResult<K>, { ok: true }>;
  };
  const standAt = ({ x, z }: Point) => must({ type: 'player.pose', x, z, heading: Math.PI, pitch: 0, crouched: false });
  const inside = { x: 6.5, z: -1 };

  for (const [room, rows] of plan) {
    if (!(room in sim.state.shop.rooms)) must({ type: 'room.buy', room });
    for (const { kind, rot, x: across, z: along } of rows) {
      const places = Array.isArray(across) ? across.map((x) => ({ x, z: along as number })) : (along as number[]).map((z) => ({ x: across, z }));
      for (const place of places) must({ type: 'furniture.buy', kind, rot, ...place });
    }
  }

  // Everything is ordered in the evening and stands in the bay in the morning.
  const goods = products.all.filter(({ line }) => sim.state.orders.open.includes(line));
  for (const { id: product } of goods) must({ type: 'order.write', product, cartons: 1 });
  must({ type: 'order.send' });
  must({ type: 'order.repeat' });
  must({ type: 'order.send' });
  must({ type: 'clock.set', phase: 'evening' });
  must({ type: 'day.end' });
  const free = Object.values(sim.state.shop.furniture)
    .filter(({ kind }) => kind === 'storage_rack')
    .flatMap((piece) => [0, 1, 2, 3].flatMap((level) => [0, 1].map((index) => ({ place: slotId(piece.id, level, index), front: frontOf(piece, level, index) }))));
  for (const carton of Object.values(sim.state.shop.cartons).toReversed()) {
    const place = free.shift();
    if (!place || !('x' in carton.at)) break;
    standAt(carton.at);
    must({ type: 'carton.take', carton: carton.id });
    standAt(before(place.front));
    must({ type: 'carton.store', place: place.place });
  }

  const dice = createRng(sim.state.seed, 'full_shop');
  let next = 0;
  for (const piece of Object.values(sim.state.shop.furniture)) {
    piece.slots.forEach((slots, level) => {
      if (slots.length === 0) return;
      // Two slots side by side with the same goods, and every board something else.
      const { id: product } = goods[next++ % goods.length] as { id: string };
      const { capacity } = slotPacking(piece.kind, level, product);
      slots.forEach((_, index) => {
        const pulled = chance(dice, 0.3) ? int(dice, 0, Math.floor(capacity * 0.2)) : 0;
        const count = Math.max(1, Math.round((capacity - pulled) * range(dice, 0.7, 1)));
        must({ type: 'slot.fill', slot: slotId(piece.id, level, index), product, count, pulled });
      });
    });
  }
  standAt(inside);
}

/** Half a metre in front of a slot. */
function before({ x, z, rot }: Spot): Point {
  const ahead = forward(headingOfTurn(rot));
  return { x: x + ahead.x / 2, z: z + ahead.z / 2 };
}

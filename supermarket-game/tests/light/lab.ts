/** A solver with a house in it, and questions to its answers. */
import { finishes, floors, fronts, furniture, rooms } from '../../src/data/index';
import type { RoomId } from '../../src/data/types';
import type { House } from '../../src/render/building/house';
import { fromHalf, type Colours } from '../../src/render/light/harmonics';
import { createPlanner } from '../../src/render/light/plan';
import { BOTTOM, CELL, LAYERS, UP, type Plan, type Rgb, type Triple } from '../../src/render/light/scene';
import { skyOf, type Sky } from '../../src/render/light/sky';
import type { Lit } from '../../src/render/light/solver';
import { createHours, emptyHour } from '../../src/render/look/hours';
import { hours } from '../../src/render/look/base/hours';
import type { Piece, ShopState } from '../../src/sim/state/shop';
import { startPreset } from '../../src/test/presets';

const hourAt = createHours(hours);
export const GREY: Rgb = [0.6, 0.6, 0.6];

export function skyAt(hour: number): Sky {
  return skyOf(hourAt(hour, emptyHour()));
}

/** The same light from all directions, and no sun. */
export function evenSky(value: number): Sky {
  const all: Rgb = [value, value, value];
  return { sunward: [0, -1, 0], sun: [0, 0, 0], zenith: all, horizon: all, street: all, lamps: 0, outside: Array.from({ length: 12 }, (_, i) => (i % 4 === 3 ? value : 0)) };
}

/** Closed rooms from here to there along x, all 4 m deep, with walls of half a metre between them. */
export function closedRooms(...spans: [number, number][]): Plan {
  const last = Math.max(...spans.map(([, to]) => to));
  return {
    x: -0.5, z: -4.5, nx: (last + 1) / CELL, nz: 5 / CELL, outside: [], panes: [], things: new Float32Array(),
    spaces: spans.map(([from, to]) => ({ box: [from, BOTTOM, -4, to, BOTTOM + LAYERS * UP, 0], wall: GREY, floor: GREY, roof: GREY })),
  };
}

export function ball(x: number, y: number, z: number, strength = 1): Lit {
  return { from: [x, y, z], to: [x, y, z], colour: [strength, strength, strength], reach: 5, above: 0.2 };
}

/** What a white surface sends back that lies in this cell and looks to +x, −x, +y, −y, +z or −z. */
export function lightOn(colours: Colours, { x, z, nx, nz }: Plan, [px, py, pz]: Triple, axis: 0 | 1 | 2, sign: 1 | -1): Rgb {
  const [i, j, k] = [Math.floor((px - x) / CELL), Math.floor((py - BOTTOM) / UP), Math.floor((pz - z) / CELL)];
  const at = ((j * nz + k) * nx + i) * 4;
  return colours.map((list) => sign * fromHalf(list[at + axis] ?? 0) + fromHalf(list[at + 3] ?? 0)) as unknown as Rgb;
}

/** The mean of all directions, as bright as it looks. */
export function meanAt(colours: Colours, plan: Plan, place: Triple): number {
  const [above, below] = [lightOn(colours, plan, place, 1, 1), lightOn(colours, plan, place, 1, -1)];
  return [0.2126, 0.7152, 0.0722].reduce((sum, share, i) => sum + (share * ((above[i] ?? 0) + (below[i] ?? 0))) / 2, 0);
}

export function shopOf(preset: string): ShopState {
  return startPreset(preset).state.shop;
}

export function planFor(shop: ShopState): Plan {
  return createPlanner().plan(houseOf(shop), shop);
}

export function houseOf(shop: ShopState): House {
  const owned = (id: RoomId) => shop.rooms[id] !== undefined;
  const ours = rooms.all.map(({ id }) => id as RoomId).filter(owned);
  return {
    owned, front: fronts.get('as_found'), doors: new Set(),
    rooms: ours.map((id) => {
      const { floor, wall } = shop.rooms[id]!;
      return { spec: rooms.get(id), floor: floor ? floors.get(floor) : null, wall: wall ? finishes.get(wall) : null };
    }),
  };
}

export function piece(kind: Piece['kind'], x: number, z: number, rot: Piece['rot'] = 0): Piece {
  const { colours = [], levels = [] } = furniture.get(kind);
  return {
    id: 900 + Math.round(10 * x), kind, x, z, rot, on: true, colours: colours.map(({ inks }) => inks[0]!),
    slots: levels.map(({ slots = 0 }) => Array.from({ length: slots }, () => ({ product: null, count: 0, pulled: 0 }) as unknown as Piece['slots'][number][number])),
  };
}

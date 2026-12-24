/** From rooms, furniture and stock to boxes and panels for the solver. No kind is named here: all follows from the specs. */
import { cartonPacking, slotPacking } from '../../data/fitting';
import { furniture as specs, rooms, street } from '../../data/index';
import type { FurnitureSpec, Level, Outside, RoomId } from '../../data/types';
import { rotate, toWorld, type Span } from '../../shared/grid';
import { placeInRack, type Carton, type Piece, type ShopState } from '../../sim/state/shop';
import { blockAt, gapsOf, isOutside, type Gap, type House } from '../building/house';
import { inkColour } from '../material/inks';
import { BOTTOM, CELL, LAYERS, UP, type Box, type Pane, type Plan, type Rgb, type Space, type Things } from './scene';

const TOP = BOTTOM + LAYERS * UP;
const WALL = 0.5;
/** Metres of the street that get light from the shop, and of what lies left and right of our front. */
const AHEAD = 2.5;
const BESIDE = 1.5;
/** Metres of a yard behind our rear windows that the light has to know. */
const BEHIND = 0.5;
/** Goods and cartons of all kinds, seen from afar. */
const GOODS: Rgb = [0.42, 0.35, 0.28];
const CARD: Rgb = [0.45, 0.31, 0.18];
/** What glass and bars let through: a window, a door with boards below its glass, a roof. */
const CLEAR = { window: 0.8, door: 0.6, roof: 0.85 } as const;
const GLASS_FROM = 0.88;
/** Metres up to which the lower part of a wall reaches, in most rooms. */
const BOARDS = 1.1;
/** Cartons on the floor that do not reach higher are nothing to the light in a room. */
const LOW = 0.5;
/** A rack is made of posts and wire. */
const RACK = 0.2;
/** A full slot stops so much light at its front, and again in the middle. Goods have gaps, and are not as deep as the board. */
const FULL = 0.62;

export interface Planner {
  /** Goods or cartons stand otherwise than in the last plan, as far as light cares. */
  hasOtherStock(shop: ShopState): boolean;
  plan(house: House, shop: ShopState): Plan;
}

/** What a piece of furniture and its goods add, kept until it changes. */
interface Part {
  id: string;
  stock: string;
  things: Things;
}

export function createPlanner(): Planner {
  let parts = new Map<number, Part>();
  let known = '';

  return {
    hasOtherStock({ furniture, cartons }) {
      for (const piece of Object.values(furniture)) if (piece.slots.length > 0 && parts.get(piece.id)?.stock !== stockOf(piece)) return true;
      return cartonsOf(cartons) !== known;
    },
    plan(house, { furniture, cartons }) {
      known = cartonsOf(cartons);
      const next = new Map<number, Part>();
      for (const piece of Object.values(furniture)) {
        const id = [piece.kind, piece.x, piece.z, piece.rot, piece.colours].join(' ');
        const stock = stockOf(piece);
        const before = parts.get(piece.id);
        next.set(piece.id, before?.id === id && before.stock === stock ? before : { id, stock, things: Float32Array.from(thingsOf(piece).flat()) });
      }
      parts = next;
      const lists = [...parts.values()].map(({ things }) => things);
      lists.push(Float32Array.from(Object.values(cartons).flatMap((carton) => cartonOf(carton, furniture))));
      const things: Things = new Float32Array(lists.reduce((sum, { length }) => sum + length, 0));
      let at = 0;
      for (const list of lists) {
        things.set(list, at);
        at += list.length;
      }
      return { ...shellOf(house), things };
    },
  };
}

/** How full every slot is, as one text. */
function stockOf(piece: Piece): string {
  let text = '';
  for (let level = 0; level < piece.slots.length; level++) {
    for (let index = 0; index < (piece.slots[level]?.length ?? 0); index++) text += fullness(piece, level, index);
  }
  return text;
}

/** Where cartons stand, to a tenth of a metre. Low ones have nothing but their contact shade, or light would follow every one that is carried. */
function cartonsOf(cartons: ShopState['cartons']): string {
  let text = '';
  for (const { at, product } of Object.values(cartons)) {
    if (at.where === 'floor' && at.y + cartonPacking(product).h > LOW) text += `${product}${at.x.toFixed(1)},${at.y.toFixed(1)},${at.z.toFixed(1)} `;
    else if (at.where === 'rack') text += `${at.piece}:${at.level}:${at.index} `;
  }
  return text;
}

/** Out of doors: the street, and a yard as long as nobody has bought it and put a roof of glass over it. */
function isOpenAir(side: RoomId | Outside, owned: (id: RoomId) => boolean): boolean {
  if (isOutside(side)) return side === 'street' || side === 'side_street';
  return rooms.get(side).roof === 'glass' && !owned(side);
}

/** Rooms, windows and doors. */
function shellOf(house: House): Omit<Plan, 'things'> {
  const inner = house.rooms.filter(({ spec }) => spec.use !== 'outside');
  const [xs, zs] = [inner.map(({ spec }) => spec.x), inner.map(({ spec }) => spec.z)];
  const [x0, x1] = [Math.min(...xs.map(([from]) => from)) - WALL, Math.max(...xs.map(([, to]) => to)) + WALL];
  const [z0, z1] = [Math.min(...zs.map(([from]) => from)) - WALL, Math.max(...zs.map(([, to]) => to)) + WALL];
  const yards = rooms.all.filter(({ id, x: [from, to], z: [, front] }) => isOpenAir(id, house.owned) && from < x1 && to > x0 && front >= z0);
  const [x, z] = [x0 - BESIDE, Math.min(z0, ...yards.map(({ z: [, front] }) => front - BEHIND))];
  const far = Math.max(x1 + BESIDE, x1 >= street.sideStreet[0] ? x1 + AHEAD : 0);
  const outside: Box[] = [[x, BOTTOM, street.pavement[0], far, 9, z1 + AHEAD], [street.sideStreet[0], BOTTOM, z, Math.max(far, street.sideStreet[0]), 9, z1 + AHEAD]];
  for (const yard of yards) outside.push([yard.x[0], BOTTOM, yard.z[0], yard.x[1], 9, yard.z[1]]);

  const white = inkColour('milk');
  const spaces: Space[] = inner.map(({ spec, floor, wall }) => ({
    box: [spec.x[0], BOTTOM, spec.z[0], spec.x[1], TOP, spec.z[1]],
    wall: inkColour(wall?.ink ?? 'paper'), ...(wall?.low && { low: { ink: inkColour(wall.low), up: BOARDS } }), floor: inkColour(floor?.ink ?? 'steel'), roof: spec.roof === 'ceiling' ? white : inkColour('pine'),
  }));
  const panes: Pane[] = inner.filter(({ spec }) => spec.roof === 'glass').map(({ spec }) => ({ box: [spec.x[0], TOP, spec.z[0], spec.x[1], TOP, spec.z[1]], clear: CLEAR.roof }));
  for (const gap of gapsOf(house.owned)) addHole(gap, house.owned, spaces, panes);
  return { x, z, nx: Math.round((far - x) / CELL), nz: Math.round((z1 + AHEAD - z) / CELL), outside, spaces, panes };
}

/** The depth of a doorway or a window is a small room of its own. Boards in doors that lead out stop all light. */
function addHole(gap: Gap, owned: (id: RoomId) => boolean, spaces: Space[], panes: Pane[]): void {
  const { sides, span, wall, opening: { kind, sill, top } } = gap;
  const ours = sides.filter((side) => !isOutside(side) && owned(side));
  const leadsOut = sides.some((side) => isOpenAir(side, owned));
  if (ours.length === 0 || (ours.length === 1 && !leadsOut)) return;
  const at = (y: Span, through: Span): Box => {
    const { x, z } = blockAt(gap, span, y, through);
    return [x[0], y[0], z[0], x[1], y[1], z[1]];
  };
  spaces.push({ box: at([sill === 0 ? BOTTOM : sill, top], wall), wall: inkColour('milk'), floor: inkColour(sill === 0 ? 'sand' : 'oak'), roof: inkColour('milk') });
  if (!leadsOut) return;
  const outer = isOpenAir(sides[1], owned) ? wall[1] : wall[0];
  panes.push({ box: at([sill === 0 ? BOTTOM : sill, top], [outer, outer]), clear: kind === 'window' ? CLEAR.window : CLEAR.door });
  if (kind === 'door') panes.push({ box: at([BOTTOM, GLASS_FROM], [outer, outer]), clear: 0 });
}

/** Ten numbers for each board and panel, see Things. */
function thingsOf(piece: Piece): number[][] {
  const spec = specs.get(piece.kind);
  const { w, d, h, levels = [], sight, stands } = spec;
  const [frame = GOODS, boards = frame] = piece.colours.map(inkColour);
  /** A box in the terms of somebody in front of one side of the piece. */
  const at = (x: Span, y: Span, z: Span, side: Level['side'] = 0): Box => {
    const [a, b] = [0, 1].map((i) => toWorld(rotate({ x: x[i] as number, z: z[i] as number }, side), piece)) as [{ x: number; z: number }, { x: number; z: number }];
    return [Math.min(a.x, b.x), y[0], Math.min(a.z, b.z), Math.max(a.x, b.x), y[1], Math.max(a.z, b.z)];
  };
  if (levels.length === 0) {
    // Lamps, signs and clocks are too slight to matter.
    return stands === 'floor' || stands === 'wall' ? [[...at([-w / 2, w / 2], [BOTTOM, sight], [-d / 2, d / 2]), ...frame, 1]] : [];
  }
  const cover = spec.storage === 'carton' ? RACK : 1;
  const foot = stands === 'hung' ? (spec.bottom ?? 0) : BOTTOM;
  const things: number[][] = [-w / 2, w / 2].map((x) => [...at([x, x], [foot, h], [-d / 2, d / 2]), ...frame, cover]);
  const back = backOf(spec);
  things.push([...at([-w / 2, w / 2], [foot, h], [back, back]), ...frame, cover]);
  const hasTop = levels.every((level) => level.y + level.h <= h + 0.001);
  if (hasTop) things.push([...at([-w / 2, w / 2], [h, h], [-d / 2, d / 2]), ...boards, cover]);
  levels.forEach((level, number) => {
    const { side, y, h: high, w: wide, d: deep, front, slots = 0 } = level;
    things.push([...at([-w / 2, w / 2], [y, y], [front - deep, front], side), ...boards, cover === 1 ? 1 : 0.6]);
    for (let index = 0; index < slots; index++) {
      const stop = FULL * fullness(piece, number, index);
      if (stop === 0) continue;
      const x: Span = [(index / slots - 0.5) * wide, ((index + 1) / slots - 0.5) * wide];
      for (const z of [front, front - deep / 2]) things.push([...at(x, [y, y + high], [z, z], side), ...GOODS, stop]);
      for (const edge of x) things.push([...at([edge, edge], [y, y + high], [front - deep, front], side), ...GOODS, stop / 2]);
    }
  });
  return things;
}

/** Where the back panel is: in the middle of a piece with two sides, or behind the boards. */
function backOf({ levels = [] }: FurnitureSpec): number {
  const isTwoSided = levels.some(({ side }) => side !== (levels[0] as Level).side);
  return isTwoSided ? 0 : Math.min(...levels.map(({ front, d }) => front - d));
}

/** Empty 0, a few 0.35, half 0.7, full 1. Light does not care about a single tin, and nobody wants to solve for each. */
export function fullness({ kind, slots }: Piece, level: number, index: number): number {
  const slot = slots[level]?.[index];
  if (!slot?.product || slot.count === 0) return 0;
  const share = slot.count / slotPacking(kind, level, slot.product).capacity;
  if (share < 0.3) return 0.35;
  return share < 0.75 ? 0.7 : 1;
}

function cartonOf({ product, at }: Carton, furniture: ShopState['furniture']): number[] {
  const { w, d, h } = cartonPacking(product);
  let place: { x: number; y: number; z: number };
  if (at.where === 'floor' && at.y + h > LOW) place = { ...at, y: 0 };
  else if (at.where === 'rack') {
    const piece = furniture[at.piece];
    if (!piece) return [];
    place = placeInRack(piece, at.level, at.index);
  } else return [];
  // However it is turned: about as wide as it is deep. A stack reaches down to the floor.
  const half = (w + d) / 4;
  const { x, y, z } = place;
  const top = (at.where === 'floor' ? at.y : y) + h;
  return [x - half, y === 0 ? BOTTOM : y, z - half, x + half, top, z + half, ...CARD, 0.9];
}

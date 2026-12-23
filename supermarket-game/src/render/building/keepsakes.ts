/**
 * What Dot left behind: things that were used, loved and forgotten, each where somebody would have put it down. They were
 * here before the shop was ours, so they are only in its first room and in the store behind it. They stand where nobody
 * walks: at walls, above every shelf, on the sill, in corners. Furniture always comes first: what is in its way is put
 * aside, and is back as soon as there is room again.
 */
import { furniture as specs, CEILING } from '../../data/index';
import type { Ink, RoomSpec } from '../../data/types';
import type { Span } from '../../shared/grid';
import type { Piece } from '../../sim/state/shop';
import { BEAM, beamsOf } from './ceiling';
import { characterOf } from './character';
import type { Fitting } from './fittings';
import { gapsOf, sidesOf, type Gap, type House, type Side } from './house';
import { paperOn } from './marks';
import { FRAME_WIDTH, FRONT, PLASTER } from './measures';
import { allGaps, freeOf, nichesOf } from './niches';
import { atWall, boxOnWall, cuts, doorBetween, isFree, without, type Box } from './places';

interface Size {
  /** Along the wall. */
  wide: number;
  /** From the lowest point of its shape to the highest, where 0 is what it stands on or its lower edge. */
  up: Span;
  deep: number;
  /** Of its parts that are not of one colour everywhere. */
  inks?: readonly Ink[];
}

/** As in art/building/keepsakes. */
export const SIZES = {
  keep_bracket: { wide: 0.029, up: [0, 0.2], deep: 0.222, inks: ['bottle'] },
  keep_boat: { wide: 0.691, up: [0, 0.588], deep: 0.202, inks: ['tomato', 'navy', 'teal'] },
  keep_tea: { wide: 0.92, up: [0, 0.35], deep: 0.212, inks: ['teal', 'mustard', 'paper'] },
  keep_baskets: { wide: 0.598, up: [0, 0.516], deep: 0.296, inks: ['sand', 'clay'] },
  keep_lantern: { wide: 0.208, up: [0, 0.489], deep: 0.208 },
  keep_biscuits: { wide: 0.362, up: [0, 0.415], deep: 0.281, inks: ['paper', 'coral', 'tomato'] },
  keep_oil: { wide: 0.456, up: [0, 0.413], deep: 0.23, inks: ['moss', 'plum', 'apricot'] },
  keep_demijohn: { wide: 0.4, up: [0, 0.5], deep: 0.322, inks: ['sand', 'clay'] },
  keep_jug: { wide: 0.519, up: [-0.265, 0.448], deep: 0.29 },
  keep_vob: { wide: 0.363, up: [0, 0.418], deep: 0.168, inks: ['oat', 'bottle', 'leaf'] },
  keep_jars: { wide: 0.436, up: [0, 0.288], deep: 0.185, inks: ['sea', 'berry', 'mustard'] },
  keep_bunting: { wide: 0.436, up: [-0.247, 0.259], deep: 0.291, inks: ['tomato', 'mustard', 'teal'] },
  keep_weights: { wide: 0.528, up: [0, 0.156], deep: 0.149 },
  keep_phone: { wide: 0.255, up: [0, 0.407], deep: 0.11 },
  keep_pad: { wide: 0.262, up: [0.02, 0.282], deep: 0.026, inks: ['teal'] },
  keep_numbers: { wide: 0.19, up: [0, 0.166], deep: 0.002, inks: ['soot'] },
  keep_certificate: { wide: 0.25, up: [0, 0.32], deep: 0.024, inks: ['brass'] },
  keep_crate: { wide: 0.44, up: [0, 0.33], deep: 0.3 },
  keep_chart: { wide: 1.25, up: [0, 0.85], deep: 0.026, inks: ['paper', 'sky', 'steel'] },
  keep_marks: { wide: 0.05, up: [0, 1.22], deep: 0.002, inks: ['soot'] },
  keep_twine: { wide: 0.178, up: [0, 1.48], deep: 0.178, inks: ['sand'] },
  keep_plants: { wide: 0.566, up: [0, 0.302], deep: 0.194, inks: ['oat', 'bottle'] },
  keep_blanket: { wide: 0.546, up: [0, 0.088], deep: 0.26 },
  keep_barometer: { wide: 0.3, up: [0, 0.3], deep: 0.045 },
  keep_umbrellas: { wide: 0.315, up: [0, 0.823], deep: 0.203, inks: ['berry'] },
  keep_timetable: { wide: 0.3, up: [0, 0.42], deep: 0.02, inks: ['paper'] },
  keep_cartons: { wide: 1.241, up: [0, 0.373], deep: 0.284 },
  keep_ledgers: { wide: 0.418, up: [0, 0.305], deep: 0.2, inks: ['berry', 'navy'] },
  keep_lighthouse: { wide: 0.19, up: [0, 0.24], deep: 0.02 },
  keep_shoes: { wide: 0.22, up: [0, 0.076], deep: 0.257, inks: ['plum', 'walnut'] },
  keep_sign: { wide: 1.82, up: [0, 0.455], deep: 0.181, inks: ['bottle', 'walnut', 'teal'] },
} as const satisfies Record<string, Size>;
export type Keepsake = keyof typeof SIZES;

function inksOf(shape: Keepsake): Pick<Fitting, 'inks'> {
  const { inks }: Size = SIZES[shape];
  return inks ? { inks } : {};
}

/** The boards: above every shelf one can buy, below the picture rail. */
const BOARD = { thick: 0.028, deep: 0.3, long: 1.6 } as const;
/** What has to be free for a board, from its upper side: the irons below and the things on it. */
const CLEAR: Span = [-0.27, 0.5];
const LEAST = 0.6;
/** From one iron to the next at most, and from the end of a board to the first. */
const IRONS = { apart: 0.95, end: 0.17 } as const;

const middleOf = ([from, to]: Span) => (from + to) / 2;
const at = (middle: number, wide: number): Span => [middle - wide / 2, middle + wide / 2];

export function keepsakesOf(house: House, shop: RoomSpec, store: RoomSpec | null, pieces: readonly Piece[], boxes: readonly Box[]): Fitting[] {
  const found: Fitting[] = [];
  /** At a wall, its back on the plaster, if nothing is in the way. `from`: how far its back is from the plaster. */
  const put = (shape: Keepsake, side: Side, along: number, y: number, from = 0): boolean => {
    const { wide, up, deep } = SIZES[shape];
    if (!isFree(boxOnWall(side, along, { wide, up: [y + up[0], y + up[1]], deep: deep + from }), boxes)) return false;
    found.push({ shape, ...atWall(side, along, y, from + deep / 2), ...inksOf(shape) });
    return true;
  };

  const sides = sidesOf(shop, allGaps());
  const [back, street, left, right] = sides as [Side, Side, Side, Side];
  highShelf(back, left);
  const [, toStore] = doorBetween(sides, shop, 'storage') ?? [];
  if (toStore) behindTheCounter(back, toStore);
  overTheCounter();
  atTheStreet();
  if (store) upstairs(store);
  return found;

  /** One long board that goes round a corner, and on it what nobody could throw away: groups, with room between them. */
  function highShelf(along: Side, round: Side): void {
    const top = 2.45;
    // Both walls are measured from the corner in which they meet. In every group one large thing that one knows by its outline
    // from the door, and small ones close to it. Each keeps its place, whatever becomes of the rest.
    const doors = (side: Side): Span[] => side.gaps.filter(({ opening: { sill } }) => sill === 0).map(({ span: [from, to] }) => [from - FRAME_WIDTH, to + FRAME_WIDTH]);
    const paper = paperOn(shop.id, round).map(([from, to]): Span => [from - 0.12, to + 0.12]);
    boards(round, [round.span[0] + BOARD.deep, firstOf([...paper, ...doors(round)], round.span[1])], top, [
      ['keep_baskets', 0.62, 0.04], ['keep_tea', 1.52], ['keep_boat', 2.52, -0.05],
    ]);
    boards(along, [along.span[0], firstOf(doors(along), along.span[1]) - 0.1], top, [
      ['keep_lantern', 0.46, 0.5], ['keep_biscuits', 0.8], ['keep_oil', 1.25, 0.04],
      ['keep_weights', 2.1, -0.09],
      ['keep_demijohn', 2.82, 0.12], ['keep_vob', 3.24, -0.07],
      ['keep_jars', 3.94, 0.06], ['keep_jug', 4.44],
      ['keep_bunting', 5.09],
    ]);
  }

  /**
   * Boards on irons between whatever hangs on this wall, with things on them. Each thing has its distance from the beginning
   * of the wall, and how far it is turned: they were put back in a hurry.
   */
  function boards(side: Side, range: Span, top: number, things: readonly (readonly [Keepsake, number, number?])[]): void {
    const start = side.span[0];
    const high: Span = [top + CLEAR[0], top + CLEAR[1]];
    const taken = boxes.flatMap((box): Span[] => {
      const wall = boxOnWall(side, middleOf(range), { wide: range[1] - range[0], up: high, deep: BOARD.deep });
      if (!cuts(box.x, wall.x) || !cuts(box.y, wall.y) || !cuts(box.z, wall.z)) return [];
      const [from, to] = side.axis === 2 ? box.x : box.z;
      return [[from - 0.08, to + 0.08]];
    });
    for (const [from, to] of without(range, taken)) {
      const length = to - from;
      if (length < LEAST) continue;
      const count = Math.max(1, Math.round(length / BOARD.long));
      const long = length / count;
      for (let i = 0; i < count; i++) found.push({ shape: 'keep_plank', ...atWall(side, from + long * (i + 0.5), top - BOARD.thick, BOARD.deep / 2), long: long - 0.003 });
      const here = things.map(([shape, away, turn = 0]) => ({ shape, along: start + away, turn })).filter(({ shape, along }) => along - SIZES[shape].wide / 2 >= from - 1e-6 && along + SIZES[shape].wide / 2 <= to + 1e-6);
      for (const { shape, along, turn } of here) {
        const place = atWall(side, along, top, Math.max(BOARD.deep / 2, SIZES[shape].deep / 2 + 0.012));
        found.push({ shape, ...place, heading: place.heading + turn, ...inksOf(shape) });
      }
      // Irons give way to what hangs down in front of them.
      const hanging = here.filter(({ shape }) => SIZES[shape].up[0] < 0).map(({ shape, along }) => at(along, SIZES[shape].wide));
      const parts = Math.max(1, Math.ceil((length - 2 * IRONS.end) / IRONS.apart));
      for (let i = 0; i <= parts; i++) {
        const wanted = from + IRONS.end + ((length - 2 * IRONS.end) * i) / parts;
        const inWay = hanging.find((one) => cuts(one, at(wanted, 0.04)));
        const place = !inWay ? wanted : wanted - inWay[0] < inWay[1] - wanted ? inWay[0] - 0.02 : inWay[1] + 0.02;
        found.push({ shape: 'keep_bracket', ...atWall(side, place, top - BOARD.thick - SIZES.keep_bracket.up[1], SIZES.keep_bracket.deep / 2), ...inksOf('keep_bracket') });
      }
    }
  }

  /** One group in the corner beside the door to the back: the telephone with all it needs, and what a child left there. */
  function behindTheCounter(side: Side, gap: Gap): void {
    // The corner that is nearer to the door. `way`: from the door to the corner.
    const way = side.span[1] - gap.span[1] < gap.span[0] - side.span[0] ? 1 : -1;
    const wall = way === 1 ? right : left;
    const corner = wall.span[0];
    if (put('keep_phone', wall, corner + 0.42, 1.33)) {
      put('keep_pad', wall, corner + 0.69, 1.27);
      put('keep_numbers', wall, corner + 0.665, 1.585);
    }
    // Opposite the counter's long side, as long as nobody has broken through there.
    const chart = at(corner + 2.65, SIZES.keep_chart.wide);
    const today = sidesOf(shop, gapsOf(house.owned)).find(({ axis, sign }) => axis === wall.axis && sign === wall.sign);
    if (today && freeOf(today, FRAME_WIDTH).some(([from, to]) => from <= chart[0] && to >= chart[1])) put('keep_chart', wall, middleOf(chart), 1.33);
    put('keep_crate', wall, corner + 0.29, 0, -PLASTER + 0.004);
    const edge = gap.span[way === 1 ? 1 : 0];
    put('keep_certificate', side, (edge + way * FRAME_WIDTH + side.span[way === 1 ? 1 : 0]) / 2, 1.5);
    // On the flat of the frame, which is a little lower than its outer edge.
    put('keep_marks', side, edge + way * 0.043, 0.3, FRONT - 0.007 - PLASTER);
  }

  /** Twine hangs from the beam that crosses the counter, on the side of the one who works there. */
  function overTheCounter(): void {
    const { up: [, high], wide } = SIZES.keep_twine;
    const y = CEILING - BEAM.deep - high;
    for (const piece of pieces) {
      const { till } = specs.get(piece.kind);
      const box = boxes[pieces.indexOf(piece)];
      if (!till || !box) continue;
      const beam = beamsOf(shop, characterOf(shop)).find((x) => x > box.x[0] + wide && x < box.x[1] - wide);
      if (beam === undefined) continue;
      const z = middleOf(box.z);
      const space: Box = { x: at(beam, wide), y: [box.y[1], CEILING], z: at(z, wide) };
      if (!cuts(box.z, shop.z) || !isFree(space, boxes)) continue;
      found.push({ shape: 'keep_twine', x: beam, y, z, heading: 0, ...inksOf('keep_twine') });
      return;
    }
  }

  /** On the sill and beside the door: what everybody sees who comes in. The middle of the sill is for goods. */
  function atTheStreet(): void {
    const window = street.gaps.find(({ opening: { kind } }) => kind === 'window');
    if (window) {
      const y = window.opening.sill + 0.02;
      // The sill lies in the thickness of the wall.
      const inside = (shape: Keepsake, along: number) => put(shape, street, along, y, -0.012 - PLASTER - 0.285);
      inside('keep_plants', window.span[1] - 0.4);
      const warm = nichesOf(shop).find(({ holds }) => holds === 'radiator');
      if (warm) inside('keep_blanket', middleOf(warm.along));
    }
    const door = street.gaps.find(({ opening: { kind } }) => kind === 'door');
    if (!door) return;
    // Between the door and the corner behind it.
    const corner = street.span[1];
    const from = door.span[1] + FRAME_WIDTH;
    put('keep_barometer', street, from + (corner - from) * 0.45, 1.44);
    put('keep_umbrellas', street, corner - 0.2, 0, -PLASTER);
    put('keep_timetable', right, right.span[1] - 0.72, 1.36);
  }

  /** The way up to the flat: a board over the door, a photograph and her shoes beside it. And the first sign, wherever a wall is long enough. */
  function upstairs(room: RoomSpec): void {
    const walls = sidesOf(room, allGaps());
    const [side, gap] = walls.flatMap((wall) => wall.gaps.filter(({ sides: beyond }) => beyond.includes('flat')).map((one) => [wall, one] as const))[0] ?? [];
    if (side && gap) {
      const middle = middleOf(gap.span);
      const start = side.span[0];
      boards(side, at(middle, 1.94), gap.opening.top + 0.3, [['keep_ledgers', middle - 0.73 - start], ['keep_cartons', middle + 0.27 - start]]);
      const beside = gap.span[1] + FRAME_WIDTH;
      put('keep_lighthouse', side, beside + 0.28, 1.47);
      put('keep_shoes', side, beside + 0.2, 0, -PLASTER + 0.02);
    }
    // The openings that are there today: tomorrow it moves on, or it goes.
    const { wide } = SIZES.keep_sign;
    const [behind, front, one, other] = sidesOf(room, gapsOf(house.owned)) as [Side, Side, Side, Side];
    for (const wall of [other, behind, one, front]) {
      const taken = nichesOf(room).filter((niche) => niche.side.axis === wall.axis && niche.side.sign === wall.sign).map(({ along }): Span => [along[0] - 0.1, along[1] + 0.1]);
      for (const stretch of freeOf(wall, FRAME_WIDTH + 0.1)) {
        for (const [from, to] of without(stretch, taken)) {
          for (let along = (from + to) / 2, step = 0; along - wide / 2 >= from && along + wide / 2 <= to; step++, along += (step % 2 ? 1 : -1) * step * 0.25) {
            if (put('keep_sign', wall, along, 0, -PLASTER)) return;
          }
        }
      }
    }
  }
}

/** Where the first of these stretches begins, or the end. */
const firstOf = (stretches: readonly Span[], end: number) => stretches.reduce((near, [from]) => Math.min(near, from), end);

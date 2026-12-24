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
import { marksOf, paperOn } from './marks';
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
  keep_tea: { wide: 0.92, up: [0, 0.35], deep: 0.222, inks: ['teal', 'mustard', 'paper'] },
  keep_baskets: { wide: 0.598, up: [0, 0.516], deep: 0.296, inks: ['sand', 'clay'] },
  keep_lantern: { wide: 0.208, up: [0, 0.489], deep: 0.208 },
  keep_biscuits: { wide: 0.362, up: [0, 0.415], deep: 0.281, inks: ['paper', 'coral', 'tomato'] },
  keep_oil: { wide: 0.456, up: [0, 0.413], deep: 0.23, inks: ['moss', 'plum', 'apricot'] },
  keep_demijohn: { wide: 0.4, up: [0, 0.5], deep: 0.322, inks: ['sand', 'clay'] },
  keep_jug: { wide: 0.519, up: [-0.265, 0.448], deep: 0.29 },
  keep_vob: { wide: 0.315, up: [0, 0.418], deep: 0.33, inks: ['oat', 'bottle', 'leaf'] },
  keep_jars: { wide: 0.324, up: [0, 0.288], deep: 0.282, inks: ['sea', 'berry', 'mustard'] },
  keep_bunting: { wide: 0.436, up: [-0.247, 0.259], deep: 0.291, inks: ['tomato', 'mustard', 'teal'] },
  keep_trace: { wide: 0.232, up: [0, 0.357], deep: 0.004, inks: ['oat', 'milk'] },
  keep_tray: { wide: 0.47, up: [0, 0.464], deep: 0.088 },
  keep_ball: { wide: 0.236, up: [0, 0.224], deep: 0.236 },
  keep_phone: { wide: 0.255, up: [0, 0.407], deep: 0.11 },
  keep_pad: { wide: 0.33, up: [0.014, 0.35], deep: 0.026, inks: ['teal'] },
  keep_numbers: { wide: 0.281, up: [0, 0.32], deep: 0.002, inks: ['soot'] },
  keep_certificate: { wide: 0.25, up: [0, 0.32], deep: 0.024, inks: ['brass'] },
  keep_crate: { wide: 0.44, up: [0, 0.33], deep: 0.3 },
  keep_chart: { wide: 1.25, up: [0, 0.85], deep: 0.026, inks: ['paper', 'sky', 'steel'] },
  keep_marks: { wide: 0.052, up: [0, 1.24], deep: 0.002, inks: ['soot'] },
  keep_twine: { wide: 0.178, up: [0, 2.206], deep: 0.232, inks: ['sand'] },
  keep_plants: { wide: 0.566, up: [0, 0.302], deep: 0.194, inks: ['oat', 'bottle'] },
  keep_blanket: { wide: 0.546, up: [0, 0.088], deep: 0.26 },
  keep_barometer: { wide: 0.3, up: [0, 0.3], deep: 0.045 },
  keep_umbrellas: { wide: 0.315, up: [0, 0.823], deep: 0.203, inks: ['berry'] },
  keep_timetable: { wide: 0.3, up: [0, 0.42], deep: 0.02, inks: ['paper'] },
  keep_cartons: { wide: 1.241, up: [0, 0.373], deep: 0.284 },
  keep_ledgers: { wide: 0.418, up: [0, 0.305], deep: 0.2, inks: ['berry', 'navy'] },
  keep_lighthouse: { wide: 0.34, up: [0, 0.44], deep: 0.022, inks: ['navy', 'mustard', 'tomato'] },
  keep_shoes: { wide: 0.22, up: [0, 0.076], deep: 0.257, inks: ['plum', 'walnut'] },
  keep_sign: { wide: 1.82, up: [0, 0.455], deep: 0.181, inks: ['bottle', 'walnut', 'teal'] },
  keep_sill: { wide: 0.982, up: [0, 0.268], deep: 0.197, inks: ['sand'] },
  keep_screws: { wide: 1.24, up: [0, 0.39], deep: 0.2, inks: ['teal'] },
  keep_years_a: { wide: 0.905, up: [0, 0.686], deep: 0.0125, inks: ['oat', 'clay', 'cocoa'] },
  keep_years_b: { wide: 0.905, up: [0, 0.686], deep: 0.0125, inks: ['oat', 'clay', 'cocoa'] },
  keep_years_c: { wide: 0.72, up: [0, 0.685], deep: 0.0125, inks: ['oat', 'clay', 'cocoa'] },
  keep_next_spring: { wide: 0.112, up: [0, 0.105], deep: 0.017 },
  keep_rug: { wide: 1.348, up: [0, 0.0135], deep: 0.768, inks: ['bottle', 'apricot', 'berry'] },
} as const satisfies Record<string, Size>;
export type Keepsake = keyof typeof SIZES;

function inksOf(shape: Keepsake): Pick<Fitting, 'inks'> {
  const { inks }: Size = SIZES[shape];
  return inks ? { inks } : {};
}

/** The boards: above every shelf one can buy, below the picture rail. */
const BOARD = { thick: 0.028, deep: 0.38, long: 1.6 } as const;
/** How far the back of a thing on a board is from the wall, if nothing is said: the front of the board is where one puts things from a ladder. */
const inFront = (deep: number) => Math.max(0.012, BOARD.deep - deep - 0.012);
/** What has to be free for a board, from its upper side: the irons below and the things on it. */
const CLEAR: Span = [-0.27, 0.5];
const LEAST = 0.6;
/** From one iron to the next at most, and from the end of a board to the first. */
const IRONS = { apart: 0.95, end: 0.17 } as const;

/** From one of her photographs to the next. */
const SPRING = 0.185;
/** From the middle of the twine's shape to the edge its end hangs over. */
const TWINE = 0.1105;
/** Nobody gets into a gap that is no wider: twice half the shoulders of the player, see src/game/move/solids.ts. */
const NARROW = 0.56;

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
  if (toStore) {
    behindTheCounter(back, toStore);
    everyYear(back, toStore);
  }
  overTheCounter();
  atTheStreet();
  if (store) {
    upstairs(store);
    mornings(store);
  }
  return found;

  /** One long board that goes round a corner, and on it what nobody could throw away: groups, with room between them. */
  function highShelf(along: Side, round: Side): void {
    const top = 2.45;
    // Both walls are measured from the corner in which they meet. Whoever put these back needed the ladder every time: they
    // stand in heaps, one against the other, some behind, one on its side, and between the heaps there is nothing at all.
    const doors = (side: Side): Span[] => side.gaps.filter(({ opening: { sill } }) => sill === 0).map(({ span: [from, to] }) => [from - FRAME_WIDTH, to + FRAME_WIDTH]);
    const paper = paperOn(shop.id, round).map(([from, to]): Span => [from - 0.12, to + 0.12]);
    // The boat is where no lamp comes between it and the counter.
    boards(round, [round.span[0] + BOARD.deep, firstOf([...paper, ...doors(round)], round.span[1])], top, [
      ['keep_baskets', 0.72, 0.09], ['keep_boat', 1.375, -0.07, 0.1],
      ['keep_tea', 2.38, 0, 0.03],
    ]);
    boards(along, [along.span[0], firstOf(doors(along), along.span[1]) - 0.1], top, [
      ['keep_lantern', 0.17, 0.5], ['keep_tray', 0.4, 0, 0.003], ['keep_biscuits', 0.625, 0.03, 0.093], ['keep_oil', 1.045, -0.13],
      ['keep_demijohn', 2.5, 0.12], ['keep_vob', 2.865, -0.02, 0.012],
      ['keep_jars', 3.86, 0.05], ['keep_jug', 4.28], ['keep_ball', 4.665, 0.3, 0.03], ['keep_bunting', 5.03, 0, BOARD.deep + 0.003 - SIZES.keep_bunting.deep],
    ]);
    // Number three of the canisters has been gone for a while. What it left on the wall belongs to the old paint.
    const isOld = marksOf(shop.id, house.rooms.find(({ spec }) => spec.id === shop.id)?.wall ?? null).length > 0;
    const tea = found.find(({ shape }) => shape === 'keep_tea');
    if (isOld && tea) found.push({ shape: 'keep_trace', ...atWall(round, round.span[0] + 2.38 - 0.118, top, 0.0015 - PLASTER), ...inksOf('keep_trace') });
  }

  /**
   * Boards on irons between whatever hangs on this wall, with things on them. Each thing has its distance from the beginning
   * of the wall, how far it is turned, and how far its back is from the wall.
   */
  function boards(side: Side, range: Span, top: number, things: readonly (readonly [Keepsake, number, number?, number?])[]): void {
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
      const here = things.map(([shape, away, turn = 0, behind = inFront(SIZES[shape].deep)]) => ({ shape, along: start + away, turn, behind })).filter(({ shape, along }) => along - SIZES[shape].wide / 2 >= from - 1e-6 && along + SIZES[shape].wide / 2 <= to + 1e-6);
      for (const { shape, along, turn, behind } of here) {
        const place = atWall(side, along, top, behind + SIZES[shape].deep / 2);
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
    // As large as the hand of somebody who reads it from the till.
    if (put('keep_phone', wall, corner + 0.29, 1.33)) {
      put('keep_pad', wall, corner + 0.63, 1.2);
      put('keep_numbers', wall, corner + 0.615, 1.59);
    }
    // Opposite the counter's long side, as long as nobody has broken through there.
    const chart = at(corner + 2.65, SIZES.keep_chart.wide);
    const today = sidesOf(shop, gapsOf(house.owned)).find(({ axis, sign }) => axis === wall.axis && sign === wall.sign);
    if (today && freeOf(today, FRAME_WIDTH).some(([from, to]) => from <= chart[0] && to >= chart[1])) put('keep_chart', wall, middleOf(chart), 1.33);
    const stand = (along: number) => put('keep_crate', wall, along, 0, -PLASTER + 0.004);
    const beside = besideTheCounter(wall, today);
    if (beside === null || !stand(beside)) stand(corner + 0.29);
    const edge = gap.span[way === 1 ? 1 : 0];
    put('keep_certificate', side, (edge + way * FRAME_WIDTH + side.span[way === 1 ? 1 : 0]) / 2, 1.5);
    // On the flat of the frame, which is a little lower than its outer edge.
    put('keep_marks', side, edge + way * 0.043, 0.3, FRONT - 0.007 - PLASTER);
  }

  /** A photograph for every spring, three rows of fourteen, up to the calendar beside the door: what one sees first who comes in from the street. */
  function everyYear(side: Side, gap: Gap): void {
    const before = gap.span[0] - side.span[0] > side.span[1] - gap.span[1];
    // Between the frame of the door and the last picture there is the calendar.
    const nearest = 0.7;
    const rows = [['keep_years_a', 0], ['keep_years_b', 5], ['keep_years_c', 10]] as const;
    const start = before ? gap.span[0] - nearest - 14 * SPRING : gap.span[1] + nearest;
    for (const [shape, first] of rows) put(shape, side, start + (first + (shape === 'keep_years_c' ? 2 : 2.5)) * SPRING, 1.27);
    // The nail for the next one. Its shape has a socket `picture`, from which a frame like the others can hang.
    put('keep_next_spring', side, start + 13.5 * SPRING, 1.348);
  }

  /** The end of the counter leaves a gap at this wall in which nobody can stand, but a crate can. Its middle, on the side of the one who works there. */
  function besideTheCounter(wall: Side, today: Side | undefined): number | null {
    for (const { piece, box, behind } of counters()) {
      const free = wall.axis === 0 ? (wall.sign === -1 ? wall.at - box.x[1] : box.x[0] - wall.at) : 0;
      if (free < SIZES.keep_crate.deep + 0.04 || free >= NARROW || behind === 0) continue;
      // Not so near to the edge that a foot reaches it.
      const along = piece.z + behind * ((box.z[1] - box.z[0]) / 2 - 0.14 - SIZES.keep_crate.wide / 2);
      const [from, to] = at(along, SIZES.keep_crate.wide);
      if (today && freeOf(today, FRAME_WIDTH).some(([a, b]) => a <= from && b >= to)) return along;
    }
    return null;
  }

  /** Counters with a till that stand along x, and on which side of them one works: -1 to the back, 1 to the street, 0 neither. */
  function counters(): { piece: Piece; box: Box; behind: -1 | 0 | 1; worker: number }[] {
    return pieces.flatMap((piece, i) => {
      const { till, points } = specs.get(piece.kind);
      const box = boxes[i];
      if (!till || !box) return [];
      const behind = piece.rot === 0 ? -1 : piece.rot === 2 ? 1 : 0;
      return [{ piece, box, behind, worker: piece.x - behind * (points?.operator?.x ?? 0) }];
    });
  }

  /**
   * Twine hangs from the beam that crosses the counter, over the edge at which parcels were tied: the end lies on it and hangs
   * down where a hand finds it. Never in front of the one at the till.
   */
  function overTheCounter(): void {
    const { up: [, high], wide, deep } = SIZES.keep_twine;
    for (const { box, behind, worker } of counters()) {
      const beam = beamsOf(shop, characterOf(shop)).find((x) => x > box.x[0] + wide && x < box.x[1] - wide && Math.abs(x - worker) > 0.6);
      if (beam === undefined || behind === 0 || !cuts(box.z, shop.z)) continue;
      const z = (behind === -1 ? box.z[0] : box.z[1]) - behind * TWINE;
      if (!isFree({ x: at(beam, wide), y: [box.y[1], CEILING], z: at(z, deep) }, boxes)) continue;
      found.push({ shape: 'keep_twine', x: beam, y: CEILING - BEAM.deep - high, z, heading: behind === -1 ? 0 : Math.PI, ...inksOf('keep_twine') });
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
      put('keep_lighthouse', side, beside + 0.3, 1.36);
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

  /** Where the day begins: a rug to stand on at the sink, tea and the wireless on the sill over the yard, screws and string within reach of the light. */
  function mornings(room: RoomSpec): void {
    const walls = sidesOf(room, gapsOf(house.owned));
    const sink = nichesOf(room).find(({ holds }) => holds === 'scullery');
    if (sink) put('keep_rug', sink.side, middleOf(sink.along) + 0.05, 0.001, 0.1 - PLASTER);
    for (const wall of walls) {
      const window = wall.gaps.find(({ opening: { kind }, sides: beyond }) => kind === 'window' && beyond.includes('yard'));
      if (!window) continue;
      // In front of the curtain, in the thickness of the wall: nothing that stands in the room is in its way.
      found.push({ shape: 'keep_sill', ...atWall(wall, middleOf(window.span), window.opening.sill + 0.02, SIZES.keep_sill.deep / 2 - 0.205 - PLASTER), ...inksOf('keep_sill') });
      // Beside the sink, or as near to it as furniture leaves room.
      const start = sink?.side.axis === wall.axis && sink.side.sign === wall.sign ? sink.along[1] : wall.span[0];
      const half = SIZES.keep_screws.wide / 2;
      for (const [from, to] of without([start + 0.1, wall.span[1]], wall.gaps.map(({ span: [a, b] }): Span => [a - FRAME_WIDTH - 0.05, b + FRAME_WIDTH + 0.05]))) {
        for (let along = from + 0.12 + half; along + half <= to; along += 0.1) if (put('keep_screws', wall, along, 1.52)) return;
      }
      return;
    }
  }
}

/** Where the first of these stretches begins, or the end. */
const firstOf = (stretches: readonly Span[], end: number) => stretches.reduce((near, [from]) => Math.min(near, from), end);

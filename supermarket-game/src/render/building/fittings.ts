/**
 * What is screwed to the house: lamps and their cables, switches, hooks, the sink. Made in Blender, placed by rules, not
 * by coordinates of one room. Each rule names places in the order of its liking, and the thing takes the first one that no
 * furniture covers. If all are covered it is gone until there is room again: the player may use every wall.
 */
import { furniture as specs, rooms, CEILING } from '../../data/index';
import type { Ink, RoomId, RoomSpec } from '../../data/types';
import { footprint, type Rect, type Span } from '../../shared/grid';
import type { Piece } from '../../sim/state/shop';
import { BEAM, beamsOf } from './ceiling';
import { characterOf } from './character';
import { gapsOf, isOutside, sidesOf, type Gap, type House, type Side } from './house';
import { nailsOf } from './marks';
import { allGaps, freeOf, nichesOf } from './niches';
import { lampsOver, recessOf } from './shopfront';
import { FRAME_WIDTH, PLASTER } from './measures';

export interface Fitting {
  /** Its name in the pack `building`. */
  shape: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  inks?: readonly (Ink | null)[];
  /** For cables: metres. Without it they are one metre long. */
  long?: number;
  /** A cable that runs up the wall. */
  isUpright?: boolean;
  /** Shines with the lamps of the street. */
  light?: boolean;
  /** Radians by which it hangs askew: whatever hangs from one nail does. */
  askew?: number;
  /** For switches: whose lamps it is for. */
  room?: RoomId;
}

/** Room for a thing on a wall: width along it, from which height to which, and how far it stands out. */
interface Room {
  wide: number;
  up: Span;
  deep: number;
}

type Box = Rect & { y: Span };

/** Where pieces of furniture are, also those that hang. */
export function boxesOf(pieces: Iterable<Piece>): Box[] {
  return Array.from(pieces, (piece) => {
    const spec = specs.get(piece.kind);
    const low = spec.stands === 'ceiling' ? CEILING - spec.h : (spec.bottom ?? 0);
    return { ...footprint(spec, piece), y: [low, low + spec.h] };
  });
}

const cuts = (a: Span, b: Span) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0.001;
const isFree = (box: Box, boxes: readonly Box[]) => !boxes.some((other) => cuts(box.x, other.x) && cuts(box.y, other.y) && cuts(box.z, other.z));

/** How deep the hung pieces are, from art/building: their origin is in the middle of that. */
const DEPTHS = { light_switch: 0.036, wall_calendar: 0.026, coat_hooks: 0.097, notice_board: 0.026, wall_ladder: 0.105, opening_photo: 0.024, fascia_lamp: 0.587 } as const;
type Hung = keyof typeof DEPTHS;

/** A thing on a wall at this place along it. Its back lies on the plaster. */
function onWall({ axis, sign, at }: Side, along: number, y: number, shape?: Hung): Pick<Fitting, 'x' | 'y' | 'z' | 'heading'> {
  const wall = at + sign * (PLASTER + (shape ? DEPTHS[shape] / 2 : 0));
  const heading = axis === 2 ? (sign === 1 ? 0 : Math.PI) : (sign * Math.PI) / 2;
  return axis === 2 ? { x: along, y, z: wall, heading } : { x: wall, y, z: along, heading };
}

function boxOnWall({ axis, sign, at }: Side, along: number, { wide, up, deep }: Room): Box {
  const line: Span = [along - wide / 2, along + wide / 2];
  const out: Span = sign === 1 ? [at, at + deep] : [at - deep, at];
  return axis === 2 ? { x: line, z: out, y: up } : { x: out, z: line, y: up };
}

/** Places on this wall next to an opening, on both sides of it and then on, every half metre. The near ones come first. */
function besideOpening(side: Side, gap: Gap, room: Room, first: -1 | 1 = -1): number[] {
  const free = freeOf(side, FRAME_WIDTH + 0.03);
  const fits = (along: number) => free.some(([from, to]) => along - room.wide / 2 >= from - 1e-6 && along + room.wide / 2 <= to + 1e-6);
  const start = FRAME_WIDTH + 0.09 + room.wide / 2;
  const steps = [0, 0.5, 1, 1.5, 2, 2.5, 3];
  return steps.flatMap((step) => [first, -first].map((way) => (way === -1 ? gap.span[0] - start - step : gap.span[1] + start + step))).filter(fits);
}

const SWITCH: Room = { wide: 0.1, up: [1.24, 1.32], deep: 0.01 };
const CALENDAR: Room = { wide: 0.26, up: [1.42, 1.8], deep: 0.01 };
const PHOTO: Room = { wide: 0.36, up: [-0.245, 0.03], deep: 0.01 };
const HOOKS: Room = { wide: 0.76, up: [0.9, 1.86], deep: 0.09 };
const NOTICES: Room = { wide: 0.94, up: [1.28, 1.92], deep: 0.01 };
const LADDER: Room = { wide: 2.4, up: [2.21, 2.7], deep: 0.09 };
const HATCH = { size: 0.86, deep: 0.23 } as const;
/** The middle of a cable under the ceiling, in the waist of its holders. */
const CABLE = CEILING - 0.0178;
const HOLDER = CEILING - 0.026;
/** From one holder to the next, about. */
const APART = 0.85;

export function fittingsOf(house: House, pieces: readonly Piece[]): Fitting[] {
  const boxes = boxesOf(pieces);
  const found: Fitting[] = [];
  const inside = house.rooms.filter(({ spec }) => spec.use !== 'outside');
  const [first] = inside;
  for (const { spec } of inside) {
    const sides = sidesOf(spec, allGaps());
    furnishNiches(found, spec);
    const lit = pieces.filter((piece) => specs.get(piece.kind).stands === 'ceiling' && isIn(spec, piece));
    const entrance = entranceOf(sides);
    if (entrance) wire(found, spec, entrance, lit, boxes);
  }
  if (first) {
    const store = inside.find(({ spec }) => spec.use === 'storage');
    furnishShop(found, first.spec, boxes);
    if (store) furnishStore(found, store.spec, first.spec, boxes);
  }
  furnishStreet(found, house, boxes);
  return found;
}

const isIn = ({ x, z }: Rect, at: { x: number; z: number }) => at.x > x[0] && at.x < x[1] && at.z > z[0] && at.z < z[1];

/** The first opening one can walk through: that is where one reaches for the switch. */
function entranceOf(sides: readonly Side[]): { side: Side; gap: Gap } | null {
  for (const side of sides.toSorted((a, b) => rank(a) - rank(b))) {
    const gap = side.gaps.find(({ opening: { sill } }) => sill === 0);
    if (gap) return { side, gap };
  }
  return null;
}
/** Towards the street first, then to the back, then the sides. */
const rank = ({ axis, sign }: Side) => (axis === 2 ? (sign === -1 ? 0 : 1) : 2);

function furnishNiches(found: Fitting[], spec: RoomSpec): void {
  for (const { side, along, deep, holds } of nichesOf(spec)) {
    const middle = (along[0] + along[1]) / 2;
    const { axis, sign, at } = side;
    const { heading } = onWall(side, middle, 0);
    const into = at - sign * (holds === 'radiator' ? 0.098 : deep - 0.157);
    const place = axis === 2 ? { x: middle, z: into } : { x: into, z: middle };
    found.push({ shape: holds, ...place, y: 0.001, heading, inks: holds === 'radiator' ? ['milk'] : ['tomato', 'paper', 'coral'] });
  }
}

export interface Switch {
  room: RoomId;
  side: Side;
  along: number;
  /** Its lower edge. */
  y: number;
}

/** Where one switches the lamps of this room: beside its first door, if furniture leaves a place there. */
export function switchOf(spec: RoomSpec, pieces: Iterable<Piece>): Switch | null {
  const entrance = entranceOf(sidesOf(spec, allGaps()));
  return entrance && placeSwitch(spec, entrance, boxesOf(pieces));
}

function placeSwitch({ id }: RoomSpec, { side, gap }: { side: Side; gap: Gap }, boxes: readonly Box[]): Switch | null {
  const along = besideOpening(side, gap, SWITCH).find((place) => isFree(boxOnWall(side, place, SWITCH), boxes));
  return along === undefined ? null : { room: id, side, along, y: SWITCH.up[0] };
}

/** Lamps that hang in this room: those its switch is for. */
export const lampsIn = (spec: Rect, pieces: Iterable<Piece>): Piece[] =>
  [...pieces].filter((piece) => specs.get(piece.kind).stands === 'ceiling' && specs.get(piece.kind).lamp !== undefined && isIn(spec, piece));

/** Switch, cables and the wooden discs above everything that hangs. */
function wire(found: Fitting[], spec: RoomSpec, { side, gap }: { side: Side; gap: Gap }, hanging: readonly Piece[], boxes: readonly Box[]): void {
  const isFlat = spec.roof === 'ceiling';
  const place = placeSwitch(spec, { side, gap }, boxes);
  if (place) {
    const { along, y } = place;
    found.push({ shape: 'light_switch', ...onWall(side, along, y, 'light_switch'), room: spec.id });
    // Up the wall, and away behind the rail and the cornice.
    const wall = side.at + side.sign * (PLASTER + 0.0045);
    const [low, high] = [SWITCH.up[1] - 0.006, CEILING - 0.02];
    const middle = (low + high) / 2;
    found.push({ shape: 'cable_run', ...(side.axis === 2 ? { x: along, z: wall } : { x: wall, z: along }), y: middle, heading: 0, long: high - low, isUpright: true });
  }
  if (!isFlat) return;
  const beams = beamsOf(spec, characterOf(spec));
  /** How far each line along a beam reaches, away from the wall with the switch. */
  const lines = new Map<number, Span>();
  const end = side.at + side.sign * 0.07;
  for (const piece of hanging) {
    if (!specs.get(piece.kind).lamp) {
      found.push({ shape: 'sign_batten', x: piece.x, y: CEILING - 0.034, z: piece.z, heading: (piece.rot * Math.PI) / 2 });
      continue;
    }
    found.push({ shape: 'lamp_rose', x: piece.x, y: CEILING - 0.016, z: piece.z, heading: 0 });
    if (side.axis !== 2) continue;
    // Over to the nearest beam, if there are any, and along it to the wall.
    const beam = beams.toSorted((a, b) => Math.abs(a - piece.x) - Math.abs(b - piece.x))[0];
    const line = beam === undefined ? piece.x : beam + Math.sign(piece.x - beam || 1) * (BEAM.half + 0.016);
    if (Math.abs(line - piece.x) > 0.12) lay(found, 0, [Math.min(line, piece.x + 0.08), Math.max(line, piece.x - 0.08)], piece.z);
    const key = Math.round(line * 1000) / 1000;
    const known = lines.get(key) ?? [piece.z, piece.z];
    lines.set(key, [Math.min(known[0], piece.z), Math.max(known[1], piece.z)]);
  }
  for (const [line, [from, to]] of lines) lay(found, 2, side.sign === -1 ? [from, end] : [end, to], line);
}

/** A cable under the ceiling along x or z, with a holder every now and then. */
function lay(found: Fitting[], axis: 0 | 2, [from, to]: Span, across: number): void {
  const long = to - from;
  const at = (along: number, y: number) => (axis === 0 ? { x: along, y, z: across } : { x: across, y, z: along });
  found.push({ shape: 'cable_run', ...at((from + to) / 2, CABLE), heading: axis === 0 ? 0 : Math.PI / 2, long });
  const count = Math.max(1, Math.round(long / APART));
  for (let i = 0; i < count; i++) found.push({ shape: 'cable_holder', ...at(from + (long * (i + 0.5)) / count, HOLDER), heading: 0 });
}

/** The calendar beside the door to the back, a photograph, and the hatch to the flat somewhere above. */
function furnishShop(found: Fitting[], spec: RoomSpec, boxes: readonly Box[]): void {
  const sides = sidesOf(spec, allGaps());
  const [side, gap] = doorBetween(sides, spec, 'storage') ?? [];
  if (side && gap) {
    const place = besideOpening(side, gap, CALENDAR).find((along) => isFree(boxOnWall(side, along, CALENDAR), boxes));
    if (place !== undefined) found.push({ shape: 'wall_calendar', ...onWall(side, place, CALENDAR.up[0] + 0.01, 'wall_calendar') });
  }
  // The picture of the first day hangs where a larger one was, or on another nail of the house.
  const nail = nailsOf(spec.id, sides).find((one) => isFree(boxOnWall(one.side, one.along, { ...PHOTO, up: [one.y + PHOTO.up[0], one.y + PHOTO.up[1]] }), boxes));
  if (nail) found.push({ shape: 'opening_photo', ...onWall(nail.side, nail.along, nail.y + PHOTO.up[0], 'opening_photo'), inks: ['oat', 'clay', 'cocoa'], askew: 0.022 });
  // Between the beams, from the back to the front, and never where a lamp hangs.
  const beams = beamsOf(spec, characterOf(spec));
  const lines = [spec.x[0], ...beams, spec.x[1]];
  const half = HATCH.size / 2;
  const middles = lines.slice(1).map((to, i) => ((lines[i] as number) + to) / 2);
  for (let z = spec.z[0] + 1; z < spec.z[1] - 0.6; z += 0.5) {
    for (const x of middles.toReversed()) {
      const box: Box = { x: [x - half, x + half], z: [z - half, z + half], y: [CEILING - HATCH.deep, CEILING] };
      if (!isFree(box, boxes) || found.some(({ shape, x: a, z: b }) => shape === 'cable_run' && Math.abs(b - z) < half && Math.abs(a - x) < half)) continue;
      found.push({ shape: 'roof_hatch', x, y: CEILING - 0.222, z, heading: 0, inks: ['milk'] });
      return;
    }
  }
}

/** Where somebody works: hooks behind the door, a board for papers, and the ladder over everything. */
function furnishStore(found: Fitting[], spec: RoomSpec, shop: RoomSpec, boxes: readonly Box[]): void {
  const sides = sidesOf(spec, allGaps());
  const door = doorBetween(sides, spec, shop.id);
  if (!door) return;
  const [side, gap] = door;
  const taken: Box[] = [...boxes];
  const put = (shape: Hung, room: Room, more?: Partial<Fitting>) => {
    const place = besideOpening(side, gap, room).find((along) => isFree(boxOnWall(side, along, room), taken));
    if (place === undefined) return;
    taken.push(boxOnWall(side, place, { ...room, wide: room.wide + 0.3 }));
    found.push({ shape, ...onWall(side, place, room.up[0], shape), ...more });
  };
  put('coat_hooks', HOOKS, { inks: ['bottle', 'oat'] });
  put('notice_board', NOTICES, { inks: ['sky', 'butter'] });
  // The ladder is longer than the steps between the places: in the middle of the longest stretch.
  const [from, to] = freeOf(side, FRAME_WIDTH + 0.03).toSorted((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] ?? [0, 0];
  const middle = from + Math.max(LADDER.wide / 2 + 0.3, (to - from) * 0.42);
  if (to - from > LADDER.wide + 0.6 && isFree(boxOnWall(side, middle, LADDER), boxes)) found.push({ shape: 'wall_ladder', ...onWall(side, middle, LADDER.up[0], 'wall_ladder') });
}

/** The door from this room to that one, or to the first one of that use. */
function doorBetween(sides: readonly Side[], here: RoomSpec, there: RoomSpec['use'] | RoomId): [Side, Gap] | null {
  for (const side of sides) {
    for (const gap of side.gaps) if (gap.opening.kind === 'door' && gap.sides.some((room) => room !== here.id && !isOutside(room) && (room === there || rooms.get(room).use === there))) return [side, gap];
  }
  return null;
}

/** The outer face of the wall. */
const STREET = 0.5;

/** Lamps over the names of our shops, and an iron for muddy boots. */
function furnishStreet(found: Fitting[], house: House, boxes: readonly Box[]): void {
  const gaps = gapsOf(house.owned).filter(({ sides }) => sides.includes('street'));
  for (const { spec } of house.rooms) {
    const ours = gaps.filter(({ sides }) => sides.includes(spec.id));
    const recess = recessOf(ours);
    if (!recess) continue;
    for (const x of lampsOver(recess.x)) found.push({ shape: 'fascia_lamp', x, y: 3.36, z: STREET + DEPTHS.fascia_lamp / 2, heading: 0, inks: [house.front.ink], light: true });
    if (spec.id === 'shop') found.push({ shape: 'flower_box', x: 3.9, y: 4.366, z: STREET - 0.008, heading: 0, inks: [house.front.ink, 'tomato'] });
    const door = ours.find(({ opening: { kind } }) => kind === 'door');
    if (!door) continue;
    const scraper: Box = { x: [door.span[1] + 0.2, door.span[1] + 0.47], y: [0, 0.17], z: [STREET + 0.05, STREET + 0.11] };
    if (isFree(scraper, boxes)) found.push({ shape: 'boot_scraper', x: door.span[1] + 0.335, y: 0.002, z: STREET + 0.08, heading: 0 });
  }
}

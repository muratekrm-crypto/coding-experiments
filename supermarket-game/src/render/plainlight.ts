/**
 * Light from everywhere, in its simplest form: windows shine like lamps, the patch of sun on the floor shines back, lamps
 * have a reach, and what is left goes round the room. Furniture does not stop it. src/render/light does all this properly
 * and takes the place of this file.
 */
import { DataUtils, type Vector3 } from 'three';
import type { RoomId } from '../data/types';
import { isInside, type Rect, type Span } from '../shared/grid';
import { gapsOf, isOutside, sidesOf, type Gap, type House, type OurRoom } from './building/house';
import type { Lamp, Rgb } from './lamps';
import type { HourNow } from './look/hours';
import { inkColour } from './material/inks';
import type { LightVolume } from './volume';

const CELL = 0.5;
const CELL_UP = 0.4;
const LAYERS = 8;
/**
 * Eyes get used to a room, a picture does not: daylight indoors counts for more than it should, so that shop and street
 * are both well lit in one picture.
 */
const INDOORS = 5.6;
/**
 * Light may lean towards one side by this share at most. What faces away from the window would otherwise lose nearly all
 * its blue and keep a wrong, reddish rest.
 */
const LEANING = 0.62;
/** A white surface 1.3 metres under a lamp of strength 1 sends this back. */
const LAMP_LIGHT = 1.6 * 1.3 ** 2;
/** By day nobody notices most of it. */
const LAMPS_BY_DAY = 0.45;

/** Light that comes from a small area. */
interface Source {
  at: Rgb;
  /** Which way the area looks. */
  facing: Rgb;
  /** Radiance times area. */
  power: Rgb;
  /** Windows look brighter from below, where one sees the sky through them. */
  sky?: Rgb;
}

interface LitRoom {
  room: OurRoom;
  /** Light that has met many walls, as it comes from above and, tinted by the floor, from below. */
  base: Rgb;
  below: Rgb;
  sources: Source[];
  lamps: Lamp[];
}

export interface PlainLight {
  readonly volume: LightVolume;
  /** Works out `share` of all cells, the oldest first; 1 does everything at once. */
  solve(hour: HourNow, lamps: readonly Lamp[], share?: number): void;
}

/** A volume around our rooms and a strip of the pavement in front of them. */
export function createPlainLight(house: House): PlainLight {
  const inner = house.rooms.filter(({ spec }) => spec.use !== 'outside');
  const x0 = Math.min(...inner.map(({ spec }) => spec.x[0])) - CELL;
  const x1 = Math.max(...inner.map(({ spec }) => spec.x[1])) + CELL;
  const z0 = Math.min(...inner.map(({ spec }) => spec.z[0])) - CELL;
  const z1 = Math.max(...inner.map(({ spec }) => spec.z[1])) + 4 * CELL;
  const cells = [Math.round((x1 - x0) / CELL), LAYERS, Math.round((z1 - z0) / CELL)] as const;
  const count = cells[0] * cells[1] * cells[2] * 4;
  const volume: LightVolume = {
    min: [x0, 0, z0], size: [cells[0] * CELL, LAYERS * CELL_UP, cells[2] * CELL], cells,
    red: new Uint16Array(count), green: new Uint16Array(count), blue: new Uint16Array(count),
  };
  const lists = [volume.red, volume.green, volume.blue] as const;
  const gaps = gapsOf(house.owned);
  let next = 0;

  return {
    volume,
    solve(hour, lamps, share = 1) {
      const rooms = lightRooms(inner, gaps, hour, lamps);
      const outside = outsideLight(hour);
      const sum = new Float64Array(12);
      const rows = Math.max(1, Math.ceil(cells[2] * share));
      for (let n = 0; n < rows; n++) {
        const k = next;
        next = (next + 1) % cells[2];
        for (let i = 0; i < cells[0]; i++) {
          const [x, z] = [x0 + (i + 0.5) * CELL, z0 + (k + 0.5) * CELL];
          const lit = rooms.find(({ room: { spec } }) => isInside(spec, { x, z })) ?? rooms.find(({ room: { spec } }) => isBeside(spec, x, z));
          for (let j = 0; j < LAYERS; j++) {
            if (lit) addRoomLight(sum, lit, inside(x, lit.room.spec.x), (j + 0.5) * CELL_UP, inside(z, lit.room.spec.z));
            else sum.set(outside);
            const at = ((k * LAYERS + j) * cells[0] + i) * 4;
            for (let colour = 0; colour < 3; colour++) {
              const list = lists[colour] as Uint16Array;
              const all = sum[colour * 4 + 3] as number;
              const lean = Math.hypot(sum[colour * 4] as number, sum[colour * 4 + 1] as number, sum[colour * 4 + 2] as number) / (all * LEANING + 1e-9);
              const less = 1 / Math.cbrt(1 + lean ** 3);
              for (let part = 0; part < 3; part++) list[at + part] = DataUtils.toHalfFloat((sum[colour * 4 + part] as number) * less);
              list[at + 3] = DataUtils.toHalfFloat(all);
            }
          }
        }
      }
    },
  };
}

/** The light in the street, as the harmonics of docs/architecture.md 7.5: x, y, z and constant for red, green and blue. */
export function outsideLight({ zenith, horizon, street }: HourNow, target: Float32Array = new Float32Array(12)): Float32Array {
  for (let colour = 0; colour < 3; colour++) {
    const above = 0.72 * (0.45 * zenith.getComponent(colour) + 0.55 * horizon.getComponent(colour)) + 0.12 * street.getComponent(colour);
    const below = 0.8 * street.getComponent(colour);
    target[colour * 4 + 1] = (above - below) / 2;
    target[colour * 4 + 3] = (above + below) / 2;
  }
  return target;
}

/** Cells that lie in a wall take the light in front of it, so that nothing leaks in from the street. */
function isBeside(room: Rect, x: number, z: number): boolean {
  return x > room.x[0] - CELL && x < room.x[1] + CELL && z > room.z[0] - CELL && z < room.z[1] + CELL;
}

function inside(value: number, [from, to]: Span): number {
  return Math.min(to - CELL / 2, Math.max(from + CELL / 2, value));
}

/** Adds up what reaches a point in a room, as harmonics of a white matt surface there. */
function addRoomLight(sum: Float64Array, { base, below, sources, lamps }: LitRoom, x: number, y: number, z: number): void {
  for (let colour = 0; colour < 3; colour++) {
    const above = 1.1 * (base[colour] as number);
    const under = above * (below[colour] as number);
    sum[colour * 4] = 0;
    sum[colour * 4 + 1] = (above - under) / 2;
    sum[colour * 4 + 2] = 0;
    sum[colour * 4 + 3] = (above + under) / 2;
  }
  const add = (dx: number, dy: number, dz: number, colour: number, light: number) => {
    const at = colour * 4;
    sum[at] = (sum[at] as number) + 0.5 * light * dx;
    sum[at + 1] = (sum[at + 1] as number) + 0.5 * light * dy;
    sum[at + 2] = (sum[at + 2] as number) + 0.5 * light * dz;
    sum[at + 3] = (sum[at + 3] as number) + 0.25 * light;
  };
  for (const { at, facing, power, sky } of sources) {
    const [dx, dy, dz] = [at[0] - x, at[1] - y, at[2] - z];
    const far = dx * dx + dy * dy + dz * dz;
    const distance = Math.sqrt(far) + 1e-6;
    const facingUs = -(dx * facing[0] + dy * facing[1] + dz * facing[2]) / distance;
    if (facingUs <= 0) continue;
    const seen = facingUs / Math.max(far, 0.35) / Math.PI;
    const up = Math.min(1, Math.max(0, (dy / distance - 0.12) / 0.45));
    for (let colour = 0; colour < 3; colour++) {
      const from = power[colour] as number;
      add(dx / distance, dy / distance, dz / distance, colour, seen * (sky ? from + up * ((sky[colour] as number) - from) : from));
    }
  }
  for (const { x: lx, y: ly, z: lz, colour: tint, strength, reach } of lamps) {
    const [dx, dy, dz] = [lx - x, ly - y, lz - z];
    const far = dx * dx + dy * dy + dz * dz;
    if (far > reach * reach) continue;
    const distance = Math.sqrt(far) + 1e-6;
    const ending = (1 - (far / (reach * reach)) ** 2) ** 2;
    // The shade sends most of it down.
    const down = 0.22 + 0.78 * Math.min(1, Math.max(0, dy / distance + 0.35));
    const light = (LAMP_LIGHT * strength * ending * down) / Math.max(far, 0.3);
    for (let colour = 0; colour < 3; colour++) add(dx / distance, dy / distance, dz / distance, colour, light * (tint[colour] as number));
  }
}

function lightRooms(rooms: readonly OurRoom[], gaps: readonly Gap[], hour: HourNow, lamps: readonly Lamp[]): LitRoom[] {
  const lit = rooms.map((room): LitRoom & { inks: Rgb; area: number; enters: Rgb } => {
    const { x, z } = room.spec;
    const floor = inkColour(room.floor?.ink ?? 'steel');
    const wall = inkColour(room.wall?.ink ?? 'paper');
    const [w, d, h] = [x[1] - x[0], z[1] - z[0], LAYERS * CELL_UP];
    const area = 2 * (w * d + (w + d) * h);
    // Goods and furniture take their share, so the room is darker than its paint.
    const all = floor.map((ink, i) => (0.82 * (ink * w * d + 0.85 * w * d + (wall[i] as number) * 2 * (w + d) * h)) / area) as Rgb;
    // What has gone round the room many times has met goods of all colours, not only its paint. And eyes get used to it.
    const grey = (all[0] + all[1] + all[2]) / 3;
    const inks = all.map((ink) => grey + 0.07 * (ink - grey)) as Rgb;
    const sources = sidesOf(room.spec, gaps).flatMap((side) => side.gaps.filter(({ sides }) => sides.some(isOutside)).flatMap((gap) => windowSources(gap, room, floor, wall, hour)));
    const seen = LAMPS_BY_DAY + (1 - LAMPS_BY_DAY) * hour.lamps;
    const here = lamps.filter((lamp) => isInside(room.spec, lamp)).map((lamp) => ({ ...lamp, strength: lamp.strength * seen }));
    const enters: Rgb = [0, 0, 0];
    for (const { power, sky = power } of sources) power.forEach((value, i) => (enters[i] = (enters[i] as number) + (value + (sky[i] as number)) / 2));
    for (const { strength, colour } of here) colour.forEach((value, i) => (enters[i] = (enters[i] as number) + 1.6 * strength * value));
    const floorTone = luminance(floor);
    const below = floor.map((ink) => 0.86 * (0.6 + (0.4 * ink) / floorTone)) as Rgb;
    return { room, base: [0, 0, 0], below, sources, lamps: here, inks, area, enters };
  });
  // Rooms with a passage between them share what they have.
  const passages = gaps.filter(({ sides }) => !sides.some(isOutside));
  for (let round = 0; round < 4; round++) {
    for (const one of lit) {
      const got = [...one.enters] as Rgb;
      for (const { sides, span, opening } of passages) {
        const other = lit.find(({ room }) => room.spec.id !== one.room.spec.id && sides.includes(room.spec.id));
        if (!other || !sides.includes(one.room.spec.id)) continue;
        const open = (span[1] - span[0]) * (opening.top - opening.sill) * INDOORS;
        other.base.forEach((value, i) => (got[i] = (got[i] as number) + open * value));
      }
      one.base = got.map((value, i) => 0.012 + (value * (one.inks[i] as number)) / (one.area * (1 - (one.inks[i] as number)))) as Rgb;
    }
  }
  // And what comes through the passage is brightest right behind it.
  for (const { sides, span, opening, wall, through } of passages) {
    sides.forEach((id, i) => {
      const [one, other] = [id, sides[1 - i]].map((side) => lit.find(({ room }) => room.spec.id === side));
      if (!one || !other) return;
      const [middle, up, inner] = [(span[0] + span[1]) / 2, (opening.sill + opening.top) / 2, wall[i] as number];
      const area = (span[1] - span[0]) * (opening.top - opening.sill) * INDOORS;
      const sign = i === 0 ? -1 : 1;
      one.sources.push({
        at: through === 2 ? [middle, up, inner] : [inner, up, middle],
        facing: through === 2 ? [0, 0, sign] : [sign, 0, 0],
        power: other.base.map((value) => value * area) as Rgb,
      });
    });
  }
  return lit;
}

/** A window as a few areas that shine, and the patch of sun it lets in as a few more on the floor or the walls. */
function windowSources(gap: Gap, room: OurRoom, floor: Rgb, wall: Rgb, { sunward, sun, zenith, horizon, street }: HourNow): Source[] {
  const { span, opening: { sill, top }, through, wall: [w0, w1], sides } = gap;
  const isAhead = isOutside(sides[1]);
  const inner = isAhead ? w0 : w1;
  const facing: Rgb = through === 2 ? [0, 0, isAhead ? -1 : 1] : [isAhead ? -1 : 1, 0, 0];
  const across = Math.max(1, Math.round((span[1] - span[0]) / 0.7));
  const up = Math.max(1, Math.round((top - sill) / 0.7));
  const isClosed = gap.opening.kind === 'door' && !sides.some((side) => side === 'street');
  if (isClosed) return [];
  const area = ((span[1] - span[0]) / across) * ((top - sill) / up) * INDOORS;
  const sources: Source[] = [];
  const mix = (a: Vector3, b: Vector3, share: number) => [0, 1, 2].map((i) => (share * a.getComponent(i) + (1 - share) * b.getComponent(i)) * area) as Rgb;
  // Through a window one sees the sky above the roofs, and below it fronts that stand in their own shade.
  const sky = mix(zenith, horizon, 0.75);
  const below = mix(street, horizon, 0.4);
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < up; j++) {
      const a = span[0] + ((i + 0.5) / across) * (span[1] - span[0]);
      const y = sill + ((j + 0.5) / up) * (top - sill);
      const at: Rgb = through === 2 ? [a, y, inner] : [inner, y, a];
      sources.push({ at, facing, power: below, sky });
      const falls = -(facing[0] * sunward.x + facing[2] * sunward.z);
      if (falls <= 0.02 || sunward.y <= 0.02) continue;
      const patch = follow(at, sunward, room.spec);
      if (!patch) continue;
      const ink = patch.facing[1] > 0.5 ? floor : wall;
      const tone = luminance(ink);
      const power = [0, 1, 2].map((c) => 0.25 * ((ink[c] as number) + tone) * 0.5 * sun.getComponent(c) * area * falls) as Rgb;
      sources.push({ ...patch, power });
    }
  }
  return sources;
}

/** Where a ray of sun that has passed the window at this point ends in the room. */
function follow([x, y, z]: Rgb, sunward: { x: number; y: number; z: number }, room: Rect): { at: Rgb; facing: Rgb } | null {
  const ends: { t: number; facing: Rgb }[] = [{ t: y / sunward.y, facing: [0, 1, 0] }];
  if (sunward.z > 0) ends.push({ t: (z - room.z[0]) / sunward.z, facing: [0, 0, 1] });
  if (sunward.x > 0) ends.push({ t: (x - room.x[0]) / sunward.x, facing: [1, 0, 0] });
  if (sunward.x < 0) ends.push({ t: (x - room.x[1]) / sunward.x, facing: [-1, 0, 0] });
  const [first] = ends.toSorted((a, b) => a.t - b.t);
  if (!first || first.t < 0) return null;
  return { at: [x - sunward.x * first.t, y - sunward.y * first.t, z - sunward.z * first.t], facing: first.facing };
}

export function luminance([red, green, blue]: Rgb): number {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function roomAt(rooms: readonly OurRoom[], x: number, z: number): RoomId | null {
  return rooms.find(({ spec }) => isInside(spec, { x, z }))?.spec.id ?? null;
}

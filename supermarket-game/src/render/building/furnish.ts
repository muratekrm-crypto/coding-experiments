/** Shows what fittings.ts has found places for, and what changes on it with the hour and the day. */
import { Matrix4, Vector3 } from 'three';
import { dayOfSeason, seasonOf, weekdayOf, type Weekday } from '../../shared/calendar';
import { rooms } from '../../data/index';
import type { RoomId } from '../../data/types';
import type { Piece, ShopState } from '../../sim/state/shop';
import type { ClockState } from '../../sim/systems/clock';
import type { Solid, Solids } from '../solids/solids';
import type { Lines, Written } from '../writing/lines';
import type { Doors } from './doors';
import { fittingsOf, lampsIn, type Fitting } from './fittings';
import type { House } from './house';

export interface Fittings {
  /** Once per picture. `layout` is that of the simulation, `lamps` how strongly the lamps of the street burn. */
  follow(house: House, shop: ShopState, layout: number, clock: ClockState, lamps: number, out?: ReadonlySet<number>): void;
  /** The switch for the lamps of this room, if it has one that can be seen. */
  switchIn(room: RoomId): Solid | null;
  /** Another world: its numbers may be those of the old one. */
  reset(): void;
}

const NAMES: Record<Weekday, string> = { mon: 'MONDAY', tue: 'TUESDAY', wed: 'WEDNESDAY', thu: 'THURSDAY', fri: 'FRIDAY', sat: 'SATURDAY', sun: 'SUNDAY' };

interface Shown {
  solid: Solid;
  light?: boolean;
  room?: RoomId;
}

interface LampSwitch {
  room: RoomId;
  solid: Solid;
  lamps: readonly Piece[];
  /** null: its lever has not been set yet. */
  isOn: boolean | null;
}

/** The lower side of a cable touches the ground in the pack. */
const RADIUS = 0.0038;
/** Radians between off, which is up, and on. */
const LEVER = 0.85;

export function createFittings(solids: Solids, lines: Lines, doors: Doors): Fittings {
  const shown = new Map<string, Shown>();
  let switches: LampSwitch[] = [];
  let known: { house: House; layout: number } | null = null;
  let day = 0;
  let written: Written[] = [];
  let strength = -1;

  function place(house: House, shop: ShopState): void {
    const wanted = new Map(fittingsOf(house, Object.values(shop.furniture)).filter(({ shape }) => solids.has(shape)).map((one) => [JSON.stringify(one), one]));
    for (const [key, { solid }] of shown) {
      if (wanted.has(key)) continue;
      solid.remove();
      shown.delete(key);
    }
    for (const [key, one] of wanted) if (!shown.has(key)) shown.set(key, show(one, matrixOf(one)));
    strength = -1;
    day = 0;
    switches = [...shown.values()].flatMap(({ solid, room }) => (room ? [{ room, solid, lamps: lampsIn(rooms.get(room), Object.values(shop.furniture)), isOn: null }] : []));
  }

  function show({ shape, inks, light, room }: Fitting, at: Matrix4): Shown {
    const solid = solids.add(shape, at, { inks, shadow: shape !== 'cable_run' });
    if (shape === 'opening_photo') caption(solid);
    // Fair, more or less: it was tapped this morning.
    if (shape === 'keep_barometer') solid.move('needle', -0.7);
    return { solid, light, room };
  }

  /** The name over the shop in the picture, and what somebody wrote below it. */
  function caption(photo: Solid): void {
    const back = new Matrix4().copy(photo.matrix).invert();
    const spot = new Matrix4();
    if (photo.socket('name', spot)) lines.writeOn(photo, { text: 'D. QUILL', face: 'caprasimo', height: 0.0082, track: 0.1, most: 0.1 }, 'milk', spot.premultiply(back));
    if (photo.socket('caption', spot)) lines.writeOn(photo, { text: 'Opening day. It rained at noon.', face: 'hand', height: 0.0105, most: 0.25 }, 'cocoa', spot.premultiply(back));
  }

  /** Tears off a page. */
  function date(today: number): void {
    for (const line of written) line.remove();
    written = [];
    day = today;
    const calendar = [...shown.values()].find(({ solid }) => solid.shape.name === 'wall_calendar')?.solid;
    const paper = new Matrix4();
    if (!calendar?.socket('day', paper)) return;
    const onto = new Matrix4().copy(calendar.matrix).invert().multiply(paper);
    const line = (text: string, y: number, height: number, ink: 'ink' | 'tomato', track = 0.06) =>
      written.push(lines.writeOn(calendar, { text, face: 'caprasimo', height, track, most: 0.136 }, ink, new Matrix4().makeTranslation(0, y, 0.0006).premultiply(onto)));
    const weekday = weekdayOf(today);
    // Sundays are red.
    line(NAMES[weekday], 0.043, 0.0125, 'ink');
    line(String(dayOfSeason(today)), -0.032, 0.06, weekday === 'sun' ? 'tomato' : 'ink', 0);
    line(seasonOf(today).toUpperCase(), -0.057, 0.0115, 'ink', 0.12);
  }

  return {
    follow(house, shop, layout, clock, lamps, out) {
      if (known?.house !== house || known.layout !== layout) {
        place(house, shop);
        known = { house, layout };
      }
      if (clock.day !== day) date(clock.day);
      for (const one of switches) {
        const isOn = one.lamps.some(({ id, on }) => on && !out?.has(id));
        if (isOn === one.isOn) continue;
        one.isOn = isOn;
        one.solid.move('lever', isOn ? LEVER : 0);
      }
      if (Math.abs(lamps - strength) > 0.004) {
        strength = lamps;
        for (const { solid, light } of shown.values()) if (light) solid.glow(lamps);
        // Dot is at home: the window over the shop and the gap under her door say the same.
        doors.get('stairs_door')?.glow(lamps);
      }
    },
    switchIn: (room) => switches.find((one) => one.room === room)?.solid ?? null,
    reset() {
      known = null;
    },
  };
}

function matrixOf({ shape, x, y, z, heading, long = 1, isUpright = false, askew }: Fitting): Matrix4 {
  const matrix = new Matrix4().makeRotationY(heading);
  if (askew) return matrix.multiply(new Matrix4().makeRotationZ(askew)).setPosition(x, y, z);
  if (long === 1) return matrix.setPosition(x, y, z);
  if (isUpright) matrix.multiply(new Matrix4().makeRotationZ(Math.PI / 2));
  return matrix.scale(new Vector3(long, 1, 1)).multiply(new Matrix4().makeTranslation(0, shape === 'cable_run' ? -RADIUS : 0, 0)).premultiply(new Matrix4().makeTranslation(x, y, z));
}

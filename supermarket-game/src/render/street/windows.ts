/** What our own house gives to the street at night: where the shop is lit behind its windows, and the lamps over its name. */
import { rooms, street } from '../../data/index';
import { isInside } from '../../shared/grid';
import { gapsOf, isOutside, type House } from '../building/house';
import { lampsOver, recessOf } from '../building/shopfront';
import type { Lamp } from '../lamps';
import { nth } from './nth';

/** Light with a width: it comes from the nearest point of a level line. */
export interface WideLight {
  x: number;
  y: number;
  z: number;
  /** From its middle to its side. */
  half: number;
}

export function litWindows({ owned }: House, on: readonly Lamp[]): WideLight[] {
  return gapsOf(owned).flatMap(({ opening: { kind, sill, top }, sides, span, wall }) => {
    const [inside, outside] = sides;
    if (kind !== 'window' || outside !== 'street' || isOutside(inside)) return [];
    const room = rooms.get(inside);
    if (!on.some((lamp) => isInside(room, lamp))) return [];
    return [{ x: (span[0] + span[1]) / 2, y: (sill + top) / 2, z: wall[1], half: (span[1] - span[0]) / 2 - 0.2 }];
  });
}

/** The lamps over the names of our shops: all those of one front as a single light. */
export function signLamps({ owned, rooms: ours }: House): WideLight[] {
  const gaps = gapsOf(owned).filter(({ sides }) => sides.includes('street'));
  return ours.flatMap(({ spec }) => {
    const recess = recessOf(gaps.filter(({ sides }) => sides.includes(spec.id)));
    if (!recess) return [];
    const places = lampsOver(recess.x);
    const [first, last] = [nth(places, 0), nth(places, places.length - 1)];
    return [{ x: (first + last) / 2, y: LAMP.y, z: street.pavement[0] + LAMP.out, half: (last - first) / 2 }];
  });
}

/** Where their bulbs are: height, and metres before the front. */
const LAMP = { y: 3.3, out: 0.46 };

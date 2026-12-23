import { FLOOR_HEIGHT } from '../render/bus.ts';
import type { ContainerSpec, Corner, OpeningSpec } from '../squeeze/index.ts';

// The size of the belly, from the room that the rules give it. All in the room of the squeeze engine: the joint of the cab is x = 0, the
// street y = 0, up and to the rear are negative.

export const FLOOR = -FLOOR_HEIGHT;
/** Skin of the shell: those outside stand this much further off. */
const THICK = 25;
/** Area of the belly for each regular person: at strain 1 they fill it by 1.17, as in the prototype that felt right. */
const EACH = 8700;

export interface Body {
  w: number;
  h: number;
  /** Rear wall and roof at rest. */
  rear: number;
  roof: number;
  spec: ContainerSpec & { corners: Corner[]; openings: OpeningSpec[] };
}

/** The belly grows in both directions, but more to the rear: a taller one would hide the town. */
export function bodyFor(room: number, holes: readonly string[], wide: boolean): Body {
  const h = Math.min(620, 352 * Math.pow(room / 15, 0.32));
  const w = (room * EACH + 3200) / h;
  const [rear, roof] = [-w, FLOOR - h];
  const long = Math.min(1, w / 1200);
  const corners: Corner[] = [
    { x: rear, y: roof, round: 62, stiff: 0.15, bow: 11 + 15 * long },
    { x: 0, y: roof, round: 58, stiff: 2.4 },
    { x: 0, y: FLOOR, round: 46, stiff: 1.6, bow: 5 },
    { x: rear, y: FLOOR, round: 46, stiff: 0.42, bow: 4 },
  ];
  // The door sits low at the rear, the window over it, the hatch in the roof behind the luggage.
  const sill = FLOOR - 46;
  const lintel = sill - (wide ? 142 : 114);
  const pane = Math.min(104, h - 62 - (FLOOR - lintel) - 44);
  const all: OpeningSpec[] = [
    { id: 'door', a: { x: rear, y: sill }, b: { x: rear, y: lintel }, open: 1 },
    { id: 'window', a: { x: rear, y: lintel - 42 }, b: { x: rear, y: lintel - 42 - pane }, open: 1 },
    { id: 'hatch', a: { x: rear + Math.max(118, w * 0.27) - 62, y: roof }, b: { x: rear + Math.max(118, w * 0.27) + 62, y: roof }, open: 1 },
  ];
  return { w, h, rear, roof, spec: { corners, openings: all.filter((o) => holes.includes(o.id)), thickness: THICK } };
}

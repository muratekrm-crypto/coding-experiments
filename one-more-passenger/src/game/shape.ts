import { DOOR, RING, sizeFor } from '../render/belly.ts';
import { BellyBody } from '../render/belly/body.ts';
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
  /** Act II: how tall the belly is, in cabs; 0 = a cabin of tin. */
  size: number;
  /** How many units of the bus one unit of this room is: people at the door grow with the belly, or nobody could take them by the back. */
  k: number;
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
  return { w, h, rear, roof, size: 0, k: 1, spec: { corners, openings: all.filter((o) => holes.includes(o.id)), thickness: THICK } };
}

/** Where the openings are in the belly: a place on its ring, or a part of its roof, and half as wide as they are, in units of the room. */
export const MOUTHS = { window: { ring: 0.092, half: 50 }, hatch: { roof: 0.73, half: 58 }, gangway: { ring: 0.436, half: 56 } } as const;
/** Half the height of the door of the belly, in units of the room, whatever its size: see `BellyBody.door`. */
const HALF = 62;

const probe = new BellyBody();
/** Number on the ring where the middle of an opening is. */
export function mouthAt(id: keyof typeof MOUTHS, body: BellyBody): number {
  const m = MOUTHS[id];
  return 'ring' in m ? m.ring * RING : body.roofAt(m.roof);
}

/**
 * Act II: the belly is somebody else's; to the squeeze engine it is a box with openings where the belly has its mouths, for whoever is on
 * the way in. The room is as much smaller than the bus as people are drawn larger: the street line and the joint of the cab are the same.
 */
export function doughFor(room: number, holes: readonly string[]): Body {
  const size = sizeFor(room);
  probe.settle({ size, strain: 0.15 });
  const { m } = probe;
  const k = Math.pow(m.g, DOOR);
  const p = { x: 0, y: 0 };
  probe.at(probe.door().i, 0, p);
  const rear = p.x / k;
  const roof = (m.bottom - m.h) / k;
  const floor = m.bottom / k;
  const at = Math.min(p.y / k, floor - HALF - 24);
  const corners: Corner[] = [
    { x: rear, y: roof, round: 62, stiff: 0.6 },
    { x: 0, y: roof, round: 58, stiff: 2.4 },
    { x: 0, y: floor, round: 30, stiff: 1.6 },
    { x: rear, y: floor, round: 30, stiff: 0.6 },
  ];
  const all: OpeningSpec[] = [{ id: 'door', a: { x: rear, y: at + HALF }, b: { x: rear, y: at - HALF }, open: 1 }];
  probe.at(mouthAt('window', probe), 0, p);
  const up = Math.max(roof + 62 + MOUTHS.window.half, Math.min(p.y / k, at - HALF - 34 - MOUTHS.window.half));
  all.push({ id: 'window', a: { x: rear, y: up + MOUTHS.window.half }, b: { x: rear, y: up - MOUTHS.window.half }, open: 1 });
  probe.at(mouthAt('hatch', probe), 0, p);
  all.push({ id: 'hatch', a: { x: p.x / k - MOUTHS.hatch.half, y: roof }, b: { x: p.x / k + MOUTHS.hatch.half, y: roof }, open: 1 });
  probe.at(mouthAt('gangway', probe), 0, p);
  const front = Math.max(roof + 58 + MOUTHS.gangway.half, p.y / k);
  all.push({ id: 'gangway', a: { x: 0, y: front - MOUTHS.gangway.half }, b: { x: 0, y: front + MOUTHS.gangway.half }, open: 1 });
  return { w: -rear, h: floor - roof, rear, roof, size, k, spec: { corners, openings: all.filter((o) => holes.includes(o.id)), thickness: THICK } };
}

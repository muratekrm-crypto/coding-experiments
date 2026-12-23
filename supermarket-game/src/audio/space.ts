/**
 * How a sound reaches the ear in our house: straight, through doorways and panes, or dully through a wall. Only the
 * plan is asked, no physics. Everything here is plain arithmetic, so it can be tested without a browser.
 */
import { rooms, walls } from '../data/index';
import { isThere, openingArea, type Owned } from '../data/plot';
import type { RoomId } from '../data/types';
import type { Rect } from '../shared/grid';

export interface Spot {
  x: number;
  y: number;
  z: number;
}

export interface Ear extends Spot {
  /** Radians, as everywhere: 0 looks to the street, π/2 along +x. */
  heading: number;
}

export interface Heard {
  /** Factor for the direct sound. */
  gain: number;
  /** −1 left to 1 right. */
  pan: number;
  /** Hz above which little is left. */
  cutoff: number;
  /** Share that goes into the reverberation, relative to the direct sound. */
  wet: number;
  /** Metres it travelled. */
  distance: number;
}

/** In the hands, or in the head. */
export const HERE: Heard = { gain: 1, pan: 0, cutoff: 20000, wet: 0.09, distance: 0 };

type Place = RoomId | 'street' | 'side_street' | 'lane' | 'flat';

interface Gate {
  id: string;
  area: Rect;
  y: number;
  joins: readonly [Place, Place];
  /** Decibels lost, and what is left of the high tones, shut and open. */
  shut: readonly [number, number];
  open: readonly [number, number];
}

const FREE = [0.5, 14000] as const;
const PANE = [13, 750] as const;
const LEAF = [11, 1100] as const;
/** Half a metre of brick. */
const WALL = [24, 380] as const;
/** More openings than this in a row are not worth following. */
const FAR = 4;

/** Decibels at a distance. A small shop: nothing is lost within arm's reach, and little across the room. */
export function fall(metres: number): number {
  return metres <= 1 ? 0 : -4.5 * Math.log2(metres) - 0.35 * Math.max(0, metres - 5);
}

export interface House {
  /** `open` names doors that stand open now. */
  hear(ear: Ear, source: Spot, open?: ReadonlySet<string>): Heard;
  roomAt(x: number, z: number): Place;
  /** Seconds of reverberation where the ear is: it grows with the shop. Outdoors 0. */
  echo(x: number, z: number): number;
}

const outdoors = new Set<string>(['street', 'side_street', 'lane', ...rooms.all.filter((room) => room.use === 'outside').map((room) => room.id)]);

/** Square metres. */
const sizeOf = new Map<string, number>(rooms.all.map(({ id, x, z }) => [id, (x[1] - x[0]) * (z[1] - z[0])]));

export function createHouse(owned: Owned): House {
  const gates = readGates(owned);
  const paths = new Map<string, Gate[][]>();

  const roomAt = (x: number, z: number): Place => {
    // Half a wall more on each side: whoever stands in a doorway is in one of the two rooms.
    const room = rooms.all.find((r) => r.use !== 'outside' && x >= r.x[0] - 0.25 && x <= r.x[1] + 0.25 && z >= r.z[0] - 0.25 && z <= r.z[1] + 0.25);
    if (room) return room.id;
    if (z > 0) return 'street';
    if (x > 21) return 'side_street';
    return z < -19 ? 'lane' : 'flat';
  };

  /** All ways from one room to another that never enter a room twice. */
  function ways(from: Place, to: Place): Gate[][] {
    const key = `${from}>${to}`;
    const known = paths.get(key);
    if (known) return known;
    const found: Gate[][] = [];
    const walk = (at: Place, way: Gate[], seen: Place[]): void => {
      if (at === to) {
        found.push(way);
        return;
      }
      if (way.length === FAR) return;
      for (const gate of gates) {
        const next = gate.joins[0] === at ? gate.joins[1] : gate.joins[1] === at ? gate.joins[0] : null;
        if (next && !seen.includes(next)) walk(next, [...way, gate], [...seen, next]);
      }
    };
    walk(from, [], [from]);
    paths.set(key, found);
    return found;
  }

  return {
    roomAt,

    echo(x, z) {
      const here = roomAt(x, z);
      if (!sizeOf.has(here) || outdoors.has(here)) return 0;
      // Rooms behind wide openings sound along, the less the further away they are.
      let [area, share, edge]: [number, number, Place[]] = [0, 1, [here]];
      const seen = new Set<Place>(edge);
      while (edge.length > 0) {
        for (const room of edge) area += (sizeOf.get(room) ?? 0) * share;
        share *= 0.6;
        const beside = gates.filter((gate) => gate.open === gate.shut && gate.joins.some((side) => edge.includes(side))).flatMap(({ joins }) => joins);
        edge = [...new Set(beside)].filter((room) => !seen.has(room) && !outdoors.has(room));
        for (const room of edge) seen.add(room);
      }
      return 0.24 + 0.032 * Math.sqrt(area);
    },

    hear(ear, source, open) {
      const straight = Math.hypot(source.x - ear.x, source.y - ear.y, source.z - ear.z);
      const [from, to] = [roomAt(ear.x, ear.z), roomAt(source.x, source.z)];
      let best = from === to ? { db: fall(straight), distance: straight, cutoff: 20000, towards: source } : { db: fall(straight) - WALL[0], distance: straight, cutoff: WALL[1] as number, towards: source };
      if (from !== to) {
        for (const way of ways(from, to)) {
          let [at, distance, lost, cutoff]: [Spot, number, number, number] = [ear, 0, 0, 20000];
          let towards: Spot | null = null;
          for (const gate of way) {
            const through = crossing(gate, source);
            distance += Math.hypot(through.x - at.x, through.y - at.y, through.z - at.z);
            const [db, top] = open?.has(gate.id) ? gate.open : gate.shut;
            lost += db;
            cutoff = Math.min(cutoff, top);
            towards ??= beyond(ear, through, source);
            at = through;
          }
          distance += Math.hypot(source.x - at.x, source.y - at.y, source.z - at.z);
          const db = fall(distance) - lost;
          if (db > best.db) best = { db, distance, cutoff, towards: towards ?? source };
        }
      }

      const [dx, dz] = [best.towards.x - ear.x, best.towards.z - ear.z];
      const flat = Math.hypot(dx, dz);
      const [ahead, right] = flat < 1e-6 ? [1, 0] : [(dx * Math.sin(ear.heading) + dz * Math.cos(ear.heading)) / flat, (dz * Math.sin(ear.heading) - dx * Math.cos(ear.heading)) / flat];
      // Close to the head left and right lose their meaning, and hands would jump about.
      const near = Math.min(1, flat / 0.8);
      const behind = Math.max(0, -ahead) * near;
      // Air and shoulders take the high tones.
      const air = 20000 / (1 + (best.distance / 16) ** 2) / (1 + 0.8 * behind);
      return {
        gain: 10 ** ((best.db - behind) / 20),
        pan: right * near * 0.78,
        cutoff: Math.min(best.cutoff, air),
        wet: 0.09 + 0.3 * (1 - Math.exp(-best.distance / 6)) + (from === to ? 0 : 0.1),
        distance: best.distance,
      };
    },
  };
}

function readGates(owned: Owned): Gate[] {
  const outside = (side: string): Place => (outdoors.has(side) && rooms.has(side) ? 'street' : side) as Place;
  const gates: Gate[] = walls.all.flatMap((wall) =>
    wall.openings
      .filter((opening) => isThere(opening, owned))
      .map((opening) => {
        const [a, b] = opening.joins.map(outside) as [Place, Place];
        // Doors between our own rooms stand open all day; those to the outside fall shut by themselves.
        const inside = [a, b].every((side) => rooms.has(side) && owned(side as RoomId));
        const free = opening.kind === 'passage' || (opening.kind === 'door' && inside);
        return {
          id: opening.id,
          area: openingArea(wall, opening),
          y: (opening.sill + opening.top) / 2,
          joins: [a, b] as const,
          shut: free ? FREE : opening.kind === 'door' ? LEAF : PANE,
          open: opening.kind === 'window' ? PANE : FREE,
        };
      }),
  );
  // Round the corner of the house there is only air.
  gates.push({ id: 'corner', area: { x: [21.5, 26], z: [0, 1] }, y: 2, joins: ['street', 'side_street'], shut: FREE, open: FREE });
  return gates;
}

/** One hears the opening, and in the opening itself what lies behind it: so nothing jumps when one walks through. */
function beyond(ear: Spot, through: Spot, source: Spot): Spot {
  const share = Math.max(0, 1 - Math.hypot(through.x - ear.x, through.z - ear.z) / 1.5);
  const between = (a: number, b: number) => a + (b - a) * share;
  return { x: between(through.x, source.x), y: between(through.y, source.y), z: between(through.z, source.z) };
}

/** The point of an opening that lies nearest to the straight way: it slides along with whoever passes. */
function crossing({ area, y }: Gate, source: Spot): Spot {
  const inside = ([from, to]: readonly [number, number], value: number) => Math.max(from, Math.min(to, value));
  return { x: inside(area.x, source.x), y, z: inside(area.z, source.z) };
}

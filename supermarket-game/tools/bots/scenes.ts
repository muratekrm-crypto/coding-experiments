/** Shops in the middle of their life, to be looked at: with somebody who keeps them, people in them, and a clock that has gone on. */
import { isFree } from '../../src/game/move/solids';
import * as exact from '../../src/shared/exact';
import type { Point } from '../../src/shared/grid';
import { kinds, type KindId } from '../../src/data/kinds';
import { HOUR } from '../../src/shared/calendar';
import { shelvesOf } from '../../src/sim/look/shelves';
import { slotAt } from '../../src/sim/state/displays';
import { servedAt } from '../../src/sim/state/tills';
import type { Sim } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import type { CharacterId } from './characters';
import { hire } from './week';

export interface Wanted {
  preset: string;
  /** The first moment after this hour that suits; 8 is before anything is done. */
  hour: number;
  who?: CharacterId;
  seed?: number;
  /** So many people at once are sent in, which no ordinary day would do: for measuring. */
  crowd?: number;
  /** Where one will look from: nobody may stand before the lens. */
  from?: Tripod;
  suits?: 'any' | 'busy' | 'face' | 'paying' | 'reach' | 'enter';
}

export interface Tripod {
  pos: [number, number, number];
  look: [number, number, number];
  fov?: number;
}

export interface Shot {
  state: string;
  hour: number;
  people: number;
  /** Where to look from, if the moment is about one person or one shelf. */
  camera: Tripod | null;
}

const UP = 0.06;

/** Plays until the moment has come. null if it did not come on that day. */
export function shopAt({ preset, hour, who = 'average', seed = 1, suits = 'any', crowd = 0, from }: Wanted): Shot | null {
  const sim = startPreset(preset, { seed });
  const keeper = hire(sim, who, seed);
  const { day } = sim.state.clock;
  const job = keeper.day();
  let sent = 0;
  while (sim.state.clock.day === day) {
    const { clock, tick, bodies } = sim.state;
    const count = Object.keys(bodies).length;
    // From an hour before on, one a second.
    if (sent < crowd * 3 && count < crowd && clock.phase === 'open' && clock.time >= (hour - 1) * HOUR && tick % 10 === 0) {
      sim.do({ type: 'shopper.send', kind: (kinds.all[sent % kinds.all.length] as { id: KindId }).id, luck: sent, from: sent % 2 ? 'left' : 'right' });
      sent++;
    }
    if (clock.time >= hour * HOUR && count >= crowd && (!from || isClear(sim, from))) {
      const camera = CAMERAS[suits](sim);
      if (camera !== false) return { state: JSON.stringify(sim.state), hour: sim.state.clock.time / HOUR, people: Object.keys(sim.state.bodies).length, camera };
    }
    if (job.next().done) break;
    if (sim.state.clock.phase === 'open' || sim.state.clock.phase === 'closing') sim.tick();
    sim.drain();
  }
  return null;
}

/** False: not now. null: now, and the camera is not ours to say. */
const CAMERAS: Record<NonNullable<Wanted['suits']>, (sim: Sim) => Tripod | null | false> = {
  any: () => null,
  busy: ({ state }) => (Object.keys(state.bodies).length >= (state.shop.rooms.yard ? 17 : 6) ? null : false),
  paying: ({ state }) => (Object.values(state.tills).some((till) => { const stage = servedAt(till)?.stage; return stage === 'cash' || stage === 'laid'; }) ? null : false),
  face(sim) {
    for (const { x, z, heading, eye, height, gait } of Object.values(sim.state.bodies)) {
      if (gait !== 'stand' || height < 1.45 || z > -0.6) continue;
      // A little to the side: a face from straight ahead shows least of its shape.
      const [dx, dz] = [exact.sin(heading + 0.3), exact.cos(heading + 0.3)];
      if (!isOpen(sim, { x, z }, { x: x + dx * 1.5, z: z + dz * 1.5 })) continue;
      return { pos: [x + dx * 1.5, eye + UP, z + dz * 1.5], look: [x, eye - 0.08, z], fov: 34 };
    }
    return false;
  },
  reach(sim) {
    for (const { x, z, heading, eye, gesture } of Object.values(sim.state.bodies)) {
      if (gesture?.kind !== 'reach' || gesture.start < sim.state.tick - 1) continue;
      for (const side of [1.7, -1.7]) {
        const [dx, dz] = [exact.sin(heading + side), exact.cos(heading + side)];
        if (isOpen(sim, { x, z }, { x: x + dx * 2, z: z + dz * 2 })) return { pos: [x + dx * 2, 1.5, z + dz * 2], look: [x + exact.sin(heading) * 0.2, eye - 0.4, z + exact.cos(heading) * 0.2], fov: 50 };
      }
    }
    return false;
  },
  enter: ({ state }) => (Object.values(state.bodies).some(({ x, z }) => x > 5 && x < 7.5 && z > 0 && z < 0.5) && Object.values(state.shoppers).some(({ doing }) => doing === 'comes') ? { pos: [6.9, 1.6, -3.1], look: [6.45, 1.05, 0], fov: 55 } : false),
};

/** Nobody within arm's length of the camera, or right before it. */
function isClear({ state }: Sim, { pos, look }: Tripod): boolean {
  const far = exact.length(look[0] - pos[0], look[2] - pos[2]) || 1;
  const [dx, dz] = [(look[0] - pos[0]) / far, (look[2] - pos[2]) / far];
  return Object.values(state.bodies).every(({ x, z }) => {
    const ahead = (x - pos[0]) * dx + (z - pos[2]) * dz;
    const aside = Math.abs((x - pos[0]) * dz - (z - pos[2]) * dx);
    return exact.length(x - pos[0], z - pos[2]) > 0.8 && !(ahead > 0 && ahead < 1.9 && aside < 0.7);
  });
}

/** Nothing stands between two places on the floor. */
function isOpen(sim: Sim, from: Point, to: Point): boolean {
  return Array.from({ length: 9 }, (_, i) => (i + 2) / 10).every((t) => {
    const at = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
    return isFree(sim.derived.walkFloor, at.x, at.z, 0.12) && Object.values(sim.state.bodies).every((body) => (body.x === from.x && body.z === from.z) || exact.length(body.x - at.x, body.z - at.z) > 0.35);
  });
}

/** One metre before the fullest piece of shelf, at the height of the goods; and along the longest aisle. */
export function camerasOf(preset: string): { shelf: Tripod; aisle: Tripod } {
  const sim = startPreset(preset);
  const { state } = sim;
  const { all } = shelvesOf(sim);
  const filled = (piece: number) => all.filter(({ place }) => place.piece === piece && (slotAt(state.shop, place)?.count ?? 0) > 0).length;
  const walls = all.filter(({ kind, y }) => kind === 'wall_shelf' && y > 1.1 && y < 1.6);
  const most = Math.max(...walls.map(({ place }) => filled(place.piece)));
  // Rather in the middle of the long wall than in a corner.
  const best = walls.filter(({ place }) => filled(place.piece) >= most - 1).toSorted((a, b) => exact.length(a.x - 2.5, a.z + 5.5) - exact.length(b.x - 2.5, b.z + 5.5) || a.n - b.n)[0];
  if (!best) throw new Error(`There is no shelf along a wall in ${preset}`);
  const { x, y, z, outX, outZ } = best;
  return {
    shelf: { pos: [x + outX, 1.5, z + outZ], look: [x, y - 0.05, z], fov: 58 },
    aisle: { pos: [1.15, 1.6, -0.75], look: [1.2, 1.15, -5.7], fov: 58 },
  };
}

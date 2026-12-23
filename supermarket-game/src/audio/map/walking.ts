/** Feet on the floor, and the player's way through the shop door. Seen in the state: steps are no events. */
import type { Ctx } from '../../app';
import { floors, rooms } from '../../data/index';
import type { Hit, SoundMap } from '../rules';
import type { SoundId } from '../table';
import { bell } from './doors';

/** Metres from one step to the next: a little longer the faster one walks. */
const STRIDE = 0.68;
/** Steps further away than this only blur. */
const EARSHOT = 9;
/** A jump and not a walk: a new place in a test, or a load. */
const JUMP = 1.5;
/** The bell hangs over this opening of the front. */
const DOOR = { from: 5.9, to: 7.1, line: 0.25 };

interface Walker {
  x: number;
  z: number;
  /** Metres since the last step. */
  way: number;
}

const walkers = new Map<number, Walker>();

export function groundAt({ sim }: Ctx, x: number, z: number): SoundId {
  const room = rooms.all.find((r) => r.use !== 'outside' && x > r.x[0] - 0.25 && x < r.x[1] + 0.25 && z > r.z[0] - 0.25 && z < r.z[1] + 0.25);
  const floor = room && sim.state.shop.rooms[room.id]?.floor;
  if (!floor) return 'step_pavement';
  const { material } = floors.get(floor);
  return material.startsWith('wood') ? 'step_wood' : material === 'brick' ? 'step_pavement' : 'step_terrazzo';
}

/** `id` 0 is ourselves: heard from above our own feet, and not from somewhere in the room. */
function walk(ctx: Ctx, id: number, x: number, z: number, speed: number, hits: Hit[]): void {
  const { player } = ctx.sim.state;
  const known = walkers.get(id);
  if (!known || Math.hypot(x - known.x, z - known.z) > JUMP) {
    walkers.set(id, { x, z, way: 0 });
    return;
  }
  const moved = Math.hypot(x - known.x, z - known.z);
  const isIn = z < DOOR.line;
  if (id === 0 && isIn !== known.z < DOOR.line && x > DOOR.from - 0.3 && x < DOOR.to + 0.3) {
    // On the inner side of the door, where the bell hangs. Other people: doors.ts.
    const at = { x: 6.5, y: 1.2, z: 0 };
    hits.push({ sound: 'door_open', at, gap: 1.2, db: -2 }, { ...bell(at, isIn ? 'in' : 'out'), delay: 0.09 }, { sound: 'door_close', at, delay: 1.1, gap: 1.2, db: -3 });
  }
  known.way += moved;
  [known.x, known.z] = [x, z];
  if (known.way < STRIDE * (0.85 + 0.12 * speed)) return;
  known.way = 0;
  if (id === 0) hits.push({ sound: groundAt(ctx, x, z), db: player.crouched ? -7 : 0 });
  else if (Math.hypot(x - player.x, z - player.z) < EARSHOT) hits.push({ sound: groundAt(ctx, x, z), at: { x, y: 0.1, z }, db: -1, weight: 0 });
}

export const walking: SoundMap = {
  reset: () => walkers.clear(),

  tick(ctx) {
    const { player, bodies } = ctx.sim.state;
    const hits: Hit[] = [];
    const before = walkers.get(0);
    const speed = before ? Math.hypot(player.x - before.x, player.z - before.z) * 10 : 0;
    walk(ctx, 0, player.x, player.z, speed, hits);
    for (const body of Object.values(bodies)) walk(ctx, body.id, body.x, body.z, body.speed, hits);
    for (const id of walkers.keys()) if (id !== 0 && !bodies[id]) walkers.delete(id);
    return hits;
  },
};

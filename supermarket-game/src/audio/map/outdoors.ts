/** What comes in from Lantern Street and from the harbour behind it. Seen from inside, it comes through door and window. */
import type { SoundMap } from '../rules';
import type { Spot } from '../space';
import type { Ctx } from '../../app';
import { HOUR } from '../../shared/calendar';

const hourOf = ({ sim }: Ctx) => sim.state.clock.time / HOUR;

/**
 * Street, wind and sea have no place: they are everywhere out there. So their source walks along with us, always the
 * same few metres away on the other side of the front, and is made up for what this distance takes.
 */
function outside({ sim }: Ctx, right: number, ahead: number): Spot {
  const { x, z } = sim.state.player;
  return { x: x + right, y: 2, z: Math.max(1 + ahead, z + ahead) };
}

export const outdoors: SoundMap = {
  loops(ctx) {
    const hour = hourOf(ctx);
    // In the evening the town goes home, and one hears further.
    const late = hour < 7 || hour > 19;
    // Indoors a little more than the walls would allow: one wants to know that the sea is there.
    const indoors = ctx.sim.state.player.z < 0.25;
    return [
      { key: 'street', sound: 'street', at: outside(ctx, 0, 0.5), db: (indoors ? 11 : 0) - (late ? 8 : 0) },
      { key: 'wind', sound: 'wind', at: outside(ctx, -2, 1), db: indoors ? 10 : 1 },
      // Down the side street, where the road ends.
      { key: 'sea', sound: 'sea', at: outside(ctx, 5, 2), db: (indoors ? 14 : 9) + (late ? 3 : 0) },
    ];
  },

  chances: [
    { sound: 'gull', every: [14, 50], when: (ctx) => hourOf(ctx) > 6 && hourOf(ctx) < 20.5, at: (_, random) => ({ x: -6 + random() * 34, y: 8, z: 6 + random() * 6 }), db: 17 },
    { sound: 'halyard', every: [35, 110], when: () => true, at: () => ({ x: 24, y: 6, z: 12 }), db: 20 },
  ],
};

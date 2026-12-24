/** The shop by itself: what one hears when nobody does anything. The more goes on, the less of it is there. */
import type { Ctx } from '../../app';
import { furniture as catalogue } from '../../data/index';
import { HOUR, seasonOf } from '../../shared/calendar';
import { isInside } from '../places';
import type { Chance, Hit, Loop, SoundMap } from '../rules';
import type { Spot } from '../space';
import { clockSpot } from './day';
import { stirring } from './people';

/** In its niche under the window, and the pipe that feeds it, along the wall under the picture rail: src/render/building/niches.ts and pipe.ts. */
export const RADIATOR: Spot = { x: 1.81, y: 0.3, z: 0 };
const PIPE: Spot = { x: 0.06, y: 2.87, z: -3.4 };
/** So much life in the shop, and nobody hears a clock any more. */
const BUSY = 7;
/** The nearest ones, and metres within which a bulb is heard to sing. */
const LAMPS = { most: 2, near: 5 };

const hourOf = ({ sim }: Ctx) => sim.state.clock.time / HOUR;
const isEvening = ({ sim }: Ctx) => sim.state.clock.phase === 'closing' || sim.state.clock.phase === 'evening' || sim.state.clock.time > 18.5 * HOUR;
const isMorning = (ctx: Ctx) => ctx.sim.state.clock.phase === 'morning' || (!isEvening(ctx) && hourOf(ctx) < 9.5);
const areWeInside = ({ sim }: Ctx) => isInside(sim.state.player.x, sim.state.player.z);
const isCalm = (ctx: Ctx) => areWeInside(ctx) && stirring() < 2;

const chances: Chance[] = [
  {
    name: 'radiator',
    every(ctx) {
      if (!isMorning(ctx) || !areWeInside(ctx) || seasonOf(ctx.sim.state.clock.day) === 'summer' || stirring() > BUSY) return null;
      return ctx.sim.state.clock.phase === 'morning' ? [3, 13] : [8, 30];
    },
    /** The iron stretches: one tick, or three that become slower. Further away the pipe answers. */
    play(_, random) {
      if (random() < 0.2) return { sound: 'pipe_knock', at: PIPE, db: 4 };
      const ticks = 1 + Math.floor(random() * 3.4);
      let delay = 0;
      return Array.from({ length: ticks }, (__, i): Hit => {
        const hit: Hit = { sound: 'radiator_tick', at: RADIATOR, delay, gap: 0, db: 7 - 2 * i, most: 4 };
        delay += (0.35 + random() * 0.5) * (1 + 0.5 * i);
        return hit;
      });
    },
  },
  {
    name: 'wood',
    every: (ctx) => (isEvening(ctx) && isCalm(ctx) ? [14, 50] : null),
    play: (_, random) => ({ sound: 'wood_settle', at: { x: random() * 8, y: 2.8, z: -6 * random() }, db: -1 }),
  },
  {
    name: 'upstairs',
    // Dot, in slippers, unless she sits at the piano. In a busy shop nobody looks up.
    every: (ctx) => (isCalm(ctx) && !ctx.music?.atPiano ? (isMorning(ctx) || isEvening(ctx) ? [45, 120] : [110, 300]) : null),
    play(_, random) {
      const steps = 4 + Math.floor(random() * 5);
      const [x, z, way] = [2 + random() * 4, -1.5 - random() * 3, random() * 6.28];
      return Array.from({ length: steps }, (__, i): Hit => ({
        sound: 'upstairs', at: { x: x + Math.sin(way) * 0.42 * i, y: 3.3, z: z + Math.cos(way) * 0.42 * i }, delay: i * 0.74 + random() * 0.05, gap: 0, db: 1 + (i % 2), line: 'dot', weight: 0,
        ...(i === 0 && { caption: 'Steps upstairs' }),
      }));
    },
  },
];

export const room: SoundMap = {
  loops(ctx) {
    // The room itself, wherever one stands in it. Outdoors there is enough else.
    if (!areWeInside(ctx)) return [];
    const { player, shop } = ctx.sim.state;
    const list: Loop[] = [{ key: 'room', sound: 'room_tone', db: isEvening(ctx) || ctx.sim.state.clock.phase === 'morning' ? -8 : -6.5 }];
    const stir = stirring();
    const clock = clockSpot(shop);
    if (clock && stir < BUSY) list.push({ key: 'clock', sound: 'clock_tick', at: clock, db: -4 - 1.5 * stir, fade: 2.5 });
    if (stir < BUSY) {
      const far = (piece: { x: number; z: number }) => Math.hypot(piece.x - player.x, piece.z - player.z);
      const lamps = Object.values(shop.furniture).filter((piece) => piece.on && catalogue.get(piece.kind).lamp && far(piece) < LAMPS.near);
      for (const piece of lamps.toSorted((a, b) => far(a) - far(b)).slice(0, LAMPS.most)) {
        list.push({ key: `lamp ${piece.id}`, sound: 'lamp_hum', at: { x: piece.x, y: catalogue.get(piece.kind).lamp?.y ?? 2.3, z: piece.z }, db: -14 - stir });
      }
    }
    return list;
  },

  chances,
};

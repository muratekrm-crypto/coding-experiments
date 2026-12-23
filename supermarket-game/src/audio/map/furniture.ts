/** Furniture that comes, moves, is painted and switched; and what hums while it is on. */
import { furniture as catalogue } from '../../data/index';
import type { Piece } from '../../sim/state/shop';
import type { Loop, SoundMap } from '../rules';
import type { Spot } from '../space';

const spotOf = (piece: Pick<Piece, 'x' | 'z'> | undefined, y = 0.6): Spot | null => (piece ? { x: piece.x, y, z: piece.z } : null);

/** What has a compressor. */
const COOL = /fridge|chiller|freezer|cooler|cold/;
/** More than these are a machine room: the nearest ones stand for all. */
const MOST_HUMS = 3;

export const furniture: SoundMap = {
  events: {
    'furniture.bought': ({ at }) => ({ sound: 'furniture_put', at: spotOf(at) }),
    'furniture.moved': ({ to }) => [
      { sound: 'furniture_slide', at: spotOf(to, 0.1) },
      { sound: 'furniture_put', at: spotOf(to), delay: 0.55, db: -3 },
    ],
    'furniture.sold': ({ at }) => ({ sound: 'furniture_slide', at: spotOf(at, 0.1), pitch: 1 }),
    'furniture.painted': ({ piece }, { sim }) => [0, 1].map((i) => ({ sound: 'paint', at: spotOf(sim.state.shop.furniture[piece]), delay: i * 0.46, gap: 0, db: -2 * i })),
    'furniture.switched'({ piece, on, by }, { sim }) {
      const thing = sim.state.shop.furniture[piece];
      if (!thing) return null;
      const { lamp } = catalogue.get(thing.kind);
      // The switch is where the hand is, the lamp where it hangs.
      const click = { sound: on ? ('switch_on' as const) : ('switch_off' as const), ...(by === 0 ? {} : { at: spotOf(thing, 1.2) }) };
      return on && lamp ? [click, { sound: 'lamp_warm', at: spotOf(thing, lamp.y), delay: 0.05 }] : click;
    },
    'room.changed': () => [0, 1, 2].map((i) => ({ sound: 'paint', delay: i * 0.46, gap: 0, db: -2 * i })),
    'front.changed': () => [0, 1, 2].map((i) => ({ sound: 'paint', at: { x: 4, y: 1.5, z: 0.6 }, delay: i * 0.46, gap: 0, db: -2 * i })),
  },

  silent: {
    'room.bought': 'a moment for the motif, which the music plays',
  },

  loops({ sim }) {
    const { shop, player } = sim.state;
    return Object.values(shop.furniture)
      .filter((piece) => piece.on && COOL.test(piece.kind))
      .toSorted((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))
      .slice(0, MOST_HUMS)
      .map((piece): Loop => ({ key: `hum ${piece.id}`, sound: 'fridge', at: spotOf(piece, 0.3) }));
  },
};

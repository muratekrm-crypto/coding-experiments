/** Furniture that comes, moves, is painted and switched; and what hums while it is on. */
import { furniture as catalogue } from '../../data/index';
import type { Player } from '../../game/player';
import type { Piece } from '../../sim/state/shop';
import type { Hit, Loop, SoundMap } from '../rules';
import type { Spot } from '../space';

const spotOf = (piece: Pick<Piece, 'x' | 'z'> | undefined, y = 0.6): Spot | null => (piece ? { x: piece.x, y, z: piece.z } : null);

/** What has a compressor. */
const COOL = /fridge|chiller|freezer|cooler|cold/;
/** What has to be started, and hangs on a cord. */
const TUBES = /tube/;
/** How many lamps one press has switched so far. */
let row = { tick: -1, count: 0 };
/** More than these are a machine room: the nearest ones stand for all. */
const MOST_HUMS = 3;

/** One press beside the door for all lamps of a room: src/game/switches.ts. */
const isAtTheWall = ({ player }: { player?: Partial<Player> }): boolean => player?.aim?.target.kind === 'switch';

export const furniture: SoundMap = {
  reset: () => {
    row = { tick: -1, count: 0 };
  },

  events: {
    'furniture.bought': ({ at }) => ({ sound: 'furniture_put', at: spotOf(at) }),
    'furniture.moved': ({ to }) => [
      { sound: 'furniture_slide', at: spotOf(to, 0.1) },
      { sound: 'furniture_put', at: spotOf(to), delay: 0.55, db: -3 },
    ],
    'furniture.sold': ({ at }) => ({ sound: 'furniture_slide', at: spotOf(at, 0.1), pitch: 1 }),
    'furniture.painted': ({ piece }, { sim }) => [0, 1].map((i) => ({ sound: 'paint', at: spotOf(sim.state.shop.furniture[piece]), delay: i * 0.46, gap: 0, db: -2 * i })),
    'furniture.switched'({ piece, on, by }, ctx) {
      const { sim } = ctx;
      const thing = sim.state.shop.furniture[piece];
      if (!thing) return null;
      const { lamp } = catalogue.get(thing.kind);
      const { tick } = sim.state;
      row = { tick, count: row.tick === tick ? row.count + 1 : 0 };
      // The switch is where the hand is, the lamp where it hangs. A tube has a cord, unless the switch at the wall was meant.
      const hasCord = TUBES.test(thing.kind) && !isAtTheWall(ctx);
      const click: Hit = { sound: hasCord ? 'cord_pull' : on ? 'switch_on' : 'switch_off', ...(by === 0 ? {} : { at: spotOf(thing, 1.2) }) };
      if (!on || !lamp) return click;
      // No two lamps come on in the same moment, and behind the first ones nobody counts.
      const { count } = row;
      const at = { at: spotOf(thing, lamp.y), delay: 0.05 + 0.085 * count, gap: 0, most: 5, db: -1.5 * Math.min(4, count) };
      return [click, { sound: TUBES.test(thing.kind) ? 'tube_start' : 'lamp_warm', ...at }];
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

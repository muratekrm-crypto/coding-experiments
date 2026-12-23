/**
 * Lantern Street and the harbour behind it. From inside all of it comes through door and window; while the door stands
 * open there is more of it. How much goes on at which hour is written in town.ts.
 */
import type { Ctx } from '../../app';
import { HOUR } from '../../shared/calendar';
import { isBehindGlass, isInside } from '../places';
import type { Chance, Hit, SoundMap } from '../rules';
import type { Spot } from '../space';
import { schoolRings, townAt, windAt, type Town } from '../town';

/** How much louder street, wind and sea are inside than walls would allow: one wants to know that the sea is there. */
const INDOORS = { street: 7.5, wind: 7, sea: 10.5 };
/** An open door lets in enough by itself. */
const OPEN_DOOR = 5;
/** The same for what happens once and far away, inside and outside. The higher it is, the more of it the pane keeps. */
const far = (ctx: Ctx, inside: number, outdoors: number) => (isBehindGlass(ctx.sim.state) ? inside : outdoors);

const dayOf = ({ sim }: Ctx) => sim.state.clock.day;

/** The hour out there. The clock stands still while we get ready and while we tidy up, but the town does not wait. */
export function hourOutside({ sim }: Ctx): number {
  const { time, phase } = sim.state.clock;
  const hour = time / HOUR;
  if (phase === 'morning') return Math.min(hour, 8) - 1.4;
  return phase === 'open' ? hour : Math.min(23.5, hour + 1);
}

/** Kept for the tick: it is asked many times and changes slowly. */
let [asked, town, wind] = ['', null as Town | null, 0];
function now(ctx: Ctx): { town: Town; wind: number } {
  const hour = Math.round(hourOutside(ctx) * 20) / 20;
  const key = `${dayOf(ctx)} ${hour}`;
  if (key !== asked || !town) [asked, town, wind] = [key, townAt(hour, dayOf(ctx)), windAt(hour, dayOf(ctx))];
  return { town, wind };
}

const areWeInside = ({ sim }: Ctx) => isInside(sim.state.player.x, sim.state.player.z);

/** Through the window one would see that nobody is there. */
function looksOut({ sim }: Ctx): boolean {
  const { x, z, heading } = sim.state.player;
  return !isInside(x, z) || z > -1 || Math.cos(heading) > 0.1;
}

/**
 * Street, wind and sea have no place: they are everywhere out there. So their source walks along with us, always the
 * same few metres away on the other side of the front, and is made up for what this distance takes.
 */
function outside({ sim }: Ctx, right: number, ahead: number): Spot {
  const { x, z } = sim.state.player;
  return { x: x + right, y: 2, z: Math.max(1 + ahead, z + ahead) };
}

/** From so many a minute to seconds between two of them. */
const often = (perMinute: number): readonly [number, number] | null => (perMinute < 0.03 ? null : [24 / perMinute, 96 / perMinute]);

const gull = (random: () => number): Spot => ({ x: -6 + random() * 34, y: 8, z: 6 + random() * 6 });

const TREADS = ['tread_leather_pavement', 'tread_rubber_pavement', 'tread_boot_pavement', 'tread_clog_pavement', 'tread_sneaker_pavement'] as const;

const chances: Chance[] = [
  {
    name: 'gulls',
    every: (ctx) => often(now(ctx).town.gulls),
    /** One calls, and often another one from somewhere else has something to say to that. */
    play(ctx, random) {
      const db = far(ctx, 27, 14);
      const hits: Hit[] = [{ sound: 'gull', at: gull(random), db }];
      let delay = 0;
      for (let more = random(); more < 0.55 && hits.length < 4; more = random()) {
        delay += 1.6 + random() * 2.8;
        hits.push({ sound: 'gull', at: gull(random), delay, gap: 0, db: db - 2 - 3 * random(), pitch: -1.5 + 3 * random() });
      }
      return hits;
    },
  },
  {
    name: 'sparrows',
    every: (ctx) => often(now(ctx).town.sparrows),
    play: (ctx, random) => ({ sound: 'sparrows', at: { x: random() * 10, y: 5, z: 8 + random() * 2 }, db: far(ctx, 31, 9) }),
  },
  {
    name: 'halyard',
    // The rope at the mast has nothing to do on a still day.
    every: (ctx) => often(0.2 + 2.6 * now(ctx).wind ** 1.5),
    play: (ctx, random) => ({ sound: 'halyard', at: { x: 24, y: 6, z: 12 }, db: far(ctx, 22, 16) + 4 * now(ctx).wind + random() }),
  },
  {
    name: 'pane',
    every: (ctx) => (now(ctx).wind > 0.55 && areWeInside(ctx) ? often(5 * (now(ctx).wind - 0.4)) : null),
    play: (ctx) => ({ sound: 'pane', at: { x: 2.9, y: 1.8, z: -0.1 }, db: 10 * (now(ctx).wind - 0.8) }),
  },
  {
    name: 'ship',
    every: (ctx) => often(now(ctx).town.ships),
    play: (ctx) => ({ sound: 'ship', at: { x: 25, y: 4, z: 13 }, db: far(ctx, 30, 19), caption: 'A ship, far out', weight: 0 }),
  },
  {
    name: 'somebody passes',
    every: (ctx) => (areWeInside(ctx) ? often(now(ctx).town.feet) : null),
    /** Round the corner, where one cannot look. Those who pass the window are people of the simulation. */
    play(_, random) {
      const sound = TREADS[Math.floor(random() * TREADS.length)] as (typeof TREADS)[number];
      const [pace, length] = [0.46 + random() * 0.14, 0.62 + random() * 0.16];
      const steps = 8 + Math.floor(random() * 7);
      const comes = random() < 0.5;
      const pitch = -1 + 2 * random();
      return Array.from({ length: steps }, (__, i): Hit => ({
        sound, at: { x: 10.2 + (comes ? steps - i : i) * length, y: 0.1, z: 1.4 }, delay: i * pace, gap: 0, pitch, line: 'passer', weight: 0,
        // It comes out of the noise and goes back into it.
        db: 13 - 5 * Math.abs((2 * i) / (steps - 1) - 1),
      }));
    },
  },
  {
    name: 'bicycle',
    every: (ctx) => (areWeInside(ctx) ? often(now(ctx).town.bicycles) : null),
    /** Along the street if nobody looks, down the side street if somebody does. */
    play(ctx, random) {
      const comes = random() < 0.5;
      const ends: [Spot, Spot] = looksOut(ctx) ? [{ x: 22, y: 0.6, z: 13 }, { x: 22, y: 0.6, z: 0.5 }] : [{ x: -7, y: 0.6, z: 5 }, { x: 17, y: 0.6, z: 5 }];
      const [at, to] = comes ? ends : ends.toReversed() as [Spot, Spot];
      const db = looksOut(ctx) ? 20 : 15;
      const middle = { x: (at.x + to.x) / 2, y: 1, z: (at.z + to.z) / 2 };
      return [
        { sound: 'bicycle', at, to, db, caption: 'A bicycle goes by', weight: 0 },
        ...(random() < 0.35 ? [{ sound: 'bicycle_bell' as const, at: middle, delay: 1.2 + random(), db: db - 1 }] : []),
      ];
    },
  },
];

/** The day on which the school bell has rung already. */
let rang = -1;

export const street: SoundMap = {
  reset: () => {
    [asked, town, rang] = ['', null, -1];
  },

  loops(ctx) {
    const at = now(ctx);
    const inside = areWeInside(ctx);
    const isOpen = !isBehindGlass(ctx.sim.state);
    const more = (what: keyof typeof INDOORS) => (inside ? INDOORS[what] - (isOpen ? OPEN_DOOR : 0) : 0);
    return [
      { key: 'street', sound: 'street', at: outside(ctx, 0, 0.5), db: more('street') + at.town.street },
      { key: 'wind', sound: 'wind', at: outside(ctx, -2, 1), db: more('wind') - 5 + 11 * at.wind },
      // Down the side street, where the road ends.
      { key: 'sea', sound: 'sea', at: outside(ctx, 5, 2), db: (inside ? 0 : 9) + more('sea') + at.town.sea + 2 * at.wind - 1 },
    ];
  },

  chances,

  tick(ctx) {
    const { time, day, phase } = ctx.sim.state.clock;
    if (phase !== 'open' || rang === day || time < 8.03 * HOUR || time > 8.3 * HOUR || !schoolRings(day)) return [];
    rang = day;
    return Array.from({ length: 7 }, (_, i): Hit => ({ sound: 'school_bell', at: { x: 23, y: 7, z: 9 }, delay: i * 1.45, gap: 0, db: far(ctx, 22, 14) - (i === 0 ? 2 : 0), line: 'school', most: 3, weight: 0, ...(i === 0 && { caption: 'The school bell, for nobody' }) }));
  },
};

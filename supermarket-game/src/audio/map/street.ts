/**
 * Lantern Street and the harbour behind it. From inside all of it comes through door and window; while the door stands
 * open there is more of it. How much goes on at which hour is written in town.ts.
 */
import type { Ctx } from '../../app';
import { town as records } from '../../data/index';
import { partly } from '../../game/player';
import type { Cat } from '../../render/cat/module';
import { HOUR } from '../../shared/calendar';
import { isBehindGlass, isInside } from '../places';
import type { Chance, Hit, Loop, SoundMap } from '../rules';
import type { Spot } from '../space';
import { wasLastGuest } from '../../sim/systems/arrivals';
import { busCalls, quieter, schoolRings, townAt, windAt, type Town } from '../town';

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
  const isQuiet = wasLastGuest(ctx.sim.state);
  const key = `${dayOf(ctx)} ${hour} ${isQuiet}`;
  if (key !== asked || !town) {
    const usual = townAt(hour, dayOf(ctx));
    [asked, town, wind] = [key, isQuiet ? quieter(usual) : usual, windAt(hour, dayOf(ctx))];
  }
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

/** Over the roofs, and more often where the harbour is. */
const gull = (random: () => number): Spot => ({ x: 20 - random() * 36, y: 8, z: 6 + random() * 6 });

/** The boats lie beyond the end of the street, the school at the head of the side street: heard from there, but not from as far as that. */
const HARBOUR = { x: -31, z: 8 };
const SCHOOL = { x: 23.75, y: 8, z: 21 };

/**
 * The stop opposite sleeps until its lamp is lit, and a bus nobody sees must not call there. Until then it keeps to the
 * hill road above the school, where the side street ends, and one hears it over the roofs.
 */
const BUS = { x: 21.5, y: 5, z: 15 };
/** The clock stands in the evening, but the last bus still comes: so many ticks after the shop is empty. */
const LAST_BUS = 260;

/** The lamp before our house, the only one that burns. One hears it hum when one stands under it in the evening. */
const LAMP = { hours: [18.5, 23.6], near: 7, y: 3.6, db: -9 } as const;
const ourLamp = records.lamps.find(({ place }) => place === 'shop');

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
    play: (ctx, random) => ({ sound: 'halyard', at: { ...HARBOUR, y: 6 }, db: far(ctx, 30, 25) + 4 * now(ctx).wind + random() }),
  },
  {
    name: 'pane',
    every: (ctx) => (now(ctx).wind > 0.55 && areWeInside(ctx) ? often(5 * (now(ctx).wind - 0.4)) : null),
    play: (ctx) => ({ sound: 'pane', at: { x: 2.9, y: 1.8, z: -0.1 }, db: 10 * (now(ctx).wind - 0.8) }),
  },
  {
    name: 'ship',
    every: (ctx) => often(now(ctx).town.ships),
    play: (ctx) => ({ sound: 'ship', at: { ...HARBOUR, y: 4 }, db: far(ctx, 37, 27), caption: 'A ship, far out', weight: 0 }),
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
    /** Along the street if nobody looks, down the side street if somebody does: up the hill hangs a chain. */
    play(ctx, random) {
      const comes = random() < 0.5;
      const ends: [Spot, Spot] = looksOut(ctx) ? [{ x: 23.5, y: 0.6, z: -14 }, { x: 23.5, y: 0.6, z: 1 }] : [{ x: -7, y: 0.6, z: 5 }, { x: 17, y: 0.6, z: 5 }];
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

/** One has to be close to hear it purr: the ear within a metre, or a hand on it. Decibels it loses per metre beyond half a one, and where nothing is left. */
const PURR = { near: 0.5, falls: 16, ends: 1.5 } as const;

function purrOf(ctx: Ctx): Loop[] {
  const { view } = partly(ctx);
  const cat: Cat | undefined = view?.cat;
  if (!view || !cat || cat.purr < 0.02) return [];
  const { position: ear } = view.eye;
  const { x, y, z } = cat.now;
  const away = Math.hypot(ear.x - x, ear.y - y - 0.15, ear.z - z);
  if (away > PURR.ends) return [];
  return [{ key: 'the cat purrs', sound: 'cat_purr', at: { x, y: y + 0.12, z }, db: 12 * (cat.purr - 1) + 3 - PURR.falls * Math.max(0, away - PURR.near), fade: 0.4 }];
}

/** The day on which the school bell has rung already. */
let rang = -1;
/** The hour at the last tick, and ticks since the evening began. */
let [asOf, dusk] = [0, 0];

export const street: SoundMap = {
  reset: () => {
    [asked, town, rang, asOf, dusk] = ['', null, -1, 0, 0];
  },

  loops(ctx) {
    const at = now(ctx);
    const inside = areWeInside(ctx);
    const isOpen = !isBehindGlass(ctx.sim.state);
    const { player } = ctx.sim.state;
    const hour = hourOutside(ctx);
    const hums = !inside && ourLamp && hour > LAMP.hours[0] && hour < LAMP.hours[1] && Math.hypot(ourLamp.x - player.x, ourLamp.z - player.z) < LAMP.near;
    // While Dot plays one listens past them. From ../music.ts, which is not there on every stage.
    const aside = 3 * ((ctx as { music?: { aside: number } }).music?.aside ?? 0);
    const more = (what: keyof typeof INDOORS) => (inside ? INDOORS[what] - (isOpen ? OPEN_DOOR : 0) : 0);
    return [
      { key: 'street', sound: 'street', at: outside(ctx, 0, 0.5), db: more('street') + at.town.street - aside },
      { key: 'wind', sound: 'wind', at: outside(ctx, -2, 1), db: more('wind') - 5 + 11 * at.wind },
      // Down the street, where it ends at the quay.
      { key: 'sea', sound: 'sea', at: outside(ctx, -5, 2), db: (inside ? 0 : 9) + more('sea') + at.town.sea + 2 * at.wind - 1 - aside },
      ...purrOf(ctx),
      ...(hums ? [{ key: 'street lamp', sound: 'lamp_hum' as const, at: { x: ourLamp.x, y: LAMP.y, z: ourLamp.z }, db: LAMP.db }] : []),
    ];
  },

  chances,

  tick(ctx) {
    const { time, day, phase } = ctx.sim.state.clock;
    const before = asOf;
    asOf = time / HOUR;
    dusk = phase === 'evening' ? dusk + 1 : 0;
    const isLast = dusk === LAST_BUS;
    // A world that has just been loaded has missed the buses before.
    if (isLast || (before > 0 && asOf - before < 0.1 && busCalls(before, asOf, day))) {
      return [{ sound: 'bus', at: BUS, db: far(ctx, 33, 23) - (isLast ? 2 : 0), weight: 0, caption: isLast ? 'The last bus, up on the hill road' : 'A bus, up on the hill road' }];
    }
    if (phase !== 'open' || rang === day || time < 8.03 * HOUR || time > 8.3 * HOUR || !schoolRings(day)) return [];
    rang = day;
    return Array.from({ length: 7 }, (_, i): Hit => ({ sound: 'school_bell', at: SCHOOL, delay: i * 1.45, gap: 0, db: far(ctx, 27, 18) - (i === 0 ? 2 : 0), line: 'school', most: 3, weight: 0, ...(i === 0 && { caption: 'The school bell, for nobody' }) }));
  },
};

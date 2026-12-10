// Tuning aid: when HTS_UNPLAN names milestones (for example "m3"), the catalog
// and crew rows of those milestones lose their `planned` mark in memory before
// anything runs, so the balance tools can play systems whose rules are built
// while their cards and screens are still being made. The game and the tests
// read the tables as they are in src/content; when a milestone's interface is
// done its rows are unmarked there and this list is no longer needed for it.
import { CATALOG } from '../../src/content/catalog.ts';
import { CREW } from '../../src/content/crew.ts';

/** Rows each milestone brings, by id. */
export const MILESTONE_ROWS: Record<string, { catalog: readonly string[]; crew: readonly string[] }> = {
  m3: {
    catalog: [
      'vac.unlock',
      'vac.range',
      'vac.cone',
      'vac.suction',
      'ride.unlock',
      'ride.deck',
      'ride.speed',
      'carry.hookup',
      'carry.hookupRange',
      'carry.rideHopper',
      'legs.tubePass',
      'legs.pager',
      'legs.zipline',
      'crew.bots',
      'crew.fleet',
      'crew.botWidth',
      'crew.botSpeed',
      'crew.planner',
      'crew.posts',
      'crew.postCount',
      'crew.postRadius',
      'crew.postPull',
    ],
    crew: ['bots', 'posts'],
  },
};

/** Unmark the rows of the named milestones; returns how many rows changed. */
export function unplan(milestones: readonly string[]): number {
  let n = 0;
  for (const m of milestones) {
    const rows = MILESTONE_ROWS[m];
    if (!rows) throw new Error('unplan: no milestone ' + m);
    for (const id of rows.catalog) {
      const item = CATALOG.find((c) => c.id === id);
      if (!item) throw new Error('unplan: no item ' + id);
      if (item.planned) {
        (item as { planned?: boolean }).planned = false;
        n++;
      }
    }
    for (const id of rows.crew) {
      const c = CREW.find((r) => r.id === id);
      if (!c) throw new Error('unplan: no crew row ' + id);
      if (c.planned) {
        (c as { planned?: boolean }).planned = false;
        n++;
      }
    }
  }
  return n;
}

const env = process.env.HTS_UNPLAN;
if (env) unplan(env.split(',').map((x) => x.trim().toLowerCase()).filter((x) => x.length > 0));

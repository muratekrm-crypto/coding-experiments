// The planned beats: "something new" (a tool, a crew type, a zone, a system, a
// major milestone) with its target time for the reference player (docs/SPEC.md,
// "Cadence": a median gap of 8 minutes or less and none longer than 15; plan
// about 40 and list them in the balance report). The balance simulator lists
// these beside the beats it measures (docs/BALANCE.md).
//
// A beat bought from the catalog names its item and level, and its time is the
// target purchase time in tools/balance/design.ts (PLAN); a beat reached by
// progress names a share of the donut, and its time is where the planned curve
// (PLAN_SHARE) reaches it; tests/content/systems.test.ts keeps them in step.
// The rest are stated here with a reason.
//
// A zone is something new when it opens (its certificate). A zone finished is
// a closed loop (docs/SPEC.md lists "a zone finished" among those, apart from
// something new), so it is not a beat here and the balance simulator's novelty
// bands do not count it; the closed-loop bands do (D199). The major milestones
// are the tenths of the donut and the start of the countdown, the ones the
// brief names for the stretch after the catalog is bought out; the rungs of the
// ladder and the shares between the tenths are not (D199).

export type BeatKind = 'tool' | 'crew' | 'zone' | 'system' | 'milestone' | 'ending';

export interface BeatDef {
  id: string;
  kind: BeatKind;
  /** Target time for the reference player, minutes of play. */
  at: number;
  item?: string;
  level?: number;
  share?: number;
  note?: string;
}

export const BEATS: readonly BeatDef[] = [
  { id: 'tile.first', kind: 'system', at: 3, note: 'tiles and Clean Sweep: the tutorial ticket asks for one (measured 2:50)' },
  { id: 'tool.brush', kind: 'tool', at: 4, item: 'brush.unlock', level: 1 },
  { id: 'system.tickets', kind: 'system', at: 6, note: 'the first order from a real table, after the four tutorial tickets' },
  { id: 'system.perks', kind: 'system', at: 10, note: 'the first perk: stars from the tutorial tickets and the first rungs of the ladder' },
  { id: 'system.finds', kind: 'system', at: 14, note: 'the first find, uncovered in zone 1' },
  { id: 'system.inlets', kind: 'system', at: 17, item: 'legs.permits', level: 1 },
  { id: 'zone.2', kind: 'zone', at: 19, item: 'paper.cert', level: 1 },
  { id: 'crew.ants', kind: 'crew', at: 21, item: 'crew.ants', level: 1 },
  { id: 'system.moments', kind: 'system', at: 25, note: 'the first small moment' },
  { id: 'zone.3', kind: 'zone', at: 38, item: 'paper.cert', level: 2 },
  { id: 'system.candy', kind: 'system', at: 39, note: 'the first popping-candy chain, in zone 3' },
  { id: 'tool.scraper', kind: 'tool', at: 40, item: 'scraper.unlock', level: 1 },
  { id: 'tool.fork', kind: 'tool', at: 45, item: 'fork.unlock', level: 1 },
  { id: 'system.pager', kind: 'system', at: 50, item: 'legs.pager', level: 1 },
  { id: 'system.tubePass', kind: 'system', at: 55, item: 'legs.tubePass', level: 1 },
  { id: 'zone.4', kind: 'zone', at: 61, item: 'paper.cert', level: 3 },
  { id: 'system.hookup', kind: 'system', at: 70, item: 'carry.hookup', level: 1 },
  { id: 'tool.vac', kind: 'tool', at: 75, item: 'vac.unlock', level: 1 },
  { id: 'crew.bots', kind: 'crew', at: 80, item: 'crew.bots', level: 1 },
  { id: 'zone.5', kind: 'zone', at: 86, item: 'paper.cert', level: 4 },
  { id: 'system.zipline', kind: 'system', at: 94, item: 'legs.zipline', level: 1 },
  { id: 'zone.6', kind: 'zone', at: 99, item: 'paper.cert', level: 5 },
  { id: 'crew.posts', kind: 'crew', at: 107, item: 'crew.posts', level: 1 },
  { id: 'zone.7', kind: 'zone', at: 116, item: 'paper.cert', level: 6 },
  { id: 'tool.ride', kind: 'tool', at: 126, item: 'ride.unlock', level: 1 },
  { id: 'system.planner', kind: 'system', at: 140, item: 'crew.planner', level: 1 },
  { id: 'milestone.10', kind: 'milestone', at: 140.3, share: 0.1 },
  { id: 'system.needle', kind: 'system', at: 147, item: 'fork.needle', level: 1 },
  { id: 'zone.8', kind: 'zone', at: 152, item: 'paper.cert', level: 7 },
  { id: 'zone.9', kind: 'zone', at: 166, item: 'paper.cert', level: 8 },
  { id: 'milestone.20', kind: 'milestone', at: 170.7, share: 0.2 },
  { id: 'system.readout', kind: 'system', at: 174, item: 'fork.readout', level: 1 },
  { id: 'crew.flies', kind: 'crew', at: 180, item: 'crew.flies', level: 1 },
  { id: 'zone.10', kind: 'zone', at: 189, item: 'paper.cert', level: 9 },
  { id: 'milestone.30', kind: 'milestone', at: 191.9, share: 0.3 },
  { id: 'system.flag', kind: 'system', at: 204, item: 'crew.flag', level: 1 },
  { id: 'milestone.40', kind: 'milestone', at: 209.4, share: 0.4 },
  { id: 'tool.fan', kind: 'tool', at: 220, item: 'fan.unlock', level: 1 },
  { id: 'milestone.50', kind: 'milestone', at: 223, share: 0.5 },
  { id: 'milestone.60', kind: 'milestone', at: 234.2, share: 0.6 },
  { id: 'milestone.70', kind: 'milestone', at: 244.3, share: 0.7 },
  { id: 'milestone.80', kind: 'milestone', at: 253.9, share: 0.8 },
  { id: 'system.staffParty', kind: 'system', at: 258.3, share: 0.85, note: 'the catalog bought out (75% to 92%) opens the Staff Party Fund' },
  { id: 'milestone.90', kind: 'milestone', at: 262.4, share: 0.9 },
  { id: 'milestone.countdown', kind: 'milestone', at: 267.7, share: 1 - 1_000_000 / 31_415_926, note: 'the countdown begins: a million left' },
  { id: 'system.lastCall', kind: 'system', at: 269.6, share: 0.995, note: 'Last Call: under 0.5% left' },
  { id: 'ending', kind: 'ending', at: 270, share: 1, note: 'the last sprinkle, the bell, the receipt' },
];

// Achievements (docs/SPEC.md, "Achievements"): about thirty plaques at the
// Pass. Every one can be earned in one normal first playthrough; none asks for
// speed, perfection, raw repetition counts or idle hours. Second Helping modes
// get their own badges, kept apart from the plaques.
//
// `when` says what earns it: a condition on the state, which the simulation
// looks at after every tick and every command (sim/achieve.ts). The plaque's
// name, line and how-to are in the strings table in both languages
// (ach.<id>.name, .line, .how); `note` is a designer's draft of the line.

export type AchievementWhen =
  | { kind: 'pluck' | 'pour' | 'buy' | 'tile' | 'inlet' | 'chain' | 'perk' | 'refund' | 'shoo' | 'lastCall' | 'catalogOut' | 'party' | 'bell' | 'hair' }
  /** Own level 1 of a catalog item. */
  | { kind: 'item'; item: string }
  /** Finish n zones (1..10). */
  | { kind: 'zones'; n: number }
  /** Pick up n finds, the Hair not counted. */
  | { kind: 'finds'; n: number }
  /** Complete n order tickets, the tutorial four included. */
  | { kind: 'tickets'; n: number }
  /** Set off one chain of at least n pieces. */
  | { kind: 'bigChain'; n: number }
  /** Remove this share of the donut. */
  | { kind: 'share'; n: number }
  /** Second Helping: finish one, or finish one with the No Crew modifier. */
  | { kind: 'secondHelping' | 'noCrew' };

export interface AchievementDef {
  id: string;
  when: AchievementWhen;
  /** A Second Helping badge rather than a plaque. */
  badge?: boolean;
  note: string;
}

const row = (r: AchievementDef): AchievementDef => r;

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  row({ id: 'firstPluck', when: { kind: 'pluck' }, note: 'One down.' }),
  row({ id: 'firstPour', when: { kind: 'pour' }, note: 'Down the chute.' }),
  row({ id: 'firstPurchase', when: { kind: 'buy' }, note: 'Company expense.' }),
  row({ id: 'firstTile', when: { kind: 'tile' }, note: 'A clean tile. Look at it.' }),
  row({ id: 'brush', when: { kind: 'item', item: 'brush.unlock' }, note: 'Pastry brush, used as a broom.' }),
  row({ id: 'scraper', when: { kind: 'item', item: 'scraper.unlock' }, note: 'Bench scraper, pushed like a shovel.' }),
  row({ id: 'vac', when: { kind: 'item', item: 'vac.unlock' }, note: 'Crumb vac, aimed.' }),
  row({ id: 'ride', when: { kind: 'item', item: 'ride.unlock' }, note: 'Licensed to drive the Glazier.' }),
  row({ id: 'fan', when: { kind: 'item', item: 'fan.unlock' }, note: 'Weather control.' }),
  row({ id: 'fork', when: { kind: 'item', item: 'fork.unlock' }, note: 'Dowsing, professionally.' }),
  row({ id: 'firstInlet', when: { kind: 'inlet' }, note: 'Plumbing.' }),
  row({ id: 'ants', when: { kind: 'item', item: 'crew.ants' }, note: 'Hired help, six legs each.' }),
  row({ id: 'bots', when: { kind: 'item', item: 'crew.bots' }, note: 'Busbots on the clock.' }),
  row({ id: 'posts', when: { kind: 'item', item: 'crew.posts' }, note: 'Suction, posted.' }),
  row({ id: 'flies', when: { kind: 'item', item: 'crew.flies' }, note: 'The flies are on our side now.' }),
  row({ id: 'firstZone', when: { kind: 'zones', n: 1 }, note: 'A whole zone, glazed.' }),
  row({ id: 'halfZones', when: { kind: 'zones', n: 5 }, note: 'Half the zones. Not half the sprinkles.' }),
  row({ id: 'allZones', when: { kind: 'zones', n: 10 }, note: 'Every zone.' }),
  row({ id: 'firstFind', when: { kind: 'finds', n: 1 }, note: 'Lost and found.' }),
  row({ id: 'allFinds', when: { kind: 'finds', n: 24 }, note: 'The shelf is full.' }),
  row({ id: 'theHair', when: { kind: 'hair' }, note: 'Better you than the customer.' }),
  row({ id: 'firstOrder', when: { kind: 'tickets', n: 5 }, note: 'An order for a real table.' }),
  row({ id: 'allOrders', when: { kind: 'tickets', n: 40 }, note: 'Every ticket on the spike.' }),
  row({ id: 'firstChain', when: { kind: 'chain' }, note: 'Snap, crackle.' }),
  row({ id: 'bigChain', when: { kind: 'bigChain', n: 150 }, note: 'Heard at Table 12.' }),
  row({ id: 'firstPerk', when: { kind: 'perk' }, note: 'A gold star well spent.' }),
  row({ id: 'refund', when: { kind: 'refund' }, note: 'Changed your mind. Allowed.' }),
  row({ id: 'shoo', when: { kind: 'shoo' }, note: 'Shoo.' }),
  row({ id: 'halfway', when: { kind: 'share', n: 0.5 }, note: 'Half a donut.' }),
  row({ id: 'catalogOut', when: { kind: 'catalogOut' }, note: 'The Supply Locker is empty.' }),
  row({ id: 'staffParty', when: { kind: 'party' }, note: 'Something for the staff party.' }),
  row({ id: 'lastCall', when: { kind: 'lastCall' }, note: 'Last call.' }),
  row({ id: 'bell', when: { kind: 'bell' }, note: 'Order up.' }),
  // Second Helping badges
  row({ id: 'secondHelping', when: { kind: 'secondHelping' }, badge: true, note: 'Seconds.' }),
  row({ id: 'noCrew', when: { kind: 'noCrew' }, badge: true, note: 'Seconds, single-handed.' }),
];

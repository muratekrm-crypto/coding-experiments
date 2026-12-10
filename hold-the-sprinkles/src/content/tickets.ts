// Order tickets (docs/SPEC.md, "Order tickets"): a fixed deck of small optional
// jobs, dealt by progress rather than by the clock. A ticket joins the rail
// once `at` sprinkles have been removed and a slot is free; it never expires,
// can be swapped once a minute (it goes back into the deck), and never gates
// anything. The first four are the tutorial and are dealt one after another.
//
// The reward is printed on the ticket: `stars` and a tip worth `tipSecs`
// seconds of the player's income, averaged over the ten minutes before it
// prints. A ticket only ever asks for something that exists in a certified
// zone (colour tickets name their zone; tool and chain tickets wait for what
// they need), and one whose target has run out is replaced at no cost.
//
// A ticket counts the player's own work only (the crew fill no orders): plucks
// for the hand tickets, pours, purchases, tiles the player's tools finished,
// the player's removal of a colour or with a tool, a chain the player set off,
// a find picked up. The rules are in src/sim/tickets.ts (D132).
//
// First values: `at` is the planned curve's removal at a ticket every 7.3
// minutes from minute 6 (tools/balance/design.ts, PLAN_SHARE), to three
// significant figures; counts are about two minutes of the player's planned
// removal rate at that time, and a chain asks for no more than three quarters
// of the shortest vein in the newest certified zone. `note` is a designer's
// draft in English, never shown: what a ticket says is in the strings table.

import type { ToolDef } from './tools.ts';

export type TicketKind =
  | 'pluck' // pluck `count` sprinkles (tutorial)
  | 'pour' // pour `count` sprinkles down an inlet (tutorial)
  | 'buy' // buy something from the Supply Locker (tutorial)
  | 'tiles' // finish `count` tiles
  | 'colour' // remove `count` sprinkles of one topping variant in a zone
  | 'hand' // pluck `count` sprinkles with the tweezers
  | 'chain' // set off one popping-candy chain of at least `count` pieces
  | 'find' // bring back a find
  | 'tool'; // remove `count` sprinkles with one tool

export interface TicketDef {
  id: string;
  kind: TicketKind;
  count: number;
  /** Dealt once this many sprinkles have been removed. */
  at: number;
  /** colour: the zone and the variant key of its topping (content/toppings.ts). */
  zone?: number;
  variant?: string;
  /** tool: the tool's id (content/tools.ts). */
  tool?: ToolDef['id'];
  /** A catalog item and level the ticket waits for before it is offered. */
  needs?: readonly [string, number];
  /** The table that ordered it; 0 is the management (the tutorial). Table 7 orders only the donut. */
  table: number;
  stars: number;
  /** Tip as seconds of the player's recent income (30 to 60). */
  tipSecs: number;
  tutorial?: boolean;
  note: string;
}

type Row = Omit<TicketDef, 'stars'>;
const row = (r: Row): TicketDef => ({ ...r, stars: 1 });
const CANDY: readonly [string, number] = ['paper.cert', 2];

export const TICKETS: readonly TicketDef[] = [
  // the tutorial: one step of the loop each
  row({ id: 'tut.pluck', kind: 'pluck', count: 10, at: 0, table: 0, tipSecs: 30, tutorial: true, note: 'Pluck ten. - Mgmt.' }),
  row({ id: 'tut.pour', kind: 'pour', count: 10, at: 0, table: 0, tipSecs: 30, tutorial: true, note: 'Pour them down the chute. - Mgmt.' }),
  row({ id: 'tut.buy', kind: 'buy', count: 1, at: 0, table: 0, tipSecs: 30, tutorial: true, note: 'Buy something from the Supply Locker. - Mgmt.' }),
  row({ id: 'tut.tile', kind: 'tiles', count: 1, at: 0, table: 0, tipSecs: 30, tutorial: true, note: 'Finish a tile. - Mgmt.' }),
  // the deck
  row({ id: 'hand50', kind: 'hand', count: 50, at: 879, table: 4, tipSecs: 40, note: 'Table 4 wants fifty, picked by hand. They can tell.' }),
  row({ id: 'red200', kind: 'colour', count: 200, zone: 1, variant: 'red', at: 4890, table: 3, tipSecs: 45, note: '200 red sprinkles for a birthday at Table 3.' }),
  row({ id: 'tiles4', kind: 'tiles', count: 4, at: 15_700, table: 9, tipSecs: 50, note: 'Table 9 would like four tiles cleared. For the view.' }),
  row({ id: 'dark2k', kind: 'colour', count: 2_000, zone: 2, variant: 'dark', at: 33_300, table: 2, tipSecs: 45, note: 'Table 2: dark chocolate for a mocha. A lot of mocha.' }),
  row({ id: 'hand100', kind: 'hand', count: 100, at: 58_500, table: 11, tipSecs: 40, note: 'Table 11 asks for a hundred by hand. Gently.' }),
  row({ id: 'chain30', kind: 'chain', count: 30, at: 89_000, needs: CANDY, table: 5, tipSecs: 45, note: 'Table 5 wants to hear one go off. A chain of thirty.' }),
  row({ id: 'find1', kind: 'find', count: 1, at: 132_000, table: 8, tipSecs: 60, note: 'Table 8 lost something. Anything you find will do.' }),
  row({ id: 'mint4k', kind: 'colour', count: 4_000, zone: 3, variant: 'mint', at: 194_000, table: 1, tipSecs: 45, note: 'Table 1: mint, for a milkshake that has gone too far.' }),
  row({ id: 'scraper20k', kind: 'tool', count: 20_000, tool: 'scraper', at: 260_000, needs: ['scraper.unlock', 1], table: 6, tipSecs: 40, note: 'Table 6 wants them scraped. Not brushed. Scraped.' }),
  row({ id: 'tiles8', kind: 'tiles', count: 8, at: 339_000, table: 10, tipSecs: 50, note: 'Table 10 is expecting a photographer. Eight clean tiles.' }),
  row({ id: 'blue6k', kind: 'colour', count: 6_000, zone: 4, variant: 'blue', at: 443_000, table: 12, tipSecs: 45, note: 'Table 12: blue, for a cake that is no longer a surprise.' }),
  row({ id: 'hand200', kind: 'hand', count: 200, at: 578_000, table: 4, tipSecs: 40, note: 'Table 4 again. Two hundred by hand. They can still tell.' }),
  row({ id: 'chain40', kind: 'chain', count: 40, at: 755_000, needs: CANDY, table: 9, tipSecs: 45, note: 'Table 9 liked the noise. A chain of forty.' }),
  row({ id: 'yellow18k', kind: 'colour', count: 18_000, zone: 5, variant: 'yellow', at: 986_000, table: 3, tipSecs: 45, note: 'Table 3: yellow stars for a lemon tart with ambitions.' }),
  row({ id: 'vac90k', kind: 'tool', count: 90_000, tool: 'vac', at: 1_290_000, needs: ['vac.unlock', 1], table: 2, tipSecs: 40, note: 'Table 2 wants to hear the crumb vac. From here.' }),
  row({ id: 'find2', kind: 'find', count: 1, at: 1_680_000, table: 11, tipSecs: 60, note: 'Table 11 is missing an earring. Or something. Bring anything.' }),
  row({ id: 'blush30k', kind: 'colour', count: 30_000, zone: 6, variant: 'blush', at: 2_110_000, table: 5, tipSecs: 45, note: 'Table 5: blush pearls for an anniversary. The forty-first.' }),
  row({ id: 'tiles20', kind: 'tiles', count: 20, at: 2_490_000, table: 1, tipSecs: 50, note: 'Table 1 would like twenty tiles to dance on. Figuratively.' }),
  row({ id: 'chain60', kind: 'chain', count: 60, at: 2_940_000, needs: CANDY, table: 6, tipSecs: 45, note: 'Table 6 heard about the candy. A chain of sixty.' }),
  row({ id: 'pistachio50k', kind: 'colour', count: 50_000, zone: 7, variant: 'pistachio', at: 3_470_000, table: 8, tipSecs: 45, note: 'Table 8: pistachio. Shelled, please.' }),
  row({ id: 'hand300', kind: 'hand', count: 300, at: 4_100_000, table: 10, tipSecs: 40, note: 'Table 10: three hundred by hand. For the photographer.' }),
  row({ id: 'ride200k', kind: 'tool', count: 200_000, tool: 'rideon', at: 4_840_000, needs: ['ride.unlock', 1], table: 12, tipSecs: 40, note: 'Table 12 would like to see the Glazier do a lap.' }),
  row({ id: 'toasted80k', kind: 'colour', count: 80_000, zone: 8, variant: 'toasted', at: 5_720_000, table: 4, tipSecs: 45, note: 'Table 4: toasted coconut. Not the snow. The toasted.' }),
  row({ id: 'find3', kind: 'find', count: 1, at: 6_750_000, table: 2, tipSecs: 60, note: 'Table 2 dropped something years ago. Maybe it is still there.' }),
  row({ id: 'chain90', kind: 'chain', count: 90, at: 7_910_000, needs: CANDY, table: 11, tipSecs: 45, note: 'Table 11: a chain of ninety. They brought earplugs.' }),
  row({ id: 'aqua70k', kind: 'colour', count: 70_000, zone: 9, variant: 'aqua', at: 8_920_000, table: 9, tipSecs: 45, note: 'Table 9: aqua rock candy, to match the neon.' }),
  row({ id: 'tiles40', kind: 'tiles', count: 40, at: 10_100_000, table: 3, tipSecs: 50, note: 'Table 3 would like forty tiles. The birthday has grown.' }),
  row({ id: 'hand500', kind: 'hand', count: 500, at: 11_300_000, table: 6, tipSecs: 40, note: 'Table 6: five hundred, picked one by one. Or five by five.' }),
  row({ id: 'rose100k', kind: 'colour', count: 100_000, zone: 9, variant: 'rose', at: 12_800_000, table: 1, tipSecs: 45, note: 'Table 1: rose rock candy. The milkshake is back.' }),
  row({ id: 'find4', kind: 'find', count: 1, at: 14_400_000, table: 5, tipSecs: 60, note: 'Table 5 is sure something is down there. Bring it up.' }),
  row({ id: 'fan200k', kind: 'tool', count: 200_000, tool: 'fan', at: 16_200_000, needs: ['fan.unlock', 1], table: 10, tipSecs: 40, note: 'Table 10 wants a gust. The photographer is ready.' }),
  row({ id: 'gold200k', kind: 'colour', count: 200_000, zone: 10, variant: 'gold', at: 18_300_000, table: 12, tipSecs: 45, note: 'Table 12: gold leaf, for a cake that is now a wedding.' }),
  row({ id: 'chain150', kind: 'chain', count: 150, at: 20_600_000, needs: CANDY, table: 8, tipSecs: 45, note: 'Table 8: the biggest chain you can find. A hundred and fifty, at least.' }),
  row({ id: 'rosegold200k', kind: 'colour', count: 200_000, zone: 10, variant: 'rosegold', at: 22_800_000, table: 2, tipSecs: 45, note: 'Table 2: rose gold. The mocha has gone upmarket.' }),
  row({ id: 'tiles60', kind: 'tiles', count: 60, at: 25_200_000, table: 4, tipSecs: 50, note: 'Table 4 would like sixty tiles. They have stopped asking how.' }),
  row({ id: 'hand1k', kind: 'hand', count: 1_000, at: 27_900_000, table: 11, tipSecs: 40, note: 'Table 11: a thousand by hand, to say thank you. Somehow.' }),
];

/** Slots on the rail: one early, up to three later (by sprinkles removed). */
export const TICKET_SLOTS: readonly { at: number; slots: number }[] = [
  { at: 0, slots: 1 },
  { at: 200_000, slots: 2 },
  { at: 3_000_000, slots: 3 },
];

/** A ticket can be swapped for free once this many seconds have passed since the last swap. */
export const TICKET_SWAP_SECS = 60;

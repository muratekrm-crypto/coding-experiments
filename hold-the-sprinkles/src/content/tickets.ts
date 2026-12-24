// Order tickets (docs/SPEC.md, "Order tickets"): a fixed deck of small optional
// jobs, dealt by progress rather than by the clock, from the top: a ticket
// joins the rail once `at` sprinkles have been removed and a slot is free (one
// whose `at` has not come holds back the rest, so the table is kept in `at`
// order). A ticket never expires, can be swapped once a minute (it goes to the
// bottom of the deck, so it comes round again only at the end), and never
// gates anything. The first four are the tutorial and are dealt one after
// another. A row is what a ticket asks for when it is dealt; once that is gone
// for good (a colour order's zone finished, too little left on the donut), the
// ticket is printed for something of the same kind that there is (D202).
//
// The reward is printed on the ticket: `stars` and a tip worth `tipSecs`
// seconds of the player's income, averaged over the ten minutes before it
// prints. A ticket only ever asks for something that exists in a certified
// zone (colour tickets name their zone; tool and chain tickets wait for what
// they need), and one whose target has run out is replaced at no cost.
//
// From the Glazier's order on (ride200k), every ticket but a hand order tips
// 30 s, the low end of the brief's 30 to 60 (LG-5). The late deck deals one
// every few minutes, and at its first tips the tickets paid the reference
// about two fifths of its income in its last half hour before 4:00 (with the
// flies and the finds, nearly half), which brought the bell to 4:10 to 4:17.
// The hand orders keep 40 s: their counts are set from their tips (D211).
//
// Two sorts (D162). Most tickets ask for something a player finds wherever
// they work: plucks, tiles, chains, finds, a tool they own; each pays a star.
// Party orders ask for a colour in the newest zone, dealt as its certificate
// is bought, and pay PARTY_STARS: a player who keeps to the oldest zone with
// work left swaps them away, so they hold the stars that a complete run earns
// and the reference player does not (the brief's two thirds to three quarters).
//
// A ticket counts the player's own work only (the crew fill no orders): plucks
// for the hand tickets, pours, purchases, tiles the player's tools finished,
// the player's removal of a colour or with a tool, a chain the player set off,
// a find picked up. The rules are in src/sim/tickets.ts (D132).
//
// First values: `at` is the planned curve's removal (tools/balance/design.ts,
// PLAN_SHARE) to three significant figures: a party order's five minutes
// before its zone's planned certificate, and the others spaced between them
// so that one is dealt every 6 to 10 planned minutes from minute 6, the last
// at 4:08 on the planned curve (about 20 planned minutes before Last Call: the
// deck runs out there, and the tickets swapped away come round again). Counts
// are about two minutes of the player's planned removal rate at that time,
// except a hand order's, which asks for no more time with the tweezers than its
// tip pays for: at most about `tipSecs` at the reference's share of the
// tweezers' raw rate when it prints (hand1k: 1,000, against 40 s at 75% of the
// 30.5 a second the tweezers have then, 915; D211). A chain asks for no more than three quarters of the
// shortest vein in the newest certified zone. A find ticket waits for the
// fork's needle, and the first chain ticket comes after more has been removed
// than the zones before the candy hold, so that both lie where a player works
// when they print. `note` is a designer's draft in English,
// never shown: what a ticket says is in the strings table.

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
  /**
   * A party order (D162): a colour order for a zone, dealt as that zone is
   * certified (its `at` comes a little before the planned certificate), and
   * worth PARTY_STARS. It asks the player to go to the newest zone; a player
   * who keeps to the oldest zone with work left swaps it away.
   */
  party?: boolean;
  note: string;
}

/** Stars printed on a party order (D162: set so that the reference earns about 70% of a complete run's stars). */
export const PARTY_STARS = 9;

/**
 * Stars printed on every other order, and on any order printed for something
 * other than what its row asks, once that is gone for good (D202): a party
 * order's extra stars are for its zone while it is the newest.
 */
export const PLAIN_STARS = 1;

type Row = Omit<TicketDef, 'stars' | 'party'>;
const row = (r: Row): TicketDef => ({ ...r, stars: PLAIN_STARS });
/** A party order: a colour order from the newest zone, worth PARTY_STARS (D162). */
const party = (r: Row): TicketDef => ({ ...r, stars: PARTY_STARS, party: true });
const CANDY: readonly [string, number] = ['paper.cert', 2];

export const TICKETS: readonly TicketDef[] = [
  // the tutorial: one step of the loop each
  row({ id: 'tut.pluck', kind: 'pluck', count: 10, at: 0, table: 0, tipSecs: 30, tutorial: true, note: 'Pluck ten. - Mgmt.' }),
  row({ id: 'tut.pour', kind: 'pour', count: 10, at: 0, table: 0, tipSecs: 30, tutorial: true, note: 'Pour them down the chute. - Mgmt.' }),
  row({ id: 'tut.buy', kind: 'buy', count: 1, at: 0, table: 0, tipSecs: 30, tutorial: true, note: 'Buy something from the Supply Locker. - Mgmt.' }),
  row({ id: 'tut.tile', kind: 'tiles', count: 1, at: 0, table: 0, tipSecs: 30, tutorial: true, note: 'Finish a tile. - Mgmt.' }),
  // the deck, in `at` order (party orders wait for their zone's certificate: D162)
  row({ id: 'hand50', kind: 'hand', count: 50, at: 879, table: 4, tipSecs: 40, note: 'Table 4 wants fifty, picked by hand. They can tell.' }),
  row({ id: 'red200', kind: 'colour', count: 200, zone: 1, variant: 'red', at: 4890, table: 3, tipSecs: 45, note: '200 red sprinkles for a birthday at Table 3.' }),
  party({ id: 'dark2k', kind: 'colour', count: 2_000, zone: 2, variant: 'dark', at: 5_520, table: 2, tipSecs: 45, note: 'Table 2: dark chocolate for a mocha. A lot of mocha.' }),
  row({ id: 'tiles4', kind: 'tiles', count: 4, at: 26_800, table: 9, tipSecs: 50, note: 'Table 9 would like four tiles cleared. For the view.' }),
  row({ id: 'hand100', kind: 'hand', count: 100, at: 46_500, table: 11, tipSecs: 40, note: 'Table 11 asks for a hundred by hand. Gently.' }),
  party({ id: 'mint4k', kind: 'colour', count: 4_000, zone: 3, variant: 'mint', at: 50_000, table: 1, tipSecs: 45, note: 'Table 1: mint, for a milkshake that has gone too far.' }),
  row({ id: 'tiles8', kind: 'tiles', count: 8, at: 104_000, table: 10, tipSecs: 50, note: 'Table 10 is expecting a photographer. Eight clean tiles.' }),
  row({ id: 'tiles10', kind: 'tiles', count: 10, at: 157_000, table: 4, tipSecs: 40, note: 'Table 4 again. Ten tiles this time: they have taken up tiles.' }),
  party({ id: 'blue6k', kind: 'colour', count: 6_000, zone: 4, variant: 'blue', at: 184_000, table: 12, tipSecs: 45, note: 'Table 12: blue, for a cake that is no longer a surprise.' }),
  row({ id: 'scraper20k', kind: 'tool', count: 20_000, tool: 'scraper', at: 308_000, needs: ['scraper.unlock', 1], table: 6, tipSecs: 40, note: 'Table 6 wants them scraped. The brush leaves streaks.' }),
  row({ id: 'chain30', kind: 'chain', count: 30, at: 420_000, needs: CANDY, table: 5, tipSecs: 45, note: 'Table 5 wants to hear one go off. A chain of thirty.' }),
  party({ id: 'yellow18k', kind: 'colour', count: 18_000, zone: 5, variant: 'yellow', at: 477_000, table: 3, tipSecs: 45, note: 'Table 3: yellow stars for a lemon tart with ambitions.' }),
  row({ id: 'tiles15', kind: 'tiles', count: 15, at: 712_000, table: 8, tipSecs: 50, note: 'Table 8 would like to see the glaze. Fifteen tiles, just to check.' }),
  party({ id: 'blush30k', kind: 'colour', count: 30_000, zone: 6, variant: 'blush', at: 739_000, table: 5, tipSecs: 45, note: 'Table 5: blush pearls for an anniversary. The forty-first.' }),
  row({ id: 'vac90k', kind: 'tool', count: 90_000, tool: 'vac', at: 1_140_000, needs: ['vac.unlock', 1], table: 2, tipSecs: 40, note: 'Table 2 wants to hear the crumb vac. From here.' }),
  row({ id: 'tiles20', kind: 'tiles', count: 20, at: 1_430_000, table: 1, tipSecs: 50, note: 'Table 1 would like twenty tiles to dance on. Figuratively.' }),
  party({ id: 'pistachio50k', kind: 'colour', count: 50_000, zone: 7, variant: 'pistachio', at: 1_530_000, table: 8, tipSecs: 45, note: 'Table 8: pistachio. Shelled, please.' }),
  row({ id: 'chain40', kind: 'chain', count: 40, at: 2_070_000, needs: CANDY, table: 9, tipSecs: 45, note: 'Table 9 liked the noise. A chain of forty.' }),
  row({ id: 'ride200k', kind: 'tool', count: 200_000, tool: 'rideon', at: 2_430_000, needs: ['ride.unlock', 1], table: 12, tipSecs: 30, note: 'Table 12 would like to see the Glazier do a lap.' }),
  row({ id: 'tiles25', kind: 'tiles', count: 25, at: 2_790_000, table: 11, tipSecs: 40, note: 'Table 11 has brought a ruler. Twenty-five tiles.' }),
  row({ id: 'tiles30', kind: 'tiles', count: 30, at: 3_460_000, table: 10, tipSecs: 40, note: 'Table 10: thirty tiles. The photographer wants a wider shot.' }),
  party({ id: 'toasted80k', kind: 'colour', count: 80_000, zone: 8, variant: 'toasted', at: 3_580_000, table: 4, tipSecs: 30, note: 'Table 4: toasted coconut. Not the snow. The toasted.' }),
  row({ id: 'chain60', kind: 'chain', count: 60, at: 4_290_000, needs: CANDY, table: 6, tipSecs: 30, note: 'Table 6 heard about the candy. A chain of sixty.' }),
  row({ id: 'find3', kind: 'find', count: 1, at: 5_030_000, needs: ['fork.needle', 1], table: 2, tipSecs: 30, note: 'Table 2 dropped something years ago. Maybe it is still there.' }),
  party({ id: 'aqua70k', kind: 'colour', count: 70_000, zone: 9, variant: 'aqua', at: 5_270_000, table: 9, tipSecs: 30, note: 'Table 9: aqua rock candy, to match the neon.' }),
  row({ id: 'tiles40', kind: 'tiles', count: 40, at: 6_920_000, table: 3, tipSecs: 30, note: 'Table 3 would like forty tiles. The birthday has grown.' }),
  row({ id: 'chain90', kind: 'chain', count: 90, at: 8_020_000, needs: CANDY, table: 11, tipSecs: 30, note: 'Table 11: a chain of ninety. They brought earplugs.' }),
  party({ id: 'gold200k', kind: 'colour', count: 200_000, zone: 10, variant: 'gold', at: 8_560_000, table: 12, tipSecs: 30, note: 'Table 12: gold leaf, for a cake that is now a wedding.' }),
  row({ id: 'hand500', kind: 'hand', count: 500, at: 10_300_000, table: 6, tipSecs: 40, note: 'Table 6: five hundred, picked one by one. Or five by five.' }),
  row({ id: 'tiles50', kind: 'tiles', count: 50, at: 11_500_000, table: 1, tipSecs: 30, note: 'Table 1 would like fifty tiles. The milkshake is back, with friends.' }),
  row({ id: 'find4', kind: 'find', count: 1, at: 12_900_000, needs: ['fork.needle', 1], table: 5, tipSecs: 30, note: 'Table 5 is sure something is down there. Bring it up.' }),
  row({ id: 'fan200k', kind: 'tool', count: 200_000, tool: 'fan', at: 15_100_000, needs: ['fan.unlock', 1], table: 10, tipSecs: 30, note: 'Table 10 wants a gust. The photographer is ready.' }),
  row({ id: 'chain150', kind: 'chain', count: 150, at: 16_800_000, needs: CANDY, table: 8, tipSecs: 30, note: 'Table 8: the biggest chain you can find. A hundred and fifty, at least.' }),
  row({ id: 'tiles60', kind: 'tiles', count: 60, at: 18_800_000, table: 4, tipSecs: 30, note: 'Table 4 would like sixty tiles. They have stopped asking how.' }),
  row({ id: 'fan1m', kind: 'tool', count: 1_000_000, tool: 'fan', at: 21_000_000, needs: ['fan.unlock', 1], table: 2, tipSecs: 30, note: 'Table 2 wants the fan on full. The mocha has gone upmarket.' }),
  row({ id: 'hand1k', kind: 'hand', count: 1_000, at: 23_200_000, table: 11, tipSecs: 40, note: 'Table 11: a thousand by hand, to say thank you. Somehow.' }),
  // the last of the deck: a ticket swapped away comes round again only once this one has printed (D162)
];

/** Slots on the rail: one early, up to three later (by sprinkles removed). */
export const TICKET_SLOTS: readonly { at: number; slots: number }[] = [
  { at: 0, slots: 1 },
  { at: 200_000, slots: 2 },
  { at: 3_000_000, slots: 3 },
];

/**
 * Once the last row's point has come, what is left in the deck (tickets swapped away, or back after
 * running out) comes round one at a time by progress, not all together: with n left, the next waits
 * until RETURN_LAST - n x RETURN_STEP sprinkles have been removed, so the last of them comes once
 * RETURN_LAST - RETURN_STEP have (LG-4).
 */
export const RETURN_LAST = 29_000_000;
export const RETURN_STEP = 600_000;

/** A ticket can be swapped for free once this many seconds have passed since the last swap. */
export const TICKET_SWAP_SECS = 60;

/** Seconds from the bell that ends the shift until the deck deals again (orders for a find only: nothing else is left to ask for), so that nothing but the last ticket prints while the ending plays. */
export const AFTER_BELL_SECS = 30;

/**
 * An order for a find that prints with every find already on the shelf is
 * filled as it prints (D532): it hangs on the rail this long first, seconds,
 * so that it is read before it is stamped and spiked.
 */
export const READ_SECS = 3;

// Catalog levels that no longer exist. Some rows of the catalog lost levels
// while saves holding them were already written: the late catalog went to
// fewer, bigger levels during state schema 5 (M5a) and the busbots' speed went
// from four levels to three with schema 10 (LG-7). A save that holds such a
// level keeps the row's last level and gets back the money it paid for the
// levels that went (sim/serialize.ts, recountLevels).
//
// What a level cost depends on the build that sold it, and the save says only
// its state schema. So the prices here are those of the last build that wrote
// each schema (taken from that commit's own catalog; the commits are listed
// in tests/fixtures/saves/README.md): for every row that then had more levels
// than it has now, the price in dollars of each level above its last level
// today, in order. A build inside a schema's life may have charged a little
// otherwise; this is the nearest the save can tell.
//
// When a row loses levels again, the schema that ends with that build gets
// its entry here, and the saves of that schema are brought forward the same
// way (tests/rules/oldsaves.test.ts opens the real saves of every schema).

/** By state schema: per catalog row, the dollars each level above the row's last level today cost. */
export const RETIRED_LEVELS: Readonly<Record<number, Readonly<Record<string, readonly number[]>>>> = {
  2: {
    'ride.deck': [80_000, 100_000, 200_000],
    'ride.speed': [100_000, 200_000],
    'fan.length': [3_000_000, 4_000_000],
    'fan.width': [3_000_000, 4_000_000],
    'fan.cooldown': [3_000_000, 4_000_000, 5_000_000],
    'crew.fleet': [100_000, 200_000],
    'crew.botWidth': [40_000, 120_000],
    'crew.botSpeed': [80_000, 200_000],
    'crew.postCount': [150_000, 300_000, 600_000],
    'crew.postPull': [600_000],
  },
  3: {
    'ride.deck': [400_000, 500_000],
    'ride.speed': [400_000],
    'fan.length': [3_000_000, 4_000_000],
    'fan.width': [3_000_000, 4_000_000],
    'fan.cooldown': [3_000_000, 4_000_000, 5_000_000],
    'crew.fleet': [200_000, 400_000],
    'crew.botWidth': [120_000, 200_000],
    'crew.botSpeed': [150_000, 400_000],
    'crew.postCount': [250_000, 300_000, 600_000],
    'crew.postPull': [600_000],
  },
  4: {
    'ride.deck': [400_000, 500_000],
    'ride.speed': [400_000],
    'fan.length': [3_000_000, 4_000_000],
    'fan.width': [3_000_000, 4_000_000],
    'fan.cooldown': [3_000_000, 4_000_000, 5_000_000],
    'crew.fleet': [200_000, 400_000],
    'crew.botWidth': [120_000, 200_000],
    'crew.botSpeed': [150_000, 400_000],
    'crew.postCount': [200_000, 250_000, 500_000],
    'crew.postPull': [600_000],
  },
  5: { 'crew.botSpeed': [12_000_000] },
  6: { 'crew.botSpeed': [12_000_000] },
  7: { 'crew.botSpeed': [8_000_000] },
  8: { 'crew.botSpeed': [8_000_000] },
  9: { 'crew.botSpeed': [6_000_000] },
};

/**
 * The order tickets as state schema 4 knew them (M4: from the first tickets to
 * the party orders of M5a, which reordered the table during schema 5), by row
 * index: a schema 4 save names its tickets by these positions.
 */
export const TICKETS_AT_4: readonly string[] = [
  'tut.pluck', 'tut.pour', 'tut.buy', 'tut.tile', 'hand50', 'red200', 'tiles4', 'dark2k', 'hand100', 'chain30',
  'find1', 'mint4k', 'scraper20k', 'tiles8', 'blue6k', 'hand200', 'chain40', 'yellow18k', 'vac90k', 'find2',
  'blush30k', 'tiles20', 'chain60', 'pistachio50k', 'hand300', 'ride200k', 'toasted80k', 'find3', 'chain90', 'aqua70k',
  'tiles40', 'hand500', 'rose100k', 'find4', 'fan200k', 'gold200k', 'chain150', 'rosegold200k', 'tiles60', 'hand1k',
];

/** What every ticket done under schema 4 paid, in Gold Stars (the party orders' nine came with M5a). */
export const TICKET_STARS_AT_4 = 1;

/**
 * Rows that left the ticket table, and the row printed in each one's place since: the
 * party orders of M5a took the place of the two rose colour orders, and LG-6 and LG-8
 * turned two hand orders and two find orders into tile orders (sim/serialize.ts,
 * REPRINTED_AT_10).
 */
export const TICKETS_REPLACED: Readonly<Record<string, string>> = {
  rose100k: 'tiles50',
  rosegold200k: 'fan1m',
  hand200: 'tiles10',
  find1: 'tiles15',
  find2: 'tiles25',
  hand300: 'tiles30',
};

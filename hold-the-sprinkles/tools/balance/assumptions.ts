// The sections of docs/BALANCE.md that no run measures (docs/SPEC.md, "Deliverables": "the assumptions about player
// speed, and what you changed while tuning"), and the bands of the brief that no run of the matrix can measure. The
// figures of the first are read from the model players and from the code that plays them, and those of "then and now"
// from the game's tables, so that the report cannot say one thing and the runs do another; the list of changes is by
// hand, each row with the decision in docs/DECISIONS.md that has the whole story.

import { BANK_SECS, BOARD_SECS, CREW_CHOICES, DOWSE_EVERY, DOWSE_LOOK, FETCH_DIST, FIND_DETOUR, FIND_NEAR, FINISH_SECS, FLY_DETOUR, GUST_FILL, HOOK_MARGIN, LANE_FILL, LANE_REACH, MAP_EVERY, PAGER_EVERY, PLACE_DIST, RIDE_FRESH, RIDE_ROWS, SHORTCUT_GAIN, SHORTCUT_MIN, STALE_DIST } from './bot.ts';
import { CATALOG, CATALOG_INDEX, levelCount } from '../../src/content/catalog.ts';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { TOOL_RIDE } from '../../src/content/tools.ts';
import { ZONES } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { IDLE_PERIOD, MATRIX_POLICIES, MODELS, type FindHabit, type ModelId, type ModelPlayer, type TicketHabit } from './models.ts';

const pct = (x: number): string => (x === 0 ? 'none' : `${Math.round(x * 1000) / 10}%`);

const BUYS: Record<ModelId, string> = {
  steady: 'an unlock or a certificate it can afford; it saves for one under 90 s of income away; otherwise the best payback among affordable items four times in five, any affordable item the fifth time',
  expert: 'always the best payback; it saves up to 3 minutes of income for a better buy',
  casual: 'the cheapest affordable item',
};
const HABIT: Record<TicketHabit, string> = {
  area: 'those that lie in the area it works; the rest are swapped when a swap is free',
  pays: 'only those that pay for their time (for a player who takes no detours, those in the area it works)',
  all: 'every ticket offered, worked towards',
};
const FINDS: Record<FindHabit, string> = {
  seen: `as they turn up, within ${FIND_NEAR} m`,
  fork: `as they turn up, and with the fork, within ${FIND_DETOUR} m`,
  all: 'every one it sees or the fork feels, however far',
};

/** What the model players are taken to be able to do: the brief's table, what it leaves open, and the rules of steering added while tuning. */
export function assumptions(): string[] {
  const three: readonly ModelPlayer[] = [MODELS.steady, MODELS.expert, MODELS.casual];
  const row = (what: string, of: (m: ModelPlayer) => string): string => `| ${what} | ${three.map(of).join(' | ')} |`;
  const steady = MODELS.steady;
  return [
    '## What the model players assume',
    '',
    "Every band is measured against a model player, so these figures are part of the specification. They are the brief's own (docs/SPEC.md, \"Pacing and balance bands\"), pinned by `tests/tools/yardstick.test.ts`; none was moved while tuning. **They are assumptions: no person has been timed yet.** A person's run log (docs/PLAYTEST.md) is what will replace them.",
    '',
    `| | ${three.map((m) => m.label).join(' | ')} |`,
    '|---|---|---|---|',
    row("Share of a tool's raw rate achieved (aim, reach, moving between patches)", (m) => pct(m.share)),
    row('Width lost to overlap between lanes and strokes', (m) => pct(m.overlap)),
    row('Extra distance walked over the shortest path', (m) => pct(m.extraWalk)),
    row('A visit to the catalog', (m) => `${m.visitBase} s and ${m.visitPer} s a purchase`),
    row('A pause to read at the first sight of a new tool, crew type or system', (m) => `${m.readPause} s`),
    row('Idle', (m) => (m.idle === 0 ? 'never' : `${pct(m.idle)}: ${m.idle * IDLE_PERIOD} s of every minute, in one go`)),
    row('What it buys', (m) => BUYS[m.id as ModelId]),
    row('Tickets', (m) => HABIT[m.tickets]),
    row('Finds', (m) => FINDS[m.finds]),
    '',
    `The other players of the matrix (${MATRIX_POLICIES.map((id) => MODELS[id].label.toLowerCase()).join('; ')}) have the reference's hands. The first six differ in what they buy, and the far-zone rusher also works the newest zone first. The crew manager buys as the reference does until minute ${MODELS.manager.handsUntil}; then it puts its hand tools down and buys only crew and paperwork. The completionist buys as the reference does, works towards every ticket and goes after every find.`,
    '',
    "What the brief's table leaves open, and how it is played (`tools/balance/bot.ts`; D35, D52, D136, D156, D164):",
    '',
    '- **It never searches, hesitates or misses.** On foot the model turns and aims at once, it knows where every sprinkle lies, and it goes to the nearest tile with work left, in the oldest certified zone that has any (the far-zone rusher: the newest). Only the Glazier turns as slowly as it does for a person. What a person loses by looking round, aiming and deciding has to fit inside the share and the idle time of the table; nobody has measured whether it does.',
    `- The share is a ration: tool work beyond it is not done, and at most ${BANK_SECS} s of it can be saved up while walking to the next patch. The extra distance is a slower pace on the way. Longer ways are sprinted.`,
    `- Shopping, the map, reading, placing and idling are done standing still. A visit to the catalog that buys nothing costs nothing: the model opens it only when there is something it would buy. A visit to the map costs what a visit to the catalog does, each change on it counted as a purchase; placing something in the world, and picking up a find, cost the seconds of one purchase (${steady.visitPer} s for the reference). What can wait on the map is done at most every ${MAP_EVERY} s.`,
    `- Until it owns the pager it shops at the Pass, whenever it empties its pouch there, and from elsewhere when the way there and back is at most 15% of the time since its last visit. With the pager it shops where it stands, at most every ${PAGER_EVERY} s.`,
    '- Perks are taken at the Pass, each player in a fixed order of its own (`PERK_TASTE` in `tools/balance/policies.ts`): a perk changes a rule and shows no payback to choose by. The casual and the cheapest-first player take the cheapest, the random player any.',
    `- A new inlet is set down where the player works when the nearest one is over ${PLACE_DIST} m away; one with no work left within ${STALE_DIST} m of it is moved there when the nearest is over ${FETCH_DIST} m away. With the hookup both are done when the player is ${HOOK_MARGIN} m short of the end of the hose's reach.`,
    `- A trip over ${SHORTCUT_MIN} m goes by tube or zipline when that saves ${Math.round((1 - SHORTCUT_GAIN) * 100)}% of it, ${BOARD_SECS} s of boarding counted.`,
    `- A housefly is walked over to within ${FLY_DETOUR} m. A find whose place is known is fetched from as far as the table says. With the fork's needle a look of ${DOWSE_LOOK} s is taken every ${DOWSE_EVERY} s of work (the completionist: every ${DOWSE_EVERY / 2} s), and a find that is felt is walked to and dug out.`,
    `- The fan is called as often as the share allows, at the place it takes the most, when that is at least ${Math.round(GUST_FILL * 100)}% of a full gust.`,
    "- A purchase whose benefit is not income has a stated worth, as the brief asks: levels that save walking, carrying or pouring are worth the seconds a minute they save, and the rest (the fork, the pager, tube travel, the zipline, inlet permits, reach) a share of the player's time written beside them in `src/content/catalog.ts` (D37, D107).",
    "- The fifth purchase in five, and what it is, are a coin's: each player that flips one plays every seed three times, with throws 0, 1 and 2 of it (D237).",
    '- Nobody leaves the page, so nobody has away progress, and nobody puts a perk back.',
    '',
    "Rules of steering that were added while tuning (D165, D184, D188, D211). They came up while the falls of the removal rate were being looked into, and were kept because without them the model wasted time that a player who looks at the donut or the map would not:",
    '',
    `- The Glazier passes by a lane with less than ${Math.round(LANE_FILL * 100)}% of its glaze still covered, and spaces its lanes by what the deck and the swarm beside it clear together. It plans up to ${RIDE_ROWS} rows of tiles and ${LANE_REACH[TOOL_RIDE]} tiles either side, on tiles with at least ${Math.round(RIDE_FRESH * 100)}% of their sprinkles; what it leaves goes to the crew.`,
    `- A player with no colony and no post clears on foot what is left of a zone when that is ${FINISH_SECS} s of work or less, before the Glazier drives on.`,
    `- A colony, a post or the flag goes to the fullest of ${CREW_CHOICES} spots that would do.`,
    `- Once the Glazier is the best tool, an order for sprinkles plucked by hand is filled on the nearest tile with at least ${Math.round(RIDE_FRESH * 100)}% of them left, not in the Glazier's wake.`,
    '',
    'Two more were taken out again, because they had been chosen by the figure of a band (D456, D469): crew only where two minutes of work lay, and the first stretch for the Glazier that cleared half its rate.',
    '',
  ];
}

/** What was changed while tuning, in the order it was done: the decision, what, and what for. */
export const TUNING: readonly (readonly [decision: string, what: string, why: string])[] = [
  ['D34', 'Every price fitted to a planned minute of purchase; the fit moves prices, never the model players', 'the brief gives the first price and the size of the last, and leaves the rest to be fitted'],
  ['D49', 'The scraper is cheap and waits for the bus tub (its fourth level)', 'a later level never costs less than an earlier one, so a dear scraper would have made each of its own levels dear'],
  ['D93, D107', "Early levels priced again; levels that save the player's time judged by the seconds they save, not by payback", 'the first half hour paid back in 10 to 11 minutes at the median, some levels in over an hour'],
  ['D106, D109', 'The vac opens at 650 a second (500 in the brief), the Glazier 3.3 m wide at 5.6 m/s (2.5 m at 4.5 m/s); 36 prices fitted again', 'each opened level with the full tool before it, not 1.5 times ahead'],
  ['D121', '25 rows of the second hour priced again', 'the vac, busbots, posts and Glazier came a few minutes before their planned times'],
  ['D130', "The vac's suction levels 2 to 6 dearer", 'popping candy pays in lumps, and they paid back too fast'],
  ['D143, D147', 'Three estimates of payback corrected; the tip jar, the tile and zone bonuses, a scraper level, the posts and the zone 6 certificate priced again; two requirements moved', 'paybacks over three times their half hour\'s median on the house seed, 11 and 33; 18 minutes with nothing new on seed 33'],
  ['D159, D161, D163, D166', 'The late catalog in fewer, bigger levels; seniority, a second pay item; the second half planned again round the arrivals the brief names', 'late levels of a tenth paid back in 50 to 150 minutes at any price; purchases came in bunches'],
  ['D162, D163', 'A party order for each new zone, worth 9 stars, and the deck dealt from the top', "the reference earned 90% and more of a complete run's stars; the brief says two thirds to three quarters"],
  ['D185, D220', 'The flag states a worth of 5% of income, and costs $8M instead of $15M', 'the best-payback player never bought it; then it was an outlier'],
  ['D187', "The Glazier's levels a tenth each and the swarm's smaller; zones 8 to 10 pay 12% less; prices fitted again", 'the bell came at 4:03 to 4:07'],
  ['D189', 'The zone 6 certificate $80,000 to $70,000', '17 minutes with nothing new on the house seed'],
  ['D199', 'Milestones at 1,250,000 and at 45%', '1,000,000 to 1,500,000 took up to 16 minutes'],
  ['D221, D222', "The last tickets come round one at a time; tips of 30 s from the Glazier's order on, hand orders apart", "tickets paid two fifths of the income of the last half hour before 4:00"],
  ['D223, D224, D226', "The top levels of the crew and the Glazier a little smaller; the late prices fitted again", 'over 80% was gone at 4:00 on four seeds of five'],
  ['D239, D242, D243, D244, D245', "The posts, the route planner, the Glazier, the fork's needle and readout, the flies, the flag and the fan go on sale when a share of the donut is clear, not as soon as there is money for them", 'bought by price alone they came in bunches, with up to 20 minutes of nothing new between, most of them from 2:06 to 2:46'],
  ['D239', 'Zones 6 to 10 pay less again, $0.28 to $4.00 a sprinkle', 'the last two hours earned too much for the share at 4:00 and the bell'],
  ['D239, D241', 'Four ticket orders became tile orders', 'hand levels bought for a hand order paid back in up to 5 hours; two find orders came before the needle they need'],
  ['D240', 'The tweezers pluck 3.2 to 7.4 a second in six levels', 'a faster ladder took the full tweezers past the brief\'s "3 to 25" a second'],
  ['D246', 'Certificates 5 to 8, seniority, two busbot levels and two of the swarm priced again', 'the middle of the run was about two minutes fast'],
  ['D247', 'The milestone at 15% moved to 16%', '15% to 20% took over 15 minutes on one run in thirty'],
  ['D250', 'Holes in the late price ladder filled', 'the longest gap of the best-payback player sat at 4 minutes'],
  ['D463', 'The vac pulls its full rate; two finds that did nothing give something; Instant Deposit asks for every intake level', 'faults, not tuning, but the runs moved'],
  ['D469', "59 prices in 24 rows fitted again, without the model's two chosen habits; the swarm's steps even; the fan $14M, its levels dearer", 'the payback medians had leaned on the habits'],
  ['D538', "The premium on hand-plucked sprinkles goes up to 16 times (4 before); the tweezers' later levels open one after another; five of their prices moved", 'twelve levels paid the reference nothing, were bought on its random fifth alone, and stood outside the payback band'],
  ['D538', "The suction posts' last level costs $7.5 million (8.5 before)", "with the tweezers' new prices the best-payback player waited 4:15 between two purchases on the house donut; the limit is 4:00"],
];

/** How a band is read where the brief leaves it open: none of these moves a limit the brief states. */
export const READINGS: readonly (readonly [decision: string, what: string])[] = [
  ['D50', '"About minute 20" is 22:00 at the latest'],
  ['D108', '"A minute or two at the start" is the median of the first five minutes; a half hour counts when the run covers all of it'],
  ['D186', 'The 4-minute ceiling between purchases is held by the best-payback policy, as the brief words it; the reference\'s longest gap is shown'],
  ['D198', 'A payback is asked only of levels that earn'],
  ['D538', "The tweezers' own levels, which no model player plucks enough to see pay, are judged by what they pay a player who plucks without a pause"],
  ['D199', 'A zone is new when it opens, not when it is finished; the major milestones are the tenths and the countdown'],
  ['D207', '"Rises smoothly" is no half hour a fifth below the highest before it; "about 40 minutes" is 44 at most'],
  ['D212', '"About 1.5 times ahead" is read on the tools\' rates, at least 1.35, and never behind in play'],
  ['D216, D228', "The rise of the payback medians and of the removal rate is read on the five seeds together (the user's answers)"],
  ['D237', "Where a coin decides, a band is met on a seed when two of its three runs meet it (the user's answer)"],
];

/** The brief's starting values that tuning moved, beside what the game's tables hold now. */
export function thenAndNow(): string[] {
  const levels = (id: string): number => levelCount(CATALOG[CATALOG_INDEX.get(id)!]);
  const cents = (mc: number): string => `$${(mc / 100_000).toFixed(2)}`;
  const worth = (ZONES.reduce((sum, z) => sum + z.share * z.valueMc, 0) * TOTAL_SPRINKLES) / 100_000 / 1e6;
  const tips = TICKETS.map((t) => t.tipSecs);
  const buys = CATALOG.reduce((sum, item) => sum + levelCount(item), 0);
  return [
    '| | The brief\'s starting value | Now |',
    '|---|---|---|',
    `| What a sprinkle pays, zones 6 to 10 (zones 1 to 5 as the brief has them) | $0.30, $0.60, $1.25, $2.50, $5.00 | ${ZONES.filter((z) => z.id >= 6).map((z) => cents(z.valueMc)).join(', ')} |`,
    `| The whole donut before multipliers, by the zones' shares | about $81 million | $${worth.toFixed(1)} million |`,
    `| The crumb vac as it opens | 500 sprinkles a second | ${STAT_DEFAULTS.vacSuction} |`,
    `| The Glazier as it opens | 2.5 m wide at 4.5 m/s | ${STAT_DEFAULTS.deckWidth} m wide at ${STAT_DEFAULTS.rideSpeed} m/s |`,
    `| Levels of the Glazier's width and speed | 6 and 5 | ${levels('ride.deck')} and ${levels('ride.speed')} |`,
    `| Levels of the fan's length, width and cooldown | 4, 4 and 5 | ${levels('fan.length')}, ${levels('fan.width')} and ${levels('fan.cooldown')} |`,
    `| Levels of the busbots' number, width and speed | 7, 5 and 5 | ${levels('crew.fleet')}, ${levels('crew.botWidth')} and ${levels('crew.botSpeed')} |`,
    `| Levels of the posts' number, reach and pull | 7, 5 and 5 | ${levels('crew.postCount')}, ${levels('crew.postRadius')} and ${levels('crew.postPull')} |`,
    `| Levels that raise the pay of every sprinkle | 8 raises | ${levels('paper.raise')} raises and ${levels('paper.seniority')} of seniority |`,
    `| Purchases in the catalog | about 240 | ${buys} |`,
    `| A ticket's tip, before the tip jar | 30 to 60 s of income | ${Math.min(...tips)} to ${Math.max(...tips)} s |`,
  ];
}

export function tuning(): string[] {
  return [
    '## What was changed while tuning',
    '',
    'In the order it was done; each decision in docs/DECISIONS.md has the figures before and after, and what was tried and rejected. The figures of a row are those of its day: a later row may have moved them again. What the game holds today is in `src/content/`; the table after this one sets the brief\'s starting values that moved beside today\'s.',
    '',
    '| Decision | What changed | Why |',
    '|---|---|---|',
    ...TUNING.map(([d, what, why]) => `| ${d} | ${what} | ${why} |`),
    '',
    ...thenAndNow(),
    '',
    'No limit the brief states was moved. Where its words leave a reading open, these were chosen:',
    '',
    ...READINGS.map(([d, what]) => `- ${what} (${d}).`),
    '',
  ];
}

/**
 * The bands of the brief that no run of the matrix measures (every player here presses something, and none leaves the
 * page), each with the tests that hold it. tests/tools/report.test.ts checks that each test is where this says.
 */
export const HELD_BY_TESTS: readonly (readonly [band: string, tests: readonly (readonly [file: string, title: string])[]])[] = [
  [
    'With no input at all the game does not finish itself: certificates have to be bought, crew placed or assigned, and the last sprinkle needs a hand',
    [
      ['tests/rules/economy.test.ts', 'stands still without input: nothing is bought, placed or certified by itself'],
      ['tests/rules/endgame.test.ts', 'goes only by hand, with the tweezers; the brush passes over it'],
    ],
  ],
  [
    'Away progress: the crew work on for at most 30 minutes of crew time an absence, that time is added to the shift clock, and a receipt says what they did',
    [
      ['tests/rules/away.test.ts', 'the crew work on for at most 30 minutes of crew time, and the shift clock moves on with them'],
      ['tests/e2e/away.spec.ts', 'a page hidden for ten minutes: the crew worked meanwhile, and the player found the receipt on coming back'],
    ],
  ],
  ["The player's own tools stop the moment the page is hidden", [['tests/e2e/comfort.spec.ts', "the page hidden stops the player's own tools, whatever is toggled or locked"]]],
  [
    'No order of purchases leaves the player stuck',
    [['tests/rules/stuck.test.ts', 'games buying in random orders, some never buying a certificate themselves, play to the last sprinkle']],
  ],
];

export function heldByTests(): string[] {
  return [
    '## The bands no run here measures',
    '',
    "Every player of the matrix presses something, none leaves the page and none plays the rules' edges on purpose, so four of the brief's bands are held by tests (`npm run check`, and the browser's in `npm run verify`):",
    '',
    ...HELD_BY_TESTS.map(([band, tests]) => `- ${band}: ${tests.map(([file, title]) => `\`${file}\`, "${title}"`).join('; ')}.`),
    '',
  ];
}

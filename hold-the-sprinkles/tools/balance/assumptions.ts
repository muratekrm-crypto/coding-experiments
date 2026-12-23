// Two sections of docs/BALANCE.md that no run measures (docs/SPEC.md, "Deliverables": "the assumptions about player
// speed, and what you changed while tuning"). The figures of the first are read from the model players and from the
// code that plays them, so that the report cannot say one thing and the runs do another; the second is a list by hand,
// each row with the decision in docs/DECISIONS.md that has the whole story.

import { BANK_SECS, BOARD_SECS, CREW_CHOICES, DOWSE_EVERY, DOWSE_LOOK, FETCH_DIST, FIND_DETOUR, FIND_NEAR, FINISH_SECS, FLY_DETOUR, GUST_FILL, LANE_FILL, LANE_REACH, MAP_EVERY, PAGER_EVERY, PLACE_DIST, RIDE_FRESH, RIDE_ROWS, SHORTCUT_GAIN, SHORTCUT_MIN, STALE_DIST } from './bot.ts';
import { TOOL_RIDE } from '../../src/content/tools.ts';
import { IDLE_PERIOD, MATRIX_POLICIES, MODELS, type FindHabit, type ModelId, type ModelPlayer, type TicketHabit } from './models.ts';

const pct = (x: number): string => (x === 0 ? 'none' : `${Math.round(x * 1000) / 10}%`);

const BUYS: Record<ModelId, string> = {
  steady: 'an unlock or a certificate it can afford; it saves for one under 90 s of income away; otherwise the best payback among affordable items four times in five, any affordable item the fifth time',
  expert: 'always the best payback; it saves up to 3 minutes of income for a better buy',
  casual: 'the cheapest affordable item',
};
const TICKETS: Record<TicketHabit, string> = {
  area: 'those that lie in the area it works; the rest are swapped when a swap is free',
  pays: 'only those that pay for their time (for a player who takes no detours, those in the area it works)',
  all: 'every ticket offered, worked towards',
};
const FINDS: Record<FindHabit, string> = {
  seen: 'as they turn up',
  fork: `as they turn up, and with the fork when one is within ${FIND_DETOUR} m`,
  all: 'every one the fork feels, however far',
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
    row('Tickets', (m) => TICKETS[m.tickets]),
    row('Finds', (m) => FINDS[m.finds]),
    '',
    `The other players of the matrix (${MATRIX_POLICIES.map((id) => MODELS[id].label.toLowerCase()).join('; ')}) have the reference's hands and differ in what they buy or where they work.`,
    '',
    "What the brief's table leaves open, and how it is played (`tools/balance/bot.ts`; D35, D136, D156, D164):",
    '',
    `- The share is a ration: tool work beyond it is not done, and at most ${BANK_SECS} s of it can be saved up while walking to the next patch. The extra distance is a slower pace on the way. Longer ways are sprinted.`,
    `- Shopping, the map, reading, placing and idling are done standing still. A visit to the map costs what a visit to the catalog does, each change on it counted as a purchase; placing something in the world, and picking up a find, cost the seconds of one purchase (${steady.visitPer} s for the reference). What can wait on the map is done at most every ${MAP_EVERY} s; with the pager the catalog is opened at most every ${PAGER_EVERY} s.`,
    `- A new inlet is set down where the nearest is over ${PLACE_DIST} m from the work; one with no work left within ${STALE_DIST} m is moved, without the hookup only when the nearest is over ${FETCH_DIST} m away.`,
    `- A trip over ${SHORTCUT_MIN} m goes by tube or zipline when that saves ${Math.round((1 - SHORTCUT_GAIN) * 100)}% of it, ${BOARD_SECS} s of boarding counted.`,
    `- A housefly is walked over to within ${FLY_DETOUR} m, a find that is seen within ${FIND_NEAR} m; with the fork's needle a look of ${DOWSE_LOOK} s is taken every ${DOWSE_EVERY} s of work.`,
    `- The fan is called as often as the share allows, at the place it takes the most, when that is at least ${Math.round(GUST_FILL * 100)}% of a full gust.`,
    "- The fifth purchase in five, and what it is, are a coin's: each player that flips one plays three throws of it on every seed (D237).",
    '- Nobody leaves the page, so nobody has away progress, and nobody puts a perk back.',
    '',
    'Rules of steering that were added while tuning, because the model wasted time no player would (D184, D188):',
    '',
    `- The Glazier passes by a lane with less than ${Math.round(LANE_FILL * 100)}% of its glaze still covered, and spaces its lanes by what the deck and the swarm beside it clear together. It plans up to ${RIDE_ROWS} rows of tiles and ${LANE_REACH[TOOL_RIDE]} tiles either side, on tiles with at least ${Math.round(RIDE_FRESH * 100)}% of their sprinkles; what it leaves goes to the crew.`,
    `- A player with no colony and no post clears on foot what is left of a zone when that is ${FINISH_SECS} s of work or less, before the Glazier drives on.`,
    `- A colony, a post or the flag goes to the fullest of ${CREW_CHOICES} spots that would do.`,
    '',
    'Two more were taken out again, because they had been chosen by the figure of a band (D456, D469): crew only where two minutes of work lay, and the first stretch for the Glazier that cleared half its rate.',
    '',
  ];
}

/** What was changed while tuning, in the order it was done: the decision, what, and what for. */
export const TUNING: readonly (readonly [decision: string, what: string, why: string])[] = [
  ['D34', "Every price fitted to a planned minute of purchase; the fit moves prices, never the model players", 'the first hour'],
  ['D49', 'The scraper needs bus tub 4', 'its price would otherwise be the floor of its upgrades'],
  ['D93, D107', 'Early levels that paid back in an hour repriced; levels that save time judged by the time they save', 'the median payback of the first half hour was 10 to 11 minutes'],
  ['D106, D109', 'The vac starts at 650 a second (500 in the brief), the Glazier 3.3 m wide at 5.6 m/s (2.5 m at 4.5 m/s); 36 rows fitted again', 'each opened level with the full tool before it, not 1.5 times ahead'],
  ['D121', '25 rows of the second hour priced again', 'the vac, busbots, posts and Glazier came a few minutes before their planned times'],
  ['D130', "The vac's suction levels 2 to 6 dearer", 'popping candy pays in lumps, and they paid back too fast'],
  ['D143, D147', 'Two estimates of payback corrected; four rows priced again, then five; two requirements moved', 'outliers on the house seed, 11 and 33; 18 minutes with nothing new on seed 33'],
  ['D159, D163, D166', 'The late catalog in fewer, bigger levels; the second half planned again round the arrivals the brief names; the fan in three pairs', 'levels of a tenth paid back in 50 to 150 minutes at any price; purchases came in bunches'],
  ['D185, D220', 'The flag states a worth of 5% of income, and costs $8M instead of $15M', 'the best-payback player never bought it; then it was an outlier'],
  ['D187', "The Glazier's and the swarm's levels a tenth each; late zones cheaper; prices fitted again", 'the bell came at 4:03 to 4:07'],
  ['D189', 'The zone 6 certificate $80,000 to $70,000', '17 minutes with nothing new on the house seed'],
  ['D199', 'Milestones at 1,250,000 and at 45%', '1,000,000 to 1,500,000 took up to 16 minutes'],
  ['D211, D221, D222, D241', "The late tickets: hand orders on full glaze, the last ones one at a time, tips of 30 s from the Glazier's order on, two find orders made tile orders", 'tickets paid two fifths of the income of the last half hour before 4:00'],
  ['D224, D226', 'The late ladder repriced', 'gaps of the best-payback player over 4 minutes; the bell near 4:25'],
  ['D242, D244, D246', "The fork's needle, its readout and the route planner each in a stretch of its own; certificates 5 to 8, seniority and busbot prices", 'up to 20 minutes with nothing new, most of them between 2:06 and 2:46'],
  ['D250', 'Holes in the late price ladder filled', 'the longest gap of the best-payback player sat at 4 minutes'],
  ['D463', 'The vac pulls its full rate; two finds that did nothing give something', 'faults, not tuning, but the runs moved'],
  ['D469', "59 prices in 24 rows, fitted without the model's two chosen habits", 'the payback medians had leaned on them'],
];

/** How a band is read where the brief leaves it open: none of these moves a limit the brief states. */
export const READINGS: readonly (readonly [decision: string, what: string])[] = [
  ['D50', '"About minute 20" is 22:00 at the latest'],
  ['D108', '"A minute or two at the start" is the median of the first five minutes; a half hour counts when the run covers all of it'],
  ['D186', 'The 4-minute ceiling between purchases is held by the best-payback policy, as the brief words it; the reference\'s longest gap is shown'],
  ['D198', 'A payback is asked only of levels that earn'],
  ['D199', 'A zone is new when it opens, not when it is finished; the major milestones are the tenths and the countdown'],
  ['D207', '"Rises smoothly" is no half hour a fifth below the highest before it; "about 40 minutes" is 44 at most'],
  ['D212', '"About 1.5 times ahead" is read on the tools\' rates, at least 1.35, and never behind in play'],
  ['D216, D228', "The rise of the payback medians and of the removal rate is read on the five seeds together (the user's answers)"],
  ['D237', "Where a coin decides, a band is met on a seed when two of its three runs meet it (the user's answer)"],
];

export function tuning(): string[] {
  return [
    '## What was changed while tuning',
    '',
    'In the order it was done; each decision in docs/DECISIONS.md has the figures before and after, and what was tried and rejected.',
    '',
    '| Decision | What changed | Why |',
    '|---|---|---|',
    ...TUNING.map(([d, what, why]) => `| ${d} | ${what} | ${why} |`),
    '',
    'No limit the brief states was moved. Where its words leave a reading open, these were chosen:',
    '',
    ...READINGS.map(([d, what]) => `- ${what} (${d}).`),
    '',
  ];
}

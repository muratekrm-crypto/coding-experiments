/**
 * Lets three people keep the shop, without pictures, and says how they fare:
 *
 *   node tools/bots.mjs                                 a week, three characters, four seeds
 *   node tools/bots.mjs --days 28 --who expert --seeds 2
 *   node tools/bots.mjs --days 14 --markup 20           what a mark-up of 20 percent does
 *   node tools/bots.mjs --days 1 --seeds 12             the first day, often enough to trust it
 *
 * careless puts things anywhere, forgets orders and never faces up; average follows the notes, a little late; expert
 * knows how people look, orders to level and expands early. They walk, reach and serve at the pace of a player and give
 * only commands a player has (tools/bots/body.ts). `--cash` is what they begin with, in florins. `--all` prints
 * every day instead of one a week, and all that was on offer, `--json <file>` keeps everything. The chart goes to .shots/bots.png.
 *
 * Ends with 1 if a day does not end, the books are wrong, somebody goes broke without warning, or average or expert
 * get stuck or go broke at all. Under each table: what people went without and why, what came of the small changes the
 * day sheets tell of, and for the first seed what would have helped and could be paid within two days, bills set aside
 * (tools/bots/offers.ts says what counts as help). What a bot cannot judge: whether it is fun, whether a player would
 * find it, and everything a page is needed for.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { drawChart } from './bots/chart.mjs';
import { playAll } from './bots/pool.mjs';
import { bundleGame } from './lib/sim.mjs';
import { ROOT } from './lib/paths.mjs';
import { drawSvg } from './lib/drawing.mjs';

const option = (value) => ({ type: 'string', default: value });
const { values } = parseArgs({
  options: {
    days: option('7'), seeds: option('4'), seed: option('1'), who: option('careless,average,expert'), cash: { type: 'string' }, markup: { type: 'string' }, preset: option('day1'),
    layout: option('6'), threads: option('2'), all: { type: 'boolean', default: false }, json: { type: 'string' }, out: option('.shots/bots.png'), 'no-chart': { type: 'boolean', default: false },
  },
});
const begin = performance.now();
const bundle = await bundleGame('tools/bots/week.ts', 'tools/bots/layout.ts', 'tools/bots/verdicts.ts', 'tools/bots/characters.ts');
const { characterIds, inReach, judge, isSunday, targetOn, tooQuiet } = await import(bundle);

const days = Number(values.days);
const who = values.who.split(',');
for (const id of who) if (!characterIds.includes(id)) throw new Error(`There is nobody called ${id}, only ${characterIds.join(', ')}`);
const seeds = Array.from({ length: Number(values.seeds) }, (_, i) => Number(values.seed) + i);

/* The slowest first, so that no thread has to wait for the other one in the end. */
const jobs = who.toSorted((a, b) => characterIds.indexOf(b) - characterIds.indexOf(a)).flatMap((id) => seeds.map((seed) => ({
  trial: {
    who: id, seed, days, preset: values.preset, ...(values.cash === undefined ? {} : { cash: Math.round(Number(values.cash) * 100) }), ...(values.markup === undefined ? {} : { markup: Number(values.markup) }),
  },
})));
// In parts of two days, so that they fill the gaps.
for (let first = 0; first < Number(values.layout); first += 2) jobs.push({ layout: { days: Math.min(2, Number(values.layout) - first), seed: Number(values.seed) * 100 + first, first } });
const results = await playAll(bundle, jobs, Number(values.threads));

/* ------------------------------------------------------------------ the table */

const runs = results.flatMap(({ run }) => (run ? [run] : [])).toSorted((a, b) => characterIds.indexOf(a.who) - characterIds.indexOf(b.who) || a.seed - b.seed);
const mean = (list) => list.reduce((sum, value) => sum + value, 0) / Math.max(1, list.length);
const money = (cents) => Math.round(cents / 100);
const cell = (value, width) => String(value).padStart(width);
/** The word that most of them say, and how many others there are. */
const usual = (words) => {
  const counts = [...new Set(words)].map((word) => [word, words.filter((other) => other === word).length]).toSorted((a, b) => b[1] - a[1]);
  return counts.length === 0 ? '' : `${counts[0][0]}${counts.length > 1 ? ` +${counts.length - 1}` : ''}`;
};

const COLUMNS = [
  ['day', 4, ({ day }) => day], ['people', 7, (_, of) => Math.round(of((r) => r.customers))], ['goal', 5, ({ day }) => (isSunday(day) ? '–' : Math.round(targetOn(day).customers))],
  ['ƒ in', 6, (_, of) => money(of((r) => r.takings))], ['goal', 6, ({ day }) => (isSunday(day) ? '–' : money(targetOn(day).takings))], ['costs', 6, (_, of) => money(of((r) => r.costs))],
  ['goods', 6, (_, of) => money(of((r) => r.goods))], ['closing', 8, (_, of) => money(of((r) => r.closing))], ['sold out', 9, (_, of) => of((r) => r.stockouts).toFixed(1)], ['looks', 6, (_, of) => Math.round(of((r) => r.looks))],
  ['goods on sale', 14, (_, of) => Math.round(of((r) => r.range))], ['name', 5, (_, of) => Math.round(of((r) => r.name))], ['minutes', 8, (_, of) => of((r) => r.minutes.morning + r.minutes.open + r.minutes.evening).toFixed(1)],
  // Seconds with nobody inside; the longest of them at a stretch, with whichever seed it was longest; most people at once.
  ['empty', 7, (_, of) => `${Math.round(of((r) => r.quiet.empty))} s`], ['longest', 9, (_, of, most) => `${Math.round(most((r) => r.quiet.longest))} s`], ['inside', 8, (_, of) => of((r) => r.quiet.most).toFixed(1)],
];
/** Under each table a line from each of these, of all seeds together. Whoever has one more thing to say about the runs adds it at the end. */
const SUMMARY = [tellMissed, tellChanges, tellHelped, tellQuiet];
for (const id of who) {
  const mine = runs.filter((run) => run.who === id);
  console.log(`\n${id}${mine.length > 1 ? `, average of ${mine.length} seeds` : ''}`);
  console.log(`${COLUMNS.map(([name, width]) => cell(name, width)).join('')}   new | saving for`);
  for (let day = mine[0].days[0]?.day ?? 1; day < (mine[0].days[0]?.day ?? 1) + days; day++) {
    const records = mine.flatMap((run) => run.days.filter((record) => record.day === day));
    // Of a long run the first, the last and every Saturday are enough.
    if (records.length === 0 || (!values.all && days > 14 && day % 7 !== 6 && day !== 1 && day !== days)) continue;
    const row = COLUMNS.map(([, width, make]) => cell(make({ day }, (of) => mean(records.map(of)), (of) => Math.max(...records.map(of))), width)).join('');
    console.log(`${row}   ${usual(records.flatMap(({ unlocks }) => unlocks)) || '·'} | ${usual(records.map(({ goal, goalCents }) => (goal ? `${goal} ƒ${money(goalCents)}` : 'nothing')))}`);
  }
  for (const tell of SUMMARY) tell(mine);
  if (days <= 7 || values.all) tellOffers(mine[0]);
  else {
    const few = mine[0].days.flatMap(({ day }, i) => (inReach(mine[0].days, i).length < 2 ? [day] : []));
    console.log(`  fewer than two things that help in reach (seed ${mine[0].seed}; --all lists them): ${few.length === 0 ? 'on no day' : `day ${few.join(', ')}`}`);
  }
}

/** What people had on their lists and went without, by reason, of all seeds together. */
function tellMissed(mine) {
  const sums = {};
  let wanted = 0;
  for (const { wanted: some, missed } of mine.flatMap((run) => run.days)) {
    wanted += some;
    for (const [why, count] of Object.entries(missed)) sums[why] = (sums[why] ?? 0) + count;
  }
  const { turned_away: away = 0, ...reasons } = sums;
  const total = Object.values(reasons).reduce((sum, count) => sum + count, 0);
  const share = (count) => `${Math.round((100 * count) / Math.max(1, wanted))} %`;
  const list = Object.entries(reasons).toSorted((a, b) => b[1] - a[1]).map(([why, count]) => `${why} ${share(count)}`);
  console.log(`  missed: ${share(total)} of ${wanted} things on the lists: ${list.join(', ')}${away > 0 ? `; ${away} people were turned away` : ''}`);
}

/** What came of moving, pricing, lighting and pairing goods, as the day sheets say it. */
function tellChanges(mine) {
  const all = mine.flatMap((run) => run.days);
  const sum = (key) => all.reduce((total, { changes }) => total + changes[key], 0);
  const [more, fewer, same, early] = ['more', 'fewer', 'same', 'early'].map(sum);
  const total = more + fewer + same + early;
  const evenings = all.filter(({ changes }) => changes.more + changes.fewer > 0).length;
  console.log(`  changes: ${total === 0 ? 'none that a day sheet could tell of' : `${total} on the day sheets: ${more} brought more, ${fewer} fewer, ${same} the same, ${early} too early to tell; an effect to read on ${evenings} of ${all.length} evenings`}`);
}

/** How often the watch had to help somebody who walks (src/sim/nav/watch.ts). It should have nothing to do. */
function tellHelped(mine) {
  const helped = mine.filter((run) => run.helped > 0).map((run) => `×${run.helped} with seed ${run.seed}`);
  console.log(`  walking: the watch had to help ${helped.length === 0 ? 'nobody' : `${helped.join(', ')}: look for walk.helped`}`);
}

/** Whether somebody comes soon, nobody looks at an empty shop for long, and there is a crowd once a day. */
function tellQuiet(mine) {
  const all = mine.flatMap((run) => run.days.map((day) => ({ day, seed: run.seed, faults: tooQuiet(day) })));
  const bells = all.flatMap(({ day }) => (day.quiet.bell === null ? [] : [day.quiet.bell]));
  const longest = all.toSorted((a, b) => b.day.quiet.longest - a.day.quiet.longest)[0];
  const bad = all.filter(({ faults: some }) => some.length > 0);
  const at = ({ day: { quiet: { from } } }) => `${Math.floor(from)}:${String(Math.floor((from % 1) * 60)).padStart(2, '0')}`;
  const pause = longest.day.quiet.longest > 0 ? `the longest pause ${Math.round(longest.day.quiet.longest)} s (seed ${longest.seed}, day ${longest.day.day}, ${at(longest)})` : 'never a pause';
  console.log(`  quiet: the bell rings ${mean(bells).toFixed(1)} s after the sign, at the latest ${Math.max(...bells).toFixed(1)} s; ${pause}; nobody at a counter for up to ${Math.round(Math.max(...all.map(({ day }) => day.quiet.counter)))} s, after the closing hour for up to ${Math.round(Math.max(...all.map(({ day }) => day.quiet.late)))} s`);
  for (const { day: { day }, seed, faults: some } of bad.slice(0, 6)) console.log(`         seed ${seed}, day ${day}: ${some.join(', ')}`);
}

/** What helps, evening by evening, of one seed: in reach within two days, and what is still too dear. */
function tellOffers(run) {
  const tell = ({ what, cents, days: later }) => `${what} ƒ${money(cents)}${later > 0 ? ` (${later === 1 ? 'tomorrow' : `in ${later} days`})` : ''}`;
  let last = '';
  for (const [i, { day, freeAtClosing, offers }] of run.days.entries()) {
    const near = inReach(run.days, i);
    const far = offers.filter((offer) => offer.use !== null && !near.includes(offer));
    const words = `${near.length} in reach: ${near.map(tell).join(', ') || 'nothing'}${far.length > 0 ? `; too dear: ${far.map(tell).join(', ')}` : ''}`;
    if (words !== last) console.log(`  day ${String(day).padStart(2)}, ƒ${money(freeAtClosing)} free, ${words}`);
    last = words;
  }
}

/* ------------------------------------------------------------------ the verdicts */

const faults = [];
console.log('');
for (const id of who) {
  const mine = runs.filter((run) => run.who === id);
  const all = mine.map((run) => ({ run, ...judge(run) }));
  const worst = all.toSorted((a, b) => b.gap.minutes - a.gap.minutes)[0];
  const [idlest] = all.toSorted((a, b) => b.idle.length - a.idle.length);
  const say = (words, isFault, seed) => {
    const line = `${id}, seed ${seed}: ${words}`;
    if (isFault) faults.push(line);
    return line;
  };
  const notes = [];
  for (const { run, stuck, broke, brokeUnwarned } of all) {
    if (run.stuckState) {
      const file = resolve(ROOT, `.shots/stuck-${id}-${run.seed}.json`);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, run.stuckState);
      notes.push(`the shop at that moment, for __sc.load(): ${relative(process.cwd(), file)}`);
    }
    if (stuck) notes.push(say(`stuck, ${stuck}`, id !== 'careless' || run.stuckOn !== null, run.seed));
    if (brokeUnwarned) notes.push(say(`broke without warning, ${brokeUnwarned}`, true, run.seed));
    else if (broke !== null) notes.push(say(`broke on day ${broke}, and was warned`, id !== 'careless', run.seed));
    for (const mistake of run.wrong) notes.push(say(`the books are wrong: ${mistake}`, true, run.seed));
    const refusals = Object.entries(run.refused).filter(([, count]) => count > run.days.length);
    if (refusals.length > 0) notes.push(say(`refused again and again: ${refusals.map(([name, count]) => `${name} ×${count}`).join(', ')}`, false, run.seed));
    if (run.lostWays.length > run.days.length) notes.push(say(`${run.lostWays.length} ways led nowhere, first ${run.lostWays[0]}`, false, run.seed));
  }
  const idle = mean(all.map((one) => one.idle.length));
  console.log(`${id.padEnd(9)}idle days ${idle.toFixed(1)} of ${days}${idle > 0 ? ` (seed ${idlest.run.seed}: day ${idlest.idle.join(', ')})` : ''} · two things in reach on ${mean(all.map((one) => one.promised)).toFixed(1)} days · longest without news ${worst.gap.days} days, ${Math.round(worst.gap.minutes)} minutes, after day ${worst.gap.after}${notes.length === 0 ? ' · never stuck, never broke' : ''}`);
  for (const note of notes.slice(0, 8)) console.log(`         ${note}`);
}
const factors = results.flatMap(({ layout }) => (layout ? [layout] : []));
if (factors.length > 0) {
  const sum = (key) => factors.reduce((total, { cents }) => total + cents[key], 0);
  const whole = sum('planned') / Math.max(1, sum('untidy'));
  console.log(`layout   ×${whole.toFixed(2)} from careless to expert in the shop of the second week, ${values.layout} days (goal 1.6 to 2.2); ×${(sum('planned') / Math.max(1, sum('scattered'))).toFixed(2)} from the places of goods alone`);
}
const totalOf = (id) => mean(runs.filter((run) => run.who === id).map((run) => run.days.reduce((sum, { takings }) => sum + takings, 0)));
if (who.includes('careless') && who.includes('expert')) console.log(`takings  expert ×${(totalOf('expert') / Math.max(1, totalOf('careless'))).toFixed(1)} against careless over ${days} days, all habits together`);

/* ------------------------------------------------------------------ what is kept */

if (values.json) {
  mkdirSync(dirname(resolve(values.json)), { recursive: true });
  writeFileSync(values.json, JSON.stringify({ options: values, runs, layout: factors }));
}
if (!values['no-chart']) {
  const file = resolve(ROOT, values.out);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, await drawSvg(drawChart(runs, targetOn, `${seeds.length} seed${seeds.length > 1 ? 's' : ''}: line is the average, wash from lowest to highest; Sundays are short`)));
  console.log(`chart    ${relative(process.cwd(), file)}`);
}
console.log(`${runs.reduce((sum, run) => sum + run.days.length, 0)} days in ${((performance.now() - begin) / 1000).toFixed(0)} s`);
if (faults.length > 0) {
  console.log(`\n${faults.length} fault${faults.length > 1 ? 's' : ''}: ${faults[0]}`);
  process.exitCode = 1;
}

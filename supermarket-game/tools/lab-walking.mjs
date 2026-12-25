/**
 * Plays crowds without minds in a full shop and reports how they walk:
 *
 *   node tools/lab-walking.mjs --seeds 1-8 --ticks 4400
 *   node tools/lab-walking.mjs --preset full_shop --shoppers 25 --wide 0.1 --rebuild 200 --list
 *
 * `--wide` is the share of prams and wheelchairs, `--baskets` that of people with a basket, `--rebuild` the ticks between
 * two changes of the layout, `--list` names everybody who got stuck, touched somebody or gave up. A day has 4,400 ticks;
 * that takes about ten seconds.
 */
import { parseArgs } from 'node:util';
import { importGame } from './lib/sim.mjs';

const text = (value) => ({ type: 'string', default: value });
const { values } = parseArgs({
  options: { seeds: text('1-4'), ticks: text('1500'), shoppers: text('40'), wide: text('0'), baskets: text('0'), rebuild: text('0'), preset: { type: 'string' }, list: { type: 'boolean' } },
});
const seeds = values.seeds.split(',').flatMap((part) => {
  const [from, to = from] = part.split('-').map(Number);
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
});
const crowd = { shoppers: Number(values.shoppers), wide: Number(values.wide), baskets: Number(values.baskets), rebuild: Number(values.rebuild) };

const { startCrowd, watch } = await importGame('tests/sim/walk-lab.ts');
const reports = seeds.map((seed) => ({ seed, ...watch(startCrowd(crowd, seed, values.preset), Number(values.ticks), () => performance.now()) }));

const sum = (of) => reports.reduce((all, report) => all + of(report), 0);
const most = (of) => Math.max(...reports.map(of));
const mean = (of) => sum(of) / reports.length;
const hours = sum((report) => report.hours);
const count = (event) => sum((report) => report.events[event] ?? 0);
console.table({
  'hours people spent here': hours.toFixed(1),
  'no 0.3 m in 5 s, per hour of one person': (sum((report) => report.stuck.length) / hours).toFixed(2),
  'gave up after 15 s, per hour': (count('walk.failed stuck') / hours).toFixed(2),
  'touched by more than 10 cm for more than half a second': sum((report) => report.touches.length),
  'ticks with somebody inside something': sum((report) => report.inside),
  'fastest turn, degrees per second': most((report) => report.fastestTurn).toFixed(0),
  'furthest sideways in a tick, m': most((report) => report.slide).toFixed(2),
  'furthest in a tick, m': most((report) => report.jump).toFixed(2),
  'speed in aisles of 1.5 m, share of the free one': mean((report) => report.pace.wide).toFixed(3),
  'in aisles of 1 m': mean((report) => report.pace.narrow).toFixed(3),
  'everywhere': mean((report) => report.pace.all).toFixed(3),
  'ms per tick of the whole simulation': mean((report) => report.cost).toFixed(2),
});
if (values.list) for (const { seed, stuck, touches, jumps, failed } of reports) for (const line of [...stuck, ...touches, ...jumps, ...failed]) console.log(`seed ${seed}, tick ${line}`);

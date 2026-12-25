/**
 * Who stands in whom while bots keep the shop, measured on the figures as they are drawn:
 *
 *   node tools/lab-room.mjs                                      six days, four seeds, three keepers
 *   node tools/lab-room.mjs --who average --days 3 --seeds 1 --list 20
 *   node tools/lab-room.mjs --exact                              how far the quick measure is from the whole skin
 *   node tools/lab-room.mjs --hands --preset week2 --days 1      how fast hands and baskets move beside the chest
 *
 * Two are near each other when their middles are closer than 1.2 m. `bodies`: head, trunk and arms of one in head or trunk
 * of the other; `limbs`: other arms and legs; `things`: a basket, a bag, a stick, a satchel in anything. `--list` tells the
 * worst of those times in which two were deeper than 4 cm in each other, `--of bodies` only those of one kind; `--json
 * <file>` keeps all of it. The measures are tests/people/room-lab.ts and motion-lab.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { readPack } from './lib/pack.mjs';
import { ROOT } from './lib/paths.mjs';
import { bundleGame } from './lib/sim.mjs';

const FILES = ['tests/people/room-lab.ts', 'tests/people/motion-lab.ts', 'tools/bots/week.ts', 'src/test/presets.ts'];

/** One seed of one keeper. */
async function playOne(bundle, { who, seed, days, preset, exact, hands }) {
  const { createTroupe, watchHands, watchRoom, depthOf, hire, startPreset, playDay } = await import(bundle);
  const troupe = createTroupe(readPack(readFileSync(join(ROOT, 'public/packs/people.wasm'))));
  const sim = startPreset(preset, { seed });
  const keeper = hire(sim, who, seed);
  if (hands) {
    const { motions, see } = watchHands(troupe, sim);
    for (let day = 0; day < days; day++) if (!playDay(sim, keeper, { each: see }).ends) break;
    return { who, seed, motions };
  }
  const room = watchRoom(troupe, sim, seed);
  const errors = [];
  const watch = { each() {
    room.see();
    if (!exact || sim.state.tick % 7) return;
    const ids = [...troupe.crowd.actors.keys()].filter((id) => sim.state.bodies[id].z < 0);
    for (const [i, a] of ids.entries()) {
      for (const b of ids.slice(i + 1)) {
        const quick = depthOf(troupe.cut(a), troupe.cut(b)).deep;
        const whole = depthOf(troupe.cut(a, true), troupe.cut(b, true)).deep;
        if (whole > 0) errors.push([whole, whole - quick]);
      }
    }
  } };
  for (let day = 0; day < days; day++) if (!playDay(sim, keeper, watch).ends) break;
  room.end();
  return { who, seed, tally: room.tally, errors };
}

if (!isMainThread) {
  parentPort.on('message', async (job) => {
    const result = await playOne(workerData.bundle, job);
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a thread, not a window
    parentPort.postMessage(result);
  });
} else {
  const option = (value) => ({ type: 'string', default: value });
  const { values } = parseArgs({
    options: {
      who: option('careless,average,expert'), days: option('6'), seeds: option('4'), seed: option('1'), preset: option('day1'), threads: option('2'), list: option('0'), json: { type: 'string' }, of: option('all'), exact: { type: 'boolean', default: false }, hands: { type: 'boolean', default: false },
    },
  });
  const bundle = await bundleGame(...FILES);
  const { addMotions, addTally, fastest, newMotions, newTally, turnsIn } = await import(bundle);
  const jobs = Array.from({ length: Number(values.seeds) }, (_, k) => k + Number(values.seed)).flatMap((seed) => values.who.split(',').map((who) => ({ who, seed, days: Number(values.days), preset: values.preset, exact: values.exact, hands: values.hands })));
  const results = [];
  const run = () => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { bundle } });
    const next = () => {
      const job = jobs.shift();
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a thread, not a window
      if (job) worker.postMessage(job);
      else void worker.terminate().then(done);
    };
    worker.on('message', (result) => {
      results.push(result);
      next();
    });
    worker.on('error', fail);
    next();
  });
  await Promise.all(Array.from({ length: Math.min(jobs.length, Number(values.threads)) }, run));

  if (values.hands) {
    const all = results.reduce((sum, { motions }) => addMotions(sum, motions), newMotions());
    console.table(Object.fromEntries(Object.entries(all).map(([what, motion]) => [what, {
      'hours': (motion.pictures / 108_000).toFixed(2), 'half of it, m/s': fastest(motion, 0.5).toFixed(2), '99 %': fastest(motion, 0.99).toFixed(2), '99.9 %': fastest(motion, 0.999).toFixed(2), 'most': motion.most.toFixed(2), 'turns back a minute': turnsIn(motion).toFixed(2),
    }])));
    process.exit(0);
  }

  const LONG = 0.3;
  const row = ({ hours, near, of }, kind = 'all') => {
    const { deep, clashes } = of[kind];
    const long = clashes.filter(({ seconds }) => seconds > LONG + 1e-6);
    return {
      'hours inside': hours.toFixed(2),
      'seconds near': Math.round(near),
      '> 2 cm, s': deep[0].toFixed(1),
      'share': `${((100 * deep[0]) / near).toFixed(2)} %`,
      '> 4 cm, s': deep[1].toFixed(1),
      'times': clashes.length,
      'longer than 0.3 s': long.length,
      'longest, s': Math.max(0, ...long.map(({ seconds }) => seconds)).toFixed(1),
      'deepest, cm': (100 * Math.max(0, ...clashes.map(({ deepest }) => deepest))).toFixed(1),
    };
  };
  const all = newTally();
  const table = {};
  for (const who of values.who.split(',')) {
    const mine = newTally();
    for (const { tally } of results.filter((one) => one.who === who)) addTally(mine, tally);
    table[who] = row(mine);
    addTally(all, mine);
  }
  table.all = row(all);
  for (const kind of ['bodies', 'limbs', 'things']) table[`all: ${kind}`] = row(all, kind);
  console.table(table);
  const pieces = Object.entries(all.pieces).toSorted(([, a], [, b]) => b[0] - a[0]).slice(0, 12);
  console.table(Object.fromEntries(pieces.map(([name, [first, second]]) => [name, { '> 2 cm, s': first.toFixed(1), '> 4 cm, s': second.toFixed(1) }])));
  const errors = results.flatMap(({ errors: some }) => some);
  if (errors.length > 0) {
    const off = errors.map(([, error]) => error).toSorted((a, b) => a - b);
    const at = (part) => `${(1000 * off[Math.floor(part * (off.length - 1))]).toFixed(1)} mm`;
    console.log(`the quick measure against the whole skin, ${off.length} pairs that touch: ${at(0)} at least, ${at(0.5)} in the middle, ${at(0.95)} for 95 of 100, ${at(1)} at most`);
  }
  for (const c of all.of[values.of].clashes.toSorted((a, b) => b.seconds * b.deepest - a.seconds * a.deepest).slice(0, Number(values.list))) {
    const clock = `${Math.floor(c.time / 3600)}:${String(Math.floor(c.time / 60) % 60).padStart(2, '0')}`;
    console.log(`${c.seconds.toFixed(1).padStart(5)} s ${(c.deepest * 100).toFixed(0).padStart(3)} cm, ${(c.apart * 100).toFixed(0)} cm apart  seed ${c.seed} day ${c.day} ${clock} tick ${c.tick} at ${c.at.x.toFixed(2)},${c.at.z.toFixed(2)}  ${c.pieces}  ${c.a} || ${c.b}`);
  }
  if (values.json) writeFileSync(values.json, JSON.stringify({ results: results.map(({ who, seed, tally }) => ({ who, seed, tally })) }));
}

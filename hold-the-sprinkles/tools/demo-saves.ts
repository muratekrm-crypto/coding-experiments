// Demo saves (D209): the reference player's house shift at fixed points of the
// game, written as the shift files the title screen's IMPORT reads, so that a
// demo can begin late in the shift instead of at its first minute. Each point
// is built by playing the reference policy from a fresh game (fixtures.ts), so
// the files follow every retune.
//
// Each is written twice: the shift as it is, and the same on the other plate
// (hold-the-sprinkles-bagel-*.json), which a player is only offered once a
// shift has ended (docs/DECISIONS.md, D564): the rules are the same on both.
// One more is a shift that has ended (hold-the-sprinkles-finished.json): its
// time card offers the Second Helping, where the bagel is ordered.
//
//   npm run demo:saves [-- out-dir]        (default: demo-saves/)

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RunLog } from '../src/app/runlog.ts';
import { RecordMaker, toFile } from '../src/app/save.ts';
import { PLATES } from '../src/content/plates.ts';
import { HOUSE_SEED } from '../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../src/sim/geom.ts';
import { createSim, generateWorld, neutralInput, refreshDerived, step } from '../src/sim/index.ts';
import { Bot } from './balance/bot.ts';
import { buildFixture, LAST_CAP_SECS, type Fixture, type FixtureName } from './balance/fixtures.ts';
import { MODELS } from './balance/models.ts';
import { settleTick } from './balance/sim-run.ts';

const out = process.argv[2] ?? 'demo-saves';
const POINTS: readonly FixtureName[] = ['30min', '2h', 'lastCall', 'last'];
/** How long after the bell the finished shift is saved: the plate has been taken and the receipt shown (game seconds). */
const AFTER_BELL_SECS = 60;

/** The reference player's shift to its end and a minute on. */
function playOut(): Fixture {
  const sim = createSim({ seed: HOUSE_SEED, world: generateWorld(HOUSE_SEED) });
  refreshDerived(sim);
  const bot = new Bot(sim, MODELS.steady, HOUSE_SEED);
  const s = sim.s;
  let input = neutralInput(s.p.yaw);
  while (s.endTick < 0 || s.tick < s.endTick + AFTER_BELL_SECS * 60) {
    if (s.endTick < 0 && s.tick >= LAST_CAP_SECS * 60) throw new Error(`the reference player had not rung the bell after ${LAST_CAP_SECS / 3600} h of game time`);
    input = bot.tick();
    step(sim, input);
    settleTick(sim, bot);
  }
  return { sim, input };
}

mkdirSync(out, { recursive: true });
for (const name of [...POINTS, 'finished'] as const) {
  const t0 = performance.now();
  const fx = name === 'finished' ? playOut() : buildFixture(name);
  const sim = fx.sim;
  // the catalog's tabs and the Locker have been seen, as they would have been by this point of a shift
  const extras = { yaw: fx.input.yaw, pitch: fx.input.aimPitch, ui: { seenLocker: true, visited: [] } };
  const files: string[] = [];
  for (const [plate, { id }] of PLATES.entries()) {
    // what a finished shift offers is the same after either plate: one is enough
    if (name === 'finished' && plate !== 0) continue;
    sim.s.plate = plate;
    const rec = await new RecordMaker().make({ sim, extras, log: new RunLog().toJSON() }, Date.now());
    const file = join(out, `hold-the-sprinkles-${plate === 0 ? '' : `${id}-`}${name}.json`);
    writeFileSync(file, toFile(rec));
    files.push(file);
  }
  const left = sim.s.remaining;
  const mins = Math.floor(sim.s.tick / 3600);
  console.log(`${files.join(', ')}: ${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}m into the shift, ${left.toLocaleString('en')} of ${TOTAL_SPRINKLES.toLocaleString('en')} left (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
}

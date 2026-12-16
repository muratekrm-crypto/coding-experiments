// Demo saves (D209): the reference player's house shift at fixed points of the
// game, written as the shift files the title screen's IMPORT reads, so that a
// demo can begin late in the shift instead of at its first minute. Each point
// is built by playing the reference policy from a fresh game (fixtures.ts), so
// the files follow every retune.
//
//   npm run demo:saves [-- out-dir]        (default: demo-saves/)

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RunLog } from '../src/app/runlog.ts';
import { RecordMaker, toFile } from '../src/app/save.ts';
import { TOTAL_SPRINKLES } from '../src/sim/geom.ts';
import { buildFixture, type FixtureName } from './balance/fixtures.ts';

const out = process.argv[2] ?? 'demo-saves';
const POINTS: readonly FixtureName[] = ['30min', '2h', 'lastCall', 'last'];

mkdirSync(out, { recursive: true });
for (const name of POINTS) {
  const t0 = performance.now();
  const fx = buildFixture(name);
  const sim = fx.sim;
  // the catalog's tabs and the Locker have been seen, as they would have been by this point of a shift
  const extras = { yaw: fx.input.yaw, pitch: fx.input.aimPitch, ui: { seenLocker: true, visited: [] } };
  const rec = await new RecordMaker().make({ sim, extras, log: new RunLog().toJSON() }, Date.now());
  const file = join(out, `hold-the-sprinkles-${name}.json`);
  writeFileSync(file, toFile(rec));
  const left = sim.s.remaining;
  const mins = Math.floor(sim.s.tick / 3600);
  console.log(`${file}: ${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}m into the shift, ${left.toLocaleString('en')} of ${TOTAL_SPRINKLES.toLocaleString('en')} left (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
}

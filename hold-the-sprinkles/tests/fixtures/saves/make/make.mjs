// Remakes the saves in tests/fixtures/saves/ from the builds that wrote them.
// For each build below it takes that commit's own sources out of git (git
// archive, into a scratch folder: never the working tree), runs one of the two
// writers here against them with plain Node, and keeps what that build stored
// in IndexedDB and what it exported, compressed (brotli).
//
//   node tests/fixtures/saves/make/make.mjs <scratch dir> [fixture name...]
//
// Run from hold-the-sprinkles/. Needs the commits (a full clone, not a shallow one).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';

const HOUSE = 0x7ab1e7;
const early = { name: 'early', slot: 1, until: 300 };
const hour = { name: 'hour', slot: 2, until: 3600 };
/** Each earlier format and schema, from the last commit that wrote it (and the build of today). */
export const BUILDS = [
  { name: 'format1', commit: 'a6a83baf', writer: 'legacy', plan: { seed: HOUSE, saves: [60, 120, 180] } },
  { name: 'schema2-single', commit: 'bd8fe454', writer: 'legacy', plan: { seed: HOUSE, saves: [120, 600, 900] } },
  { name: 'schema2', commit: '58b413e0', writer: 'slots', plan: { seed: HOUSE, points: [early, hour, { name: 'late', slot: 3, until: 3 * 3600 }] } },
  { name: 'schema3', commit: '247850b1', writer: 'slots', plan: { seed: HOUSE, points: [early, hour, { name: 'late', slot: 3, until: 3 * 3600 }] } },
  { name: 'schema4', commit: 'cf578eaf', writer: 'slots', plan: { seed: HOUSE, points: [early, hour, { name: 'last', slot: 3, until: 'last' }] } },
  { name: 'schema5', commit: 'b880c379', writer: 'slots', plan: { seed: HOUSE, points: [early, hour, { name: 'bell', slot: 3, until: 'bell' }] } },
  { name: 'schema6', commit: '82cffd1a', writer: 'slots', plan: { seed: HOUSE, points: [early, hour, { name: 'bell', slot: 3, until: 'bell' }] } },
  { name: 'schema7', commit: '2af40b25', writer: 'slots', plan: { seed: HOUSE, points: [early, hour, { name: 'bell', slot: 3, until: 'bell' }] } },
  { name: 'schema8', commit: '3303a3c4', writer: 'slots', plan: { seed: HOUSE, points: [early, hour, { name: 'bell', slot: 3, until: 'bell' }] } },
  { name: 'schema9', commit: '3fcafc48', writer: 'slots', plan: { seed: HOUSE, points: [early, hour, { name: 'bell', slot: 3, until: 'bell' }] } },
  { name: 'schema10', commit: 'a2e1a907', writer: 'slots', plan: { seed: HOUSE, points: [early, hour, { name: 'bell', slot: 3, until: 'bell' }] } },
  { name: 'schema11', commit: 'a1bcd786', writer: 'slots', plan: { seed: HOUSE, points: [early, hour, { name: 'bell', slot: 3, until: 'bell' }] } },
];

const here = resolve(import.meta.dirname);
const project = resolve(here, '../../../..');
const fixtures = resolve(here, '..');
const scratch = resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('usage: node tests/fixtures/saves/make/make.mjs <scratch dir> [name...]');
const only = process.argv.slice(3);
for (const b of BUILDS) {
  if (only.length && !only.includes(b.name)) continue;
  const src = join(scratch, 'src', b.commit);
  if (!existsSync(join(src, 'hold-the-sprinkles'))) {
    mkdirSync(src, { recursive: true });
    const tar = execFileSync('git', ['-C', project, 'archive', b.commit, '--', 'src', 'tools', 'tests/rules', 'package.json'], { maxBuffer: 1 << 28 });
    mkdirSync(join(src, 'hold-the-sprinkles'), { recursive: true });
    execFileSync('tar', ['-x', '-C', join(src, 'hold-the-sprinkles')], { input: tar });
  }
  const out = join(scratch, 'out', b.name);
  rmSync(out, { recursive: true, force: true });
  const t0 = performance.now();
  execFileSync('node', [join(here, `write-${b.writer}.mjs`), join(src, 'hold-the-sprinkles'), out, JSON.stringify(b.plan)], { stdio: ['ignore', 'inherit', 'inherit'] });
  const dest = join(fixtures, b.name);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const f of readdirSync(out)) {
    if (f === 'points.json') writeFileSync(join(dest, f), readFileSync(join(out, f)));
    // brotli with a 16 MB window: the copies of a save in one slot are mostly the same bytes
    else writeFileSync(join(dest, `${f}.br`), brotliCompressSync(readFileSync(join(out, f)), { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 24 } }));
  }
  console.log(`${b.name} (${b.commit}): ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}

/**
 * Stores a save of this build for all later ones to open:
 *
 *   node tests/golden/make.mjs              tests/golden/<version>-<date>.save
 *   node tests/golden/make.mjs 2027-01-04   with this date
 *
 * To be run for every published build, and committed with it. A golden save is never changed and never removed.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/lib/paths.mjs';
import { importGame } from '../../tools/lib/sim.mjs';

const [date = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error(`"${date}" is no date like 2027-01-04`);

const { playGoldenShop, encode, factsOf } = await importGame('tests/golden/play.ts', 'src/save/codec.ts', 'src/save/header.ts');
const { state } = playGoldenShop();
const at = Date.parse(date);
const header = { ...factsOf(state), shop: 'golden', name: 'Golden shop', begun: at, at, count: 1, why: 'asked', picture: null };
const file = join(ROOT, 'tests/golden', `${state.version}-${date}.save`);
// 'wx': one that is there already stays as it is.
writeFileSync(file, `${await encode(header, JSON.stringify(state))}\n`, { flag: 'wx' });
console.log(file);

/**
 * Keeps a save of today's version for the tests of tomorrow. Run it right before raising `VERSION`:
 *     node tests/save/keep.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { VERSION } from '../../src/sim/index.ts';
import { drop, midBolt } from './garage.ts';

const file = new URL(`old/v${VERSION}.txt`, import.meta.url);
if (existsSync(file)) throw new Error(`There is one of version ${VERSION} already, and old saves are never made anew`);
const garage = midBolt(drop());
const written = await garage.saves.export('now');
if (!written.ok) throw new Error(written.notice.text);
writeFileSync(file, `${written.text}\n`);
console.log(`${file.pathname}: ${written.text.length} letters`);

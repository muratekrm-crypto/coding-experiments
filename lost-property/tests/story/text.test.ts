import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const root = path.resolve(import.meta.dirname, '../..');
const play = (...args: string[]): string => execFileSync(process.execPath, ['tools/text.mjs', '--book', 'sample', ...args], { cwd: root, encoding: 'utf8', input: '' });

test('a case can be solved in the terminal, from what is written there', () => {
  const out = play('--do', 'tests/story/play/coat.txt');
  assert.match(out, /GROUNDS GOOD\. VERDICT ODD\./);
  assert.match(out, /TRIPP IS WITH A T\./);
  assert.match(out, /S3 A\. Nunn: filed released/);
  assert.doesNotMatch(out, /\[[a-z\d]+\.[a-z.]+\]|undefined|nothing: /, 'no missing text, nothing that did not work');
  for (const id of ['coat.left-worn', 'tripp.fingers', 't01.', 'find.beater']) assert.ok(!out.includes(id), `${id} gives something away`);
});

test('it starts anywhere, plays by itself, and keeps a save', () => {
  assert.match(play('--case', 't02', '--how', 'wrong', '--tidy'), /the end/);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'story-')), 'save.json');
  play('--save', file, '--do', 'tests/story/play/coat.txt');
  assert.match(play('--save', file), /At the hatch|Somebody is waiting/);
  fs.writeFileSync(file, '{}');
  assert.equal(spawnSync(process.execPath, ['tools/text.mjs', '--book', 'sample', '--save', file], { cwd: root }).status, 1);
  fs.rmSync(path.dirname(file), { recursive: true });
});

test('spots inside a printed or written text can be pointed at', async () => {
  const { Index } = await import('../../src/story/book.ts'), { makeStrings } = await import('../../src/core/strings.ts'), { sample } = await import('../../src/story/sample/index.ts');
  const { unmarked } = await import('../../src/story/look.ts');
  const words = { 't01.bill': { p9: 'Two of the {soup|brown soup}, {old~|one} two _spoons_.' } };
  const both = makeStrings({ ...Object.fromEntries(sample.strings.keys().map(k => [k, sample.strings.list(k)])), ...words } as never);
  const ix = new Index({ ...sample, strings: both });
  assert.ok(ix.regions.get('t01.bill')?.includes('soup') && ix.regions.get('t01.bill')?.includes('old') && ix.regions.get('t01.bill')?.includes('p9'));
  assert.equal(ix.inner.get('t01.bill.soup'), 'brown soup');
  assert.equal(unmarked('Two of the {soup|brown soup}, {old~|one} two _spoons_.'), 'Two of the brown soup, one two spoons.');
});

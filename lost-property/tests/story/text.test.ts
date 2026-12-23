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

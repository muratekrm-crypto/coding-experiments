/** A round for strangers: two commands deal it and read it, and nobody who plays gets the truth with it. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = mkdtempSync(join(tmpdir(), 'round-'));
after(() => rmSync(root, { recursive: true, force: true }));
const round = fileURLToPath(new URL('../../tools/shop/round.ts', import.meta.url));
const node = (...args: string[]): string => execFileSync(process.execPath, args, { cwd: root, encoding: 'utf8' });

test('dealt, played far from the project, and read', () => {
  const out = join(root, 'cars');
  node(round, '--players', '2', '--jobs', '2', '--seed', '4', '--out', out);
  const play = join(out, 'play');
  assert.deepEqual(readdirSync(join(play, '1')).sort(), ['README.txt', 'car-1.game', 'car-2.game']);
  const told = execFileSync(process.execPath, ['shop.mjs', '1/car-1.game', 'start the engine; listen'], { cwd: play, encoding: 'utf8' });
  assert.match(told, /engine/);
  const read = node(round, 'read', out);
  assert.match(read, /Player 1, car-1/);
  assert.match(read, /Player 2, car-2/);
  assert.match(readFileSync(join(out, 'truth', '1-car-1.txt'), 'utf8'), /start the engine; listen/);
});

test('a week for each, with nothing true in the folder for whoever plays', () => {
  const out = join(root, 'weeks');
  node(round, '--players', '1', '--weeks', '--seed', '4', '--out', out);
  const play = join(out, 'play', '1');
  assert.match(readFileSync(join(play, 'README.txt'), 'utf8'), /Monday 26 September/);
  assert.deepEqual(readdirSync(play).sort(), ['README.txt', 'week.game']);
  assert.ok(!existsSync(join(out, 'play', 'truth')));
  assert.match(node(round, 'read', out), /Player 1, week/);
});

/** What can be read, how long it moves, and what it weighs. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { contrast, hex, ink, INKS, mix, stock, STOCKS, tapeOf, TAPES } from '../../src/ui/look/colours.ts';
import type { Ink, Stock } from '../../src/ui/look/colours.ts';
import { inNotes } from '../../src/ui/look/money.ts';
import { drops, lands, leaves, LONGEST, Motion, steady } from '../../src/ui/motion.ts';

const root = new URL('../..', import.meta.url).pathname;
const files = (folder: string): string[] => readdirSync(root + folder, { recursive: true, encoding: 'utf8' }).filter((name) => /\.\w+$/.test(name)).map((name) => `${folder}/${name}`);

test('everything written can be read on the paper it is written on', () => {
  const pairs: Record<Stock, Ink[]> = {
    till: ['ink', 'stamp', 'second'], form: ['ink', 'carbon', 'second', 'pencil', 'mark'], copy: ['ink', 'pencil', 'carbon'],
    cardboard: ['marker'], manila: ['pencil', 'ink'], exercise: ['pencil', 'ink', 'mark'], slate: ['chalk'],
  };
  for (const paper of Object.keys(STOCKS) as Stock[]) {
    for (const with_ of pairs[paper]) assert.ok(contrast(stock(paper), ink(with_)) >= 4.5, `${INKS[with_]} on ${STOCKS[paper]}: ${contrast(stock(paper), ink(with_)).toFixed(2)}`);
  }
  // The chalk on the lightest slat of the shutter.
  assert.ok(contrast(mix(hex('sanayi_blue'), hex('soot'), 0.5), ink('chalk')) >= 4.5);
});

test('white letters can be read on every tape', () => {
  const people = ['sabri', 'melek', 'zeyno', 'cengiz', 'seref', 'nurten', 'riza', 'hayri', 'fikret', 'bayram', 'perihan', 'rustu', 'gulizar', 'anahit'];
  for (const colour of [...TAPES.map(hex), ...people.map(tapeOf), tapeOf('somebody new')]) assert.ok(contrast(colour, hex('white')) >= 4.5, `${colour}: ${contrast(colour, hex('white')).toFixed(2)}`);
});

test('nothing on paper takes longer than it may', () => {
  for (const file of files('src/ui').filter((name) => name.endsWith('.ts'))) {
    const text = readFileSync(root + file, 'utf8');
    for (const [, name, ms] of text.matchAll(/motion\.run\([^;]*?, '([\w ]+)', (\d+),/g)) {
      // A sign on a string goes on swinging while everything on the screen can be used already.
      // The shutter of the title is pushed up once, after loading, and all that is on it answers from the first frame.
      assert.ok(name === 'swing' || name === 'opening' || Number(ms) <= LONGEST, `${file}: ${name}, ${ms} ms`);
    }
  }
  assert.doesNotMatch(readFileSync(`${root}src/ui/ui.css`, 'utf8'), /transition|animation|@keyframes/, 'time belongs to the loop');
});

test('movements end where they should, replace each other and can be left out', () => {
  for (const ease of [lands, drops, leaves, steady]) assert.ok(Math.abs(ease(1) - 1) < 1e-9);
  const motion = new Motion();
  const thing = {};
  const seen: number[] = [];
  let ends = 0;
  motion.run(thing, 'pose', 100, steady, (t) => seen.push(t), () => ends++);
  motion.frame(0.05);
  motion.run(thing, 'pose', 100, steady, (t) => seen.push(t), () => ends++);
  assert.equal(ends, 1, 'whoever waited for the first one is told');
  motion.frame(0.2);
  assert.equal(seen.at(-1), 1);
  assert.equal(ends, 2);
  assert.equal(motion.busy, false);
  motion.calm = true;
  motion.run(thing, 'pose', 100, steady, (t) => seen.push(t), () => ends++);
  assert.deepEqual([seen.at(-1), ends, motion.busy], [1, 3, false]);
});

test('no app in disguise: no round corners, no blur behind, no system fonts for words', () => {
  const css = readFileSync(`${root}src/ui/ui.css`, 'utf8');
  assert.doesNotMatch(css, /backdrop-filter|system-ui|\bArial\b|Helvetica/);
  for (const [, much] of css.matchAll(/border-radius: ([^;]+);/g)) assert.match(much!, /^(?:50%|0)$/, 'only what is round in the world, like a hole or a needle');
  for (const file of [...files('src/ui'), 'src/content/ui.ts']) assert.doesNotMatch(readFileSync(root + file, 'utf8'), /\p{Extended_Pictographic}/u, file);
});

test('letters and style weigh less than half of what the interface may, and every font has its licence', () => {
  const fonts = files('public/assets/fonts');
  const weigh = (list: string[]) => list.reduce((sum, name) => sum + statSync(root + name).size, 0);
  assert.ok(weigh([...fonts, 'src/ui/ui.css']) < 200_000, 'the other half of the 400 kB is for code');
  const credits = readFileSync(`${root}docs/credits.md`, 'utf8');
  const loaded = readFileSync(`${root}src/ui/look/fonts.ts`, 'utf8');
  for (const font of fonts.filter((name) => name.endsWith('.woff2'))) {
    const name = font.split('/').at(-1)!.replace('.woff2', '');
    assert.ok(loaded.includes(`'${name}'`), `${name} is shipped but never loaded`);
    assert.ok(credits.includes(name.replace(/-\d+$/, '')), `${name} is in the credits`);
    assert.ok(fonts.some((other) => other.endsWith('.txt') && other.includes(name.replace(/-\d+$/, ''))), `${name} has its licence beside it`);
  }
});

test('what somebody doesn’t want to wait for is there at once, with everything that comes of it', () => {
  const motion = new Motion();
  const [one, other] = [{}, {}];
  const seen: Record<string, number> = {};
  const ended: string[] = [];
  motion.run(one, 'line', 5000, steady, (t) => { seen.line = t; }, () => {
    ended.push('line');
    motion.run(one, 'scrap', 180, steady, (t) => { seen.scrap = t; }, () => ended.push('scrap'));
  });
  motion.run(other, 'line', 5000, steady, (t) => { seen.other = t; });
  motion.frame(0.1);
  motion.finish(one);
  assert.equal(seen.line, 1);
  assert.deepEqual(ended[0], 'line');
  assert.ok(seen.other! < 0.1, 'everything else goes on as it did');
  motion.frame(0.2);
  assert.deepEqual(ended, ['line', 'scrap']);
});

test('a sum is paid in notes people have in their pockets, and in as few as make it up', () => {
  for (let sum = 5; sum <= 400; sum += 5) {
    const notes = inNotes(sum);
    assert.equal(notes.reduce((all, { worth }) => all + worth, 0), sum);
    assert.ok(notes.filter(({ worth }) => worth < 50).length <= 4, `${sum}: ${notes.map(({ worth }) => worth).join(' ')}`);
  }
  assert.deepEqual(inNotes(0), []);
});

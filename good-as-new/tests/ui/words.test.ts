/** Every word stands in one file, is used, and there is one for everything that needs one. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as words from '../../src/content/ui.ts';
import { ACTION_NAMES } from '../../src/input/actions.ts';
import { DEFAULT_SETTINGS } from '../../src/input/settings.ts';
import { nextPrice } from '../../src/ui/papers/price.ts';
import { trace } from '../../src/ui/screens/loading.ts';
import { DEFAULTS, RANGES, paperHow, readGameSettings } from '../../src/ui/settings.ts';

const root = new URL('../..', import.meta.url).pathname;
const read = (folder: string) => readdirSync(root + folder, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts')).map((name) => [name, readFileSync(`${root}${folder}/${name}`, 'utf8')] as const);

test('every action and every setting has a name', () => {
  assert.deepEqual(Object.keys(words.ACTIONS).sort(), [...ACTION_NAMES].sort());
  const rows = new Set(Object.keys(words.SETTINGS.rows));
  for (const name of [...Object.keys(DEFAULTS), ...Object.keys(DEFAULT_SETTINGS)]) assert.ok(rows.delete(name), name);
  assert.deepEqual([...rows], ['fullscreen'], 'the browser keeps that one');
});

test('no sentence is written anywhere else in the interface', () => {
  for (const [name, text] of read('src/ui')) {
    const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\bconsole\.\w+\([^)]*\)|new Error\([^)]*\)/g, '');
    // Two words with a capital in front, or a full stop at the end: that is language.
    for (const [found] of code.matchAll(/'[A-Z][a-z’]+ [a-z’]+[^']*'|'[^']* [a-z’]+[.?!]'/g)) assert.fail(`${name}: ${found}`);
  }
});

test('no word is kept that nobody shows', () => {
  const used = [...read('src/ui'), ...read('src/bench/ui'), ...read('src/app'), ['ui.ts', readFileSync(`${root}src/bench/ui.ts`, 'utf8')] as const].map(([, text]) => text).join('\n');
  for (const [name, group] of Object.entries(words)) {
    assert.match(used, new RegExp(`\\b${name}\\b`), name);
    if (typeof group !== 'object' || Array.isArray(group) || ['KEYS', 'ACTIONS', 'SAVING', 'HINTS'].includes(name)) continue;
    for (const key of Object.keys(group)) assert.match(used, new RegExp(`\\b${key}\\b`), `${name}.${key}`);
  }
});

test('settings from anywhere make sense afterwards', () => {
  assert.deepEqual(readGameSettings(null), DEFAULTS);
  assert.deepEqual(readGameSettings('{'), DEFAULTS);
  const read = readGameSettings({ quality: 'best', master: 7, music: NaN, brightness: 0, subtitles: 'no', calm: true, paperSize: 2.4, from: 'elsewhere' });
  assert.deepEqual(read, { ...DEFAULTS, master: 1, brightness: RANGES.brightness[0], calm: true, paperSize: 2 });
  assert.equal(readGameSettings({}, { ...DEFAULTS, calm: true }).calm, true, 'what the computer wants, as long as nobody says otherwise');
  assert.equal(readGameSettings({ calm: false }, { ...DEFAULTS, calm: true }).calm, false);
});

test('sounds as paper: close by unless somebody says otherwise, and that is kept', () => {
  assert.deepEqual(paperHow(DEFAULTS), { when: 'near', larger: false });
  for (const soundPaper of ['off', 'near', 'always'] as const) {
    const kept = readGameSettings(JSON.parse(JSON.stringify({ ...DEFAULTS, soundPaper, soundPaperLarge: true })));
    assert.deepEqual(paperHow(kept), { when: soundPaper, larger: true });
  }
  for (const soundPaper of ['sometimes', '', true, 1, null]) assert.equal(readGameSettings({ soundPaper, soundPaperLarge: 'yes' }).soundPaper, 'near');
  assert.equal(readGameSettings({ soundPaperLarge: 'yes' }).soundPaperLarge, false);
});

test('prices go up and down in numbers somebody would say', () => {
  const up = [0];
  while (up.at(-1)! < 6000) up.push(nextPrice(up.at(-1)!, 1));
  const down = [up.at(-1)!];
  while (down.at(-1)! > 0) down.push(nextPrice(down.at(-1)!, -1));
  assert.deepEqual(down.reverse(), up, 'the same way back');
  assert.equal(nextPrice(137, 1), 140);
  assert.equal(nextPrice(137, -1), 130);
  assert.equal(nextPrice(0, -1), 0);
});

test('numbers, hours and days are written as on the street', () => {
  assert.equal(words.lira(124350), '124,350\u00a0lira', 'the word never stands alone on a line');
  assert.equal(words.moment({ day: 6, minute: 580 }), 'Day\u00a06, 9:40');
  assert.equal(words.hour(545), '9:05');
});

test('the needle stays on its strip', () => {
  for (let x = 0; x <= 1; x += 0.0007) assert.ok(Math.abs(trace(x)) < 1.15, `${x}: ${trace(x)}`);
});

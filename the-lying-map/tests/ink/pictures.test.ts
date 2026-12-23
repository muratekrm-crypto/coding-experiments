import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstSet, groups, Pen, pictureNames, pictures, type PictureName } from '../../src/ink/index.ts';
import { flat, notebook } from './paper.ts';

const PROMISED: PictureName[] = [
  'oak', 'poplar', 'spreading', 'orchard', 'willow', 'spruce', 'pine', 'larch', 'bush', 'hedge', 'reeds', 'tuft1', 'tuft2', 'tuft3', 'tuft4', 'tuft5',
  'daisy', 'buttercup', 'harebell', 'parsley', 'stones', 'log', 'mushrooms', 'treeBare', 'treeSnow', 'spruceSnow', 'tuftSnow',
  'cottageThatch', 'cottageStone', 'cottageWash', 'mill', 'millWheel', 'chapel', 'bridge', 'stile', 'haystack', 'gate', 'jetty', 'signpost', 'waymark',
  'letterbox', 'letterboxUp', 'spring', 'hills1', 'treeline', 'cloud1', 'birds', 'pen', 'penTurned', 'inkwell0', 'inkwell4', 'drop', 'dropEmpty',
  'crumb', 'crumbEmpty', 'pin', 'slip', 'envelope', 'postmark', 'seal', 'back', 'again', 'help', 'settings', 'soundOn', 'soundOff', 'full', 'close', 'next', 'map',
];

test('every promised picture exists and is in the first set', () => {
  const set = new Set(firstSet().map((w) => w.name));
  for (const name of PROMISED) assert.ok(name in pictures, name);
  for (const name of pictureNames) assert.ok(set.has(name), name);
});

test('every picture fills its box and stays inside, whatever the seed and the size', () => {
  const faults: string[] = [];
  for (const name of pictureNames) {
    const { box, draw } = pictures[name];
    const [left, top, right, bottom] = box;
    let used = 0;
    for (const [scale, seeds] of [[40, 3], [170, 4], [340, 1]]) {
      for (let seed = 1; seed <= seeds; seed++) {
        const pen = new Pen(notebook().ctx, flat(), { scale, seed: seed * 7919 + scale, frame: seed % 3 });
        draw(pen);
        const { touched: t, k } = pen;
        // One pixel all round is left free on the sheet.
        const over = Math.max(left * k - t.left, top * k - t.top, t.right - right * k, t.bottom - bottom * k);
        if (over > 1) faults.push(`${name} at ${scale}, seed ${seed}: ${(over / k).toFixed(1)} units too large for its box`);
        used = Math.max(used, ((t.right - t.left) * (t.bottom - t.top)) / (k * k * (right - left) * (bottom - top)));
      }
    }
    // The marks share one box, so that they can stand in line.
    if (used < 0.5 && !(name in groups.marks)) faults.push(`${name} uses ${Math.round(used * 100)} % of its box`);
  }
  assert.deepEqual(faults, []);
});

test('named spots lie inside the box', () => {
  for (const name of pictureNames) {
    const { box, spots = {} } = pictures[name];
    for (const [spot, [x, y]] of Object.entries(spots)) assert.ok(x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3], `${name}.${spot}`);
  }
});

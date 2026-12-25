/** Everything the story asks for can be done by a body, everywhere it is asked for. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTS } from '../../src/content/story/acts.ts';
import { slice } from '../../src/content/story/index.ts';
import { parked, played, uses } from './uses.ts';

/** Seconds that somebody may be on his way, and at it, for one thing. */
const LONGEST = 45;

test('every act is done, wherever the story wants it, and none takes for ever', async () => {
  const bare = await parked();
  const wrong: string[] = [];
  for (const use of uses()) {
    const one = played(bare, use, () => {}, LONGEST);
    if (one === null) wrong.push(`${use.does} @${use.at}: isn't done after ${LONGEST} s`);
    // Somebody who only stands there needs no movement for it.
    else if (one.clips.length === 0 && !['stands', 'goes', 'sits', 'talks', 'leans', 'handshake', 'dress', 'laughs', 'cries'].includes(ACTS[use.does].like)) wrong.push(`${use.does} @${use.at}: nobody moves`);
  }
  assert.deepEqual(wrong, []);
});

test('nobody is sent to where a car drives in', () => {
  const words = JSON.stringify(slice);
  for (const spot of ['kerb', 'apron']) assert.ok(!words.includes(`"at":"${spot}"`), `somebody has to stand at ${spot}`);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game, play, STAMPS, WHOLE, type StampId } from '../../src/core/index.ts';
import { Human } from './human.ts';
import { BOTS } from './roster.ts';

/** No bot does what most of these ask for, and a few are not won in every game. How is in `src/core/album.test.ts`. */
const BY_HAND: readonly StampId[] = ['nobody', 'cat', 'pigeons', 'not-you', 'window', 'relief', 'domino', 'popcorn', 'shelf', 'tube', 'lost', 'wakes', 'yoyo', 'rug', 'gently', 'quiet', 'crest', 'shift', 'approved', 'lag', 'boing', 'cord', 'after-you', 'cold-feet', 'gently'];

test('a whole story of the average player: two thirds of the stamps come by themselves, each once, spread over all of it; the others are for whoever is curious', () => {
  const game = Game.start(1, WHOLE);
  const told: string[] = [];
  game.events.on('stamp', (e) => void told.push(e.id));
  const played = play(game, new Human('average', BOTS['average']!, 1), { until: (g) => g.city?.stage === 'over', most: 5 * 3600, dt: 1 / 40 });
  assert.ok(played.done);
  assert.equal(new Set(told).size, told.length);
  assert.deepEqual(told, Object.keys(game.state.album.won));
  assert.ok(told.length >= 32 && told.length <= 40, `${told.length}`);
  assert.deepEqual(STAMPS.map((s) => s.id).filter((id) => !told.includes(id) && !BY_HAND.includes(id)), [], 'neither a bot nor a test has won it');
  // Never very long without one.
  const at = Object.values(game.state.album.won);
  const gaps = at.map((t, i) => t - (at[i - 1] ?? 0));
  assert.ok(Math.max(...gaps) < 34 * 60, `${Math.max(...gaps) / 60} minutes`);
});

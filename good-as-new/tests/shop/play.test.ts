/** Each fault from the first noise to the last word, by typing alone: once well, once badly. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shop } from '../../tools/shop/shop.ts';
import { reveal } from '../../tools/shop/reveal.ts';
import { PLAYS } from './causes.ts';
import { play } from './mechanic.ts';

/** Whoever drives all day has something else before long, so those who are to be content drive little. */
const deal = (cause: string, seed: number, who = seed === 21 ? 'onur' : 'hayri') => new Shop({ seed, cause, who });

for (const [cause, { well, badly }] of Object.entries(PLAYS)) {
  test(`${cause}: found by ear, hand and lamp, mended, and it holds`, () => {
    for (const seed of [21, 22]) {
      const { shop, text, problems, job } = play(deal(cause, seed), well);
      assert.equal(problems.length, 0, problems.join('\n\n'));
      assert.equal(job.stage, 'done', text);
      // Somebody else's bottle costs nothing.
      assert.ok(job.paid > 0 || job.claim?.action === 'nothing', text);
      const later = shop.do('days 12');
      assert.match(later, /nobody|Nobody/, `${text}\n\n${later}`);
      assert.equal(job.outcome, 'held');
    }
  });

  test(`${cause}: botched, called as good as new, and it comes out`, () => {
    const { shop, text, problems, job } = play(deal(cause, 22, 'fikret'), badly);
    assert.equal(problems.length, 0, problems.join('\n\n'));
    // Either it can still be heard, and nobody takes the key. Or it can't, and then the road tells.
    if (job.stage === 'work') assert.match(text, /key stays|Nobody reaches for the key/);
    else {
      assert.match(shop.do('days 30'), /\n[^\n]+: "/, 'somebody comes back and says something');
      assert.match(job.outcome, /failed|found out/);
    }
  });
}

test('whoever lets others play is told what it was, and what would have told', () => {
  const { shop } = play(deal('tappet_loose', 21), PLAYS['tappet_loose']!.well);
  const told = reveal(shop);
  assert.match(told, /: tappet_loose/);
  assert.match(told, /Agreed: \d+\. Paid: \d+/);
  assert.match(told, /part\.adjust tappet_\d/);
  assert.match(told, /Not manifold_leak\? Tested what tells: .*feeler gauge.*Would also have told: .*(wait until warm|manifold gasket)/);
});

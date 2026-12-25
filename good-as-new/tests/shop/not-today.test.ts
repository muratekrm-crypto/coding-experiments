/** "Can you leave it till tomorrow?" and "I couldn't find it", the ways somebody would type them. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shop } from '../../tools/shop/shop.ts';

/** The first car of the first morning stands over the pit. */
const morning = () => new Shop({ seed: 1, week: true });
const stays = (shop: Shop) => shop.bench.game.state.days.callers.find(({ stage }) => stage === 'in')?.stays;

test('whoever is in hand can be asked for the night, and a car that stays is there in the morning', () => {
  for (const line of ['Can you leave it till tomorrow?', 'tell him this will take longer, can you leave it till tomorrow?', 'ask Hayri to leave it here overnight', 'leave it here overnight']) {
    const shop = morning();
    if (line === 'leave it here overnight') shop.bench.game.state.people['hayri']!.word = 0.9;
    const told = shop.do(line);
    assert.match(told, /Can it stay here overnight\?/, line);
    if (stays(shop) !== true) continue;
    shop.do('close up');
    const evening = shop.do('close up');
    assert.match(evening, /stays here for the night/);
    shop.do('open the shutter');
    assert.equal(shop.bench.job?.who, 'hayri');
  }
});

test('“I couldn’t find it” first asks for time, and then gives the car back for nothing', () => {
  const shop = morning();
  assert.match(shop.do("I couldn't find it"), /I don't know yet/);
  assert.match(shop.do("tell him I couldn't find it"), /I couldn't find it\. No charge\./);
  assert.equal(shop.bench.game.state.jobs[0]!.unfound, true);
  assert.match(morning().do("give it back and say I couldn't find it"), /I couldn't find it\. No charge\./);
});

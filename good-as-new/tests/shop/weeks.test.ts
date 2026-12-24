/** Living by the calendar, by typing: the shutter, the gate, the tin, and three weeks in ten lines. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { reveal } from '../../tools/shop/reveal.ts';
import { Shop } from '../../tools/shop/shop.ts';
import { live, TEMPERS } from './weeks.ts';

/** On a Monday at noon, with one car over the pit and somebody else at the gate. */
const noon = (() => {
  const shop = new Shop({ seed: 5, week: true });
  shop.do('wait 230 minutes');
  return shop.save();
})();
const typing = (...lines: string[]): { shop: Shop; told: string } => {
  const shop = Shop.load(noon);
  return { shop, told: lines.map((line) => shop.do(line)).at(-1)! };
};

test('it begins with the shutter, and with somebody who has a noise', () => {
  const { opening, bench } = new Shop({ seed: 5, week: true });
  assert.match(opening, /Sabri Usta/);
  assert.match(opening, /Monday 26 September/);
  assert.match(opening, /shutter/i);
  assert.match(opening, /Hayri Bey, who taught geography/);
  assert.equal(bench.job?.who, 'hayri');
});

test('whoever comes while you are busy is seen, and gets an answer', () => {
  assert.match(typing('who is waiting').told, /Bayram stands at the gate.*Hayri Bey's car/s);
  assert.match(typing('one moment', 'who is waiting').told, /Bayram sits on a stool/);
  assert.match(typing('give Bayram some tea', 'who is waiting').told, /with a glass of tea/);
  for (const line of ['turn round', 'go to Bayram', 'next', 'say hello', 'ask Bayram what is wrong']) {
    const { shop, told } = typing(line);
    assert.equal(shop.bench.job?.who, 'bayram', line);
    assert.match(told, /Hayri Bey's car stays where it is/, line);
  }
  const { shop, told } = typing('ask Bayram to come back tomorrow');
  assert.match(told, /Tomorrow/);
  assert.equal(shop.week!.waiting.length, 0);
  assert.equal(shop.bench.job?.who, 'hayri');
});

test('of two cars you work on the one you stand at', () => {
  const { shop } = typing('turn round', 'undo the horn bolt', "back to Hayri's car");
  assert.equal(shop.bench.job?.who, 'hayri');
  const { cars, jobs } = shop.bench.game.state;
  const [his, theirs] = ['hayri', 'bayram'].map((who) => cars[jobs.find((one) => one.who === who)!.car]!);
  assert.ok(his!.bolts['horn_bolt']!.turn > 0.9);
  assert.equal(theirs!.bolts['horn_bolt']!.turn, 0);
  assert.equal(his!.live.awake, true);
  assert.equal(theirs!.live.awake, false);
  assert.match(shop.do('the other car'), /Bayram's car/);
  // Once one is gone you stand at the other.
  shop.do('tighten the horn bolt');
  assert.match(shop.do('send them home'), /Hayri Bey's car/);
});

test('nobody closes by accident, and nobody is kept from it', () => {
  const { shop, told } = typing('good night');
  assert.match(told, /Bayram is still waiting.*12:15/s);
  const shut = shop.do('good night');
  assert.match(shut, /You count the tin.*120 lira/s);
  assert.match(shut, /shutter is down/);
  assert.match(shop.do('look at the horn'), /shutter/);
  assert.match(shop.do('next'), /Tuesday 27 September/);
});

test('money: what is in the tin, and what is owed', () => {
  assert.match(typing("what's in the tin").told, /120 lira/);
  assert.match(typing('what do I owe').told, /nothing today.*130.*2500/s);
  assert.match(typing('pay the rent').told, /Saturdays/);
});

for (const [name, temper] of Object.entries(TEMPERS)) {
  test(`a week and the weeks after it, ${name}`, () => {
    const { shop, text, stuck, tin } = live(temper, 5, 6);
    assert.deepEqual(stuck, []);
    assert.equal(tin.length, 6);
    assert.ok(tin.every((left) => left >= 0), tin.join());
    assert.equal(text.match(/You count the tin/g)?.length, 6);
    assert.match(text, /Saturday 1 October/);
    assert.match(text, /for the rent/);
    // Three weeks in ten lines, with the morning after them.
    const weeks = text.slice(text.indexOf('weeks go by'), text.indexOf('Monday 24 October'));
    assert.ok(weeks.length > 0 && weeks.split('\n').length <= 10, weeks);
    assert.equal(Shop.load(shop.save()).transcript(), text);
    // What really was can still be told, also of cars that nobody here will see again.
    const { cars, jobs } = shop.bench.game.state;
    assert.ok(jobs.some(({ car }) => cars[car] === undefined));
    for (const { day } of jobs.map(({ opened }) => opened)) assert.ok(reveal(shop).includes(shop.bench.date(day)));
  });
}

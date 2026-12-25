/** Check 2: Rıza never lies. What is wrong with a part can be found in one's hands, and heard in what he doesn't say. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { market } from '../../src/content/stock.ts';
import { findsOn, HOWS, judged, observe, runFor, speaks, storyOf, tryOn, waysTo } from '../../src/sim/index.ts';
import type { Observation, Own, SlotId, Thing, Trait } from '../../src/sim/index.ts';
import { PLAIN } from '../../src/sim/car/observe/part.ts';
import { stream } from '../../src/sim/rng.ts';
import { begin } from '../../src/sim/trade/module.ts';
import { newFor } from '../../src/sim/trade/nurten.ts';
import { TRADE } from '../../src/sim/trade/tune.ts';
import { after, lay, of, street, things } from './street.ts';

const KINDS = Object.keys(market.trade.table.kinds);
/** What Vahit's thumb calls wrong is what the lamp shows. */
const wrong = PLAIN;
const TRAITS: readonly Trait[] = ['damage', 'wear', 'dirt'];

/** What lies on a few hundred tables. */
const mornings = (count: number): (Thing & { own: Own })[] => Array.from({ length: count }, (_, seed) =>
  begin(market, stream({ riza: seed }, 'riza')).things.filter(({ at }) => at === 'riza') as (Thing & { own: Own })[]).flat();
const ALL = mornings(400);
/** Twelve of every sort. */
const some = KINDS.flatMap((kind) => ALL.filter((one) => one.kind === kind).slice(0, 12));

test('there are twelve of every sort to try, and there is something to be learned about each sort', () => {
  for (const kind of KINDS) assert.equal(some.filter((one) => one.kind === kind).length, 12, kind);
  for (const kind of KINDS) assert.ok(judged(market, kind).some((trait) => trait !== 'dirt'), `nobody can tell anything about a ${kind}`);
});

test('trying it the right way tells a good one from a bad one', () => {
  for (const { kind, own } of some) {
    for (const trait of judged(market, kind)) {
      const isWrong = own[trait] > wrong[trait];
      const found = waysTo(market, kind, trait).some((how) => findsOn(market, { kind, own }, how).includes(trait));
      // A hair over the line nobody feels, and it makes no difference to anybody.
      const plain = own[trait] > wrong[trait] + 0.15;
      if (plain) assert.ok(found, `nobody finds the ${trait} of ${own[trait].toFixed(2)} on a ${kind}`);
      if (!isWrong) assert.ok(!found, `a ${kind} with ${trait} ${own[trait].toFixed(2)} is taken for a bad one`);
    }
  }
});

test('trying it the wrong way says nothing misleading: whoever finds something finds something that is there', () => {
  for (const { kind, own } of some) {
    for (const how of HOWS) {
      const seen = tryOn(market, { kind, own }, how);
      if (!speaks(seen)) continue;
      const found = findsOn(market, { kind, own }, how);
      assert.ok(found.length > 0, `${how} says something about a ${kind} that isn't so: ${JSON.stringify(seen)}`);
      for (const trait of found) assert.ok(own[trait] > wrong[trait]);
    }
  }
});

test('what he leaves out is what is wrong, and what he praises is as he says', () => {
  for (const { kind, own } of ALL) {
    const { praises, leaves } = storyOf(market, { kind, own });
    for (const trait of praises) assert.ok(own[trait] <= wrong[trait], `he praises the ${trait} of a ${kind}, and it is ${own[trait]}`);
    for (const trait of TRAITS.filter((one) => own[one] > wrong[one])) assert.ok(leaves.includes(trait), `he says nothing at all about the ${trait} of a ${kind}`);
    assert.deepEqual([...praises, ...leaves].sort(), judged(market, kind).sort());
  }
});

/** Where each sort sits in a car, for as many as can be tried there the same way. */
const SITS: readonly [SlotId, 'spin' | 'play' | 'look'][] = [
  ['alternator', 'spin'], ['alternator', 'play'], ['water_pump', 'spin'], ['water_pump', 'play'], ['radiator', 'look'], ['dist_cap', 'look'], ['lead_1', 'look'], ['belt', 'look'],
];
const FELT: Record<string, (seen: Observation) => unknown> = {
  spin: (seen) => seen.test === 'spin' && [seen.rough, seen.coasts],
  play: (seen) => seen.test === 'play' && seen.mm,
  look: (seen) => seen.test === 'look' && seen.signs,
};

test('it is the same bearing on his table as in an engine', () => {
  const own = street();
  own.do({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'adem', odo: 0 } });
  const car = own.game.state.cars['car']!;
  for (const [slot, kind] of SITS) {
    const part = car.parts[slot]!;
    // By itself, with nothing in the way.
    for (const other of Object.values(car.parts)) other.fitted = other === part;
    for (const damage of [0, 0.2, 0.5, 0.85]) {
      Object.assign(part, { damage, wear: damage, dirt: damage });
      const inCar = observe(runFor(car, market), kind === 'look' ? { kind, slot } : { kind, slot });
      const inHand = tryOn(market, { kind: part.kind, own: part }, kind === 'play' ? 'rock' : kind)!;
      assert.ok(!('hiddenBy' in inCar) || inCar.hiddenBy.length === 0, `something is still in front of ${slot}`);
      assert.deepEqual(FELT[kind]!(inHand), FELT[kind]!(inCar), `${kind} ${slot} at ${damage}`);
    }
  }
});

test('a third of it is good, a third tired and a third bad', () => {
  const share = (is: (own: Own) => boolean): number => ALL.filter(({ own }) => is(own)).length / ALL.length;
  const bad = share(({ wear, damage }) => damage > wrong.damage || wear > 0.8);
  const good = share(({ wear, damage }) => damage <= wrong.damage && wear <= wrong.wear);
  assert.ok(Math.abs(good - 1 / 3) < 0.05, `${good.toFixed(2)} good`);
  assert.ok(Math.abs(bad - 1 / 3) < 0.08, `${bad.toFixed(2)} bad`);
});

/**
 * What a part has cost in the end, against a new one from the factory. A bad one has to be changed again:
 * a new part, and half of what people pay for the hour. A tired one lasts long enough for most of it.
 */
test('whoever tests saves a third of their money, and whoever trusts the stories loses a little', () => {
  const { kinds, labour } = market.prices;
  let [fresh, tests, trusts] = [0, 0, 0];
  for (const { kind, own, offer } of ALL) {
    const { fit } = kinds[kind]!;
    const original = newFor(market, kind, 'original');
    const found = new Set(HOWS.flatMap((how) => findsOn(market, { kind, own }, how)));
    const isBad = own.damage > wrong.damage || own.wear > 0.8;
    const early = own.wear > wrong.wear ? 0.25 * original : 0;
    fresh += original;
    tests += found.has('damage') || (found.has('wear') && own.wear > 0.8) ? original : offer!.ask + early;
    trusts += offer!.ask + (isBad ? original + 0.5 * labour[fit] : early);
  }
  const [saves, loses] = [1 - tests / fresh, trusts / fresh - 1];
  console.log(`tests ${saves.toFixed(2)}, trusts ${(-loses).toFixed(2)}`);
  assert.ok(saves > 0.27 && saves < 0.4, `saves ${saves.toFixed(2)}`);
  assert.ok(loses > 0.04 && loses < 0.16, `loses ${loses.toFixed(2)}`);
});

test('you take it in your hand, and he begins to talk', () => {
  const own = street();
  own.do({ type: 'trade.go', to: 'riza' });
  const pump = lay(own, 'water_pump', { damage: 0.6 });
  const events = after(own, { type: 'offer.try', thing: pump.no, how: 'spin' });
  const [shown] = of(events, 'offer.shown');
  assert.ok(shown!.leaves.includes('damage') && shown!.praises.includes('wear'));
  const [tried] = of(events, 'offer.tried');
  assert.ok(tried!.seen?.test === 'spin' && tried!.seen.rough > 0.4);
  assert.equal(of(after(own, { type: 'offer.try', thing: pump.no, how: 'rock' }), 'offer.shown').length, 0, 'he tells it once');
  const [hose] = of(after(own, { type: 'offer.try', thing: lay(own, 'hose', {}).no, how: 'spin' }), 'offer.tried');
  assert.equal(hose!.seen, null, 'a hose does not turn');
});

test('he comes down a little, and further once you have both heard it grind', () => {
  const lowest = (tests: boolean): number => {
    const own = street();
    own.do({ type: 'trade.go', to: 'riza' });
    const { no } = lay(own, 'alternator', { damage: 0.6 });
    if (tests) own.do({ type: 'offer.try', thing: no, how: 'spin' });
    const asks = [1, 2, 3, 4, 5].map(() => of(after(own, { type: 'offer.bid', thing: no, price: 1 }), 'offer.answered')[0]!.ask);
    assert.deepEqual(asks, [...asks].sort((a, b) => b - a), 'never up again');
    assert.equal(asks[3], asks[4], 'at some point he only shakes his head');
    return asks.at(-1)!;
  };
  const [silent, heard] = [lowest(false), lowest(true)];
  assert.ok(silent < 20 && silent >= 14, `${silent}`);
  assert.ok(heard < silent, `${heard} and ${silent}`);
});

test('what you sell him lies on his table with a doctor of its own', () => {
  const own = street();
  own.do({ type: 'trade.go', to: 'riza' });
  const old = things(own, 'box', 'alternator')[0]!;
  const { money } = own.game.state;
  const [bought] = of(after(own, { type: 'offer.sell', thing: old.no }), 'offer.bought');
  assert.ok(bought!.got > 0 && !bought!.scrap);
  assert.equal(own.game.state.money, money + bought!.got);
  const [shown] = of(after(own, { type: 'offer.try', thing: old.no, how: 'look' }), 'offer.shown');
  assert.ok(shown!.yours, 'and he looks you in the eye');
  assert.ok(shown!.ask > bought!.got, 'nobody can live on giving');
  assert.ok(shown!.leaves.includes('damage'), 'he has seen that it is broken, and says nothing about it');
});

test('nobody gets rich between two counters', () => {
  // Whatever Rıza gives for a thing is less than he or Nurten would have sold it for.
  const { buys, asks, floor, found } = TRADE.riza;
  assert.ok(buys.good < asks[0] * floor && buys.tired < asks[0] * floor * found && buys.bad < asks[0] * floor * found ** 2);
  for (const { part } of Object.values(market.prices.kinds)) assert.ok(part.used * buys.good < part.copy);
});

test('every morning there is something else on it, and what stays has had another doctor', () => {
  const own = street(3);
  const lie = () => new Map(things(own, 'riza').map((one) => [one.no, one.offer!.doctor]));
  let [stayed, changed] = [0, 0];
  for (let night = 0; night < 30; night++) {
    const before = lie();
    own.do({ type: 'clock.sleep' });
    const now = lie();
    assert.equal(now.size, TRADE.riza.lie);
    for (const [no, doctor] of now) {
      if (!before.has(no)) changed++;
      else {
        stayed++;
        assert.notEqual(doctor, before.get(no), 'the same doctor twice');
      }
    }
  }
  assert.ok(changed > 2 * 30 && stayed > 30, `${changed} new ones, ${stayed} from yesterday`);
});

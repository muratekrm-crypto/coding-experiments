/** Check 3: a part has one place, and money adds up to the lira, whatever anybody does in whatever order. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { market } from '../../src/content/stock.ts';
import { HOWS } from '../../src/sim/index.ts';
import type { Command, GameEvent, Neighbour, Place, ToolId, Wish } from '../../src/sim/index.ts';
import { stream } from '../../src/sim/rng.ts';
import type { Rng } from '../../src/sim/rng.ts';
import { at, comeIn } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';
import { again, lay, promised, street, thing, tradeOf } from './street.ts';

const PLACES: readonly Place[] = ['shelf', 'cloth', 'box', 'car', 'vahit', 'riza'];
const KINDS = Object.keys(market.prices.kinds);
/** Easy to get at, so that something really comes off. */
const SLOTS = ['belt', 'coil', 'dist_cap', 'rad_cap', 'lead_1', 'lead_2', 'plug_1', 'plug_2', 'air_filter', 'wiper_l', 'hanger_1', 'alternator', 'clamp_pos'];
const WHO = ['adem', 'anahit', 'zeki'];

/** Reads the whole register against the cars. */
function sound(own: Shop, when: string): void {
  const { cars, money } = own.game.state;
  const { things, count, materials, book } = tradeOf(own);
  assert.equal(new Set(things.map(({ no }) => no)).size, things.length, `${when}: one thing twice`);
  const gone = own.heard.filter(({ type }) => type === 'thing.gone').length;
  assert.equal(things.length + gone, count, `${when}: a thing is neither anywhere nor gone`);
  const taken = new Set<string>();
  for (const one of things) {
    const { no, at: place, own: numbers, car, kind, grade, offer, mended } = one;
    const what = `${when}: ${no}, a ${kind} at '${place}'`;
    assert.ok(PLACES.includes(place), what);
    assert.equal(numbers === null, place === 'car', `${what} has its numbers in two places or in none`);
    assert.equal(offer !== undefined, place === 'riza', `${what} and its price`);
    if (place === 'vahit') assert.ok(mended !== undefined, what);
    if (place === 'cloth') assert.ok(car !== null, `${what} came out of no car`);
    if (place !== 'car') continue;
    const part = cars[car!.id]!.parts[car!.slot]!;
    assert.deepEqual([part.kind, part.grade, part.away], [kind, grade, undefined], `${what} isn't the one in ${car!.slot}`);
    assert.ok(!taken.has(`${car!.id} ${car!.slot}`), `${what}: two of them in one place`);
    taken.add(`${car!.id} ${car!.slot}`);
  }
  for (const [id, left] of Object.entries(materials)) assert.ok(Number.isInteger(left) && left >= 0, `${when}: ${left} of ${id}`);
  const moved = own.heard.filter((event): event is Extract<GameEvent, { type: 'money.moved' }> => event.type === 'money.moved');
  const tin = moved.reduce((sum, { amount }) => sum + amount, 0);
  assert.equal(money, tin, `${when}: ${money} in the tin, and ${tin} have gone in and out`);
  assert.ok(money >= 0 && Number.isInteger(money), `${when}: ${money} in the tin`);
  const owed = own.heard.flatMap((event) => (event.type === 'trade.owed' ? [event.owes] : [])).at(-1) ?? 0;
  assert.equal(book.owes, owed, `${when}: the book`);
}

function anything(own: Shop, roll: Rng): Command {
  const { things, tools, out } = tradeOf(own);
  const cars = Object.keys(own.game.state.cars);
  const car = { car: roll.pick(cars), by: 'you' };
  const no = roll.pick(things).no;
  const slot = roll.pick(SLOTS);
  const fits = SLOTS.find((one) => market.cars['keklik']!.slots[one]!.kind === thing(own, no)!.kind);
  const to = roll.pick<Neighbour | null>(['nurten', 'riza', 'vahit', null]);
  const wish = (): Wish => {
    const tool = Object.keys(market.trade.tools).find((id: ToolId) => market.trade.tools[id]!.from === 'nurten' && !tools.includes(id));
    return roll.chance(0.7) ? { kind: roll.pick(KINDS), grade: roll.chance(0.5) ? 'original' : 'copy' }
      : roll.chance(0.7) || tool === undefined ? { material: roll.pick(['tape', 'wire', 'honey', 'putty']) } : { tool };
  };
  const book = roll.chance(0.4);
  // Whoever stands at a counter mostly does something there.
  const there: (() => Command)[] = out === null ? [] : {
    nurten: [() => ({ type: 'trade.buy', what: wish(), book }), () => ({ type: 'trade.ask', kind: roll.pick(KINDS) }), () => ({ type: 'trade.settle', ...(roll.chance(0.5) ? { amount: 1 + roll.int(30) } : {}) })],
    riza: [
      () => ({ type: 'offer.try', thing: no, how: roll.pick(HOWS) }), () => ({ type: 'offer.bid', thing: no, price: 1 + roll.int(60) }),
      () => ({ type: 'offer.take', thing: no }), () => ({ type: 'offer.sell', thing: no }), () => ({ type: 'trade.buy', what: { material: 'honey' } }),
    ],
    vahit: [() => ({ type: 'trade.mend', thing: no })],
  }[out.to] as (() => Command)[];
  const all: (() => Command)[] = [
    ...there, ...there, ...there,
    () => ({ type: 'trade.go', to }), () => ({ type: 'trade.go', to }),
    () => ({ type: 'trade.order', what: [wish(), wish()], book }), () => ({ type: 'trade.send', who: roll.chance(0.5) ? 'boy' : 'zeyno', what: [wish()], book }),
    () => ({ type: 'trade.throw', thing: no }),
    () => ({ type: 'part.off', slot, ...car }), () => ({ type: 'part.on', slot, ...car }), () => ({ type: 'part.take', slot, ...car }),
    () => ({ type: 'part.fit', slot, ...car }), () => ({ type: 'part.fit', slot, thing: no, ...car }), () => ({ type: 'part.fit', slot: fits ?? slot, thing: no, ...car }), () => ({ type: 'part.fit', slot, grade: 'copy', ...car }),
    () => ({ type: 'part.swap', slot: 'plug_1', with: 'plug_2', ...car }), () => ({ type: 'part.swap', slot: 'lead_1', with: 'lead_2', ...car }),
    () => ({ type: 'patch.put', slot, material: roll.pick(['tape', 'wire', 'honey']), place: roll.pick(['tube', 'gap', 'link']), care: 0.5, ...car }),
    () => ({ type: 'money.move', amount: 1 + roll.int(300), what: 'tin' }),
    () => ({ type: 'clock.sleep' }),
  ];
  return roll.pick(all)();
}

/** What people make of things that can't be done. Everything else that goes wrong is a mistake of ours. */
const REFUSED = /^(For that you have to be with|You are|There is no thing|Thing \d+|One question|You owe her|\w+ isn't here|Only Nurten|Nobody (knows|sells)|'\w+' hangs|Nothing to fetch)/;

for (const seed of [1, 2, 3]) {
  test(`a thousand things done in any order lose nothing and double nothing (${seed})`, () => {
    let own = street(seed);
    const roll = stream({ anything: seed }, 'anything');
    // Nobody starts with nothing in the tin, and the first line of the book is there already.
    const { game } = own;
    own.heard.push({ type: 'money.moved', amount: game.state.money, what: 'tin', left: game.state.money });
    for (const who of WHO) comeIn(own, who, null, { days: 0 });
    // Bolts would keep most of it where it is.
    for (const car of Object.keys(game.state.cars)) for (const bolt of Object.values(game.state.cars[car]!.bolts)) bolt.turn = 0;
    const done: Record<string, number> = {};
    for (let n = 0; n < 1000; n++) {
      const command = anything(own, roll);
      const before = own.heard.length;
      try {
        own.do(command);
        done[command.type] = (done[command.type] ?? 0) + (own.heard.slice(before).some(({ type }) => type === 'act.blocked' || type === 'trade.short') ? 0 : 1);
      } catch (error) {
        assert.match((error as Error).message, REFUSED, `${n}: ${JSON.stringify(command)}`);
        own.game.drain();
      }
      sound(own, `${n}: ${JSON.stringify(command)}`);
      if (n % 250 === 249) {
        const { heard } = own;
        own = again(own);
        own.heard.push(...heard);
        sound(own, `${n}, opened again`);
      }
    }
    for (const what of ['trade.buy', 'trade.order', 'trade.send', 'trade.mend', 'trade.throw', 'offer.take', 'offer.sell', 'part.fit', 'part.take', 'patch.put']) {
      assert.ok((done[what] ?? 0) > 0, `nobody ever got as far as '${what}'`);
    }
  });
}

test('what you fit is that very thing, and what comes off lies on the cloth', () => {
  const own = street();
  const car = comeIn(own, 'adem', null, { days: 0 });
  const [belt] = tradeOf(own).things.filter((one) => one.at === 'shelf' && one.kind === 'belt');
  belt!.own!.wear = 0.123;
  const hands = at(own, car);
  const old = own.game.state.cars[car]!.parts['belt']!.wear;
  hands.dispatch({ type: 'part.adjust', slot: 'alternator', to: 0, car: 'car', by: 'you' });
  for (const [id, { holds }] of Object.entries(market.cars['keklik']!.bolts)) if (holds.includes('belt') || holds.includes('alternator')) own.game.state.cars[car]!.bolts[id]!.turn = 0;
  hands.dispatch({ type: 'part.off', slot: 'belt', car: 'car', by: 'you' });
  own.do({ type: 'part.fit', slot: 'belt', car, by: 'you' });
  assert.equal(own.game.state.cars[car]!.parts['belt']!.wear, 0.123);
  assert.equal(thing(own, belt!.no)!.at, 'car');
  const lies = tradeOf(own).things.filter((one) => one.at === 'cloth');
  assert.deepEqual(lies.map((one) => [one.kind, one.from, one.own!.wear, one.paid]), [['belt', 'adem', old, 0]]);
  // There was one, and now there is none.
  own.do({ type: 'part.off', slot: 'belt', car, by: 'you' });
  const before = own.heard.length;
  own.do({ type: 'part.fit', slot: 'belt', car, by: 'you' });
  const [blocked] = own.heard.slice(before);
  assert.ok(blocked!.type === 'act.blocked' && blocked!.why === 'none' && blocked!.on === 'belt');
});

test('three weeks later it is still that very part, and it is known who had it, what it cost and since when it has been in there', () => {
  const own = street();
  const { car, job } = promised(own, 'adem', 'coil');
  own.do({ type: 'money.move', amount: 100, what: 'tin' });
  own.do({ type: 'trade.go', to: 'riza' });
  const { no } = lay(own, 'coil', { damage: 0.3, wear: 0.4 });
  own.do({ type: 'offer.take', thing: no });
  own.do({ type: 'trade.go', to: null });
  const parts = own.game.state.cars[car]!.parts;
  const bolts = Object.values(own.game.state.cars[car]!.bolts);
  const turn = (to: number): void => bolts.forEach((bolt) => { bolt.turn = to; });
  turn(0);
  own.do({ type: 'part.off', slot: 'coil', car, by: 'you' });
  own.do({ type: 'part.fit', slot: 'coil', thing: no, car, by: 'you' });
  turn(1);
  const { day } = own.game.state.clock;
  own.do({ type: 'job.hand', job, say: 'new' });
  own.do({ type: 'car.age', car, days: 21, driver: 'adem', weather: [{ day: 24, night: 14, rain: 0 }] });
  own.do({ type: 'clock.sleep', days: 21 });
  const { at: place, from, paid, car: where, own: numbers } = thing(own, no)!;
  assert.deepEqual({ place, from, paid, where, numbers }, { place: 'car', from: 'riza', paid: 20, where: { id: car, slot: 'coil', day }, numbers: null });
  const { wear } = parts['coil']!;
  assert.ok(wear > 0.4, `${wear}`);
  turn(0);
  own.do({ type: 'part.off', slot: 'coil', car, by: 'you' });
  own.do({ type: 'part.take', slot: 'coil', car, by: 'you' });
  assert.deepEqual([thing(own, no)!.at, thing(own, no)!.own!.wear, thing(own, no)!.from], ['cloth', wear, 'riza']);
});

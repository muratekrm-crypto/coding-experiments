/** Nurten sells by number, Vahit uses his thumb, somebody goes for you, and on the wall hangs what you have bought. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { market } from '../../src/content/stock.ts';
import { createGame } from '../../src/sim/index.ts';
import type { GameEvent, Test } from '../../src/sim/index.ts';
import { newFor } from '../../src/sim/trade/nurten.ts';
import { TRADE } from '../../src/sim/trade/tune.ts';
import { comeIn, shop } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';
import { after, of, promised, street, thing, things, town, tradeOf } from './street.ts';

const rich = (own: Shop, amount = 1000): Shop => {
  own.do({ type: 'money.move', amount, what: 'tin' });
  return own;
};
/** What a belt costs in this shop. */
const BELT = newFor(market, 'belt', 'original');
const minuteOf = ({ game }: Shop): number => game.state.clock.minute;
/** Everybody in the street has a good word for you, or nobody has. */
function word(own: Shop, much: number): void {
  for (const one of Object.values(own.game.state.people)) one.word = much;
}

test('by number, at once: it lies on the shelf, and it is what it says on the box', () => {
  const own = rich(street());
  const { money } = own.game.state;
  own.do({ type: 'trade.go', to: 'nurten' });
  const events = after(own, { type: 'trade.buy', what: { kind: 'water_pump', grade: 'copy' } });
  const [got] = of(events, 'trade.got');
  assert.deepEqual([got!.from, got!.paid, got!.before, got!.book], ['nurten', 45, 0, false]);
  const pump = thing(own, got!.thing)!;
  assert.deepEqual([pump.at, pump.from, pump.paid, pump.own!.wear, pump.own!.damage], ['shelf', 'nurten', 45, 0, 0]);
  assert.equal(own.game.state.money, money - 45);
  assert.equal(of(after(own, { type: 'trade.buy', what: { kind: 'water_pump', grade: 'original' } }), 'trade.got')[0]!.before, 1, 'she remembers the first one');
});

test('over and back is ten minutes, and nothing is sold across the street', () => {
  const own = rich(street());
  const from = minuteOf(own);
  assert.throws(() => own.do({ type: 'trade.buy', what: { kind: 'belt', grade: 'copy' } }), /nurten/);
  own.do({ type: 'trade.go', to: 'nurten' });
  own.do({ type: 'trade.go', to: null });
  assert.equal(minuteOf(own) - from, 10);
});

/** How far each lasts, against an original one. */
function wears(kind: string): number {
  const own = rich(street());
  own.do({ type: 'trade.go', to: 'nurten' });
  own.do({ type: 'trade.buy', what: { kind, grade: 'copy' } });
  return things(own, 'shelf', kind).at(-1)!.own!.soft ?? 2.2;
}

test('copies wear faster, a few are as good as nothing, and a few nearly as good as the real one', () => {
  assert.equal(wears('water_pump'), 2.2);
  assert.ok(wears('belt') > 5);
  assert.ok(wears('radiator') < 1.6);
  const { copies } = market.trade.stock;
  const kinds = Object.keys(market.prices.kinds);
  for (const kind of Object.keys(copies)) assert.ok(kinds.includes(kind), kind);
  const poor = Object.values(copies).filter((one) => one === 'poor').length;
  assert.ok(poor >= 3 && poor <= 8, `${poor} are rubbish`);
});

test('a poor copy is worn in a car long before anything else is', () => {
  const run = (grade: 'original' | 'copy'): number => {
    const own = rich(street());
    const car = comeIn(own, 'adem', null, { days: 0 });
    own.do({ type: 'trade.go', to: 'nurten' });
    own.do({ type: 'trade.buy', what: { kind: 'lead', grade } });
    const { no } = things(own, 'shelf', 'lead').at(-1)!;
    for (const bolt of Object.values(own.game.state.cars[car]!.bolts)) bolt.turn = 0;
    own.do({ type: 'part.off', slot: 'lead_1', car, by: 'you' });
    own.do({ type: 'part.fit', slot: 'lead_1', thing: no, car, by: 'you' });
    // Nobody drives off with everything loose.
    for (const bolt of Object.values(own.game.state.cars[car]!.bolts)) bolt.turn = 1;
    own.do({ type: 'car.age', car, days: 30, driver: 'adem', weather: [{ day: 24, night: 14, rain: 0 }] });
    return own.game.state.cars[car]!.parts['lead_1']!.wear;
  };
  const [real, copy] = [run('original'), run('copy')];
  assert.ok(copy > 6 * real, `${copy.toFixed(3)} against ${real.toFixed(3)}`);
});

test('she says what the other one is worth if she is asked, and she is asked once a visit', () => {
  const own = street();
  own.do({ type: 'trade.go', to: 'nurten' });
  assert.deepEqual(of(after(own, { type: 'trade.ask', kind: 'belt' }), 'trade.told').map(({ kind, copy }) => [kind, copy]), [['belt', 'poor']]);
  assert.throws(() => own.do({ type: 'trade.ask', kind: 'radiator' }), /One question/);
  own.do({ type: 'trade.go', to: null });
  own.do({ type: 'trade.go', to: 'nurten' });
  own.do({ type: 'trade.ask', kind: 'water_pump' });
  own.do({ type: 'trade.go', to: null });
  assert.deepEqual(tradeOf(own).told, { belt: 'poor', water_pump: 'fair' }, 'and you remember it');
});

test('the box from the factory costs you less than the list says, and the bill goes by the list', () => {
  for (const [kind, { part }] of Object.entries(market.prices.kinds)) {
    const yours = newFor(market, kind, 'original');
    assert.ok(yours <= part.original && yours > part.copy, `${kind}: ${yours} instead of ${part.original}, the copy ${part.copy}`);
    assert.equal(newFor(market, kind, 'copy'), part.copy, kind);
  }
  assert.ok(BELT < market.prices.kinds['belt']!.part.original);
});

test('the book: as long as the street gives you credit, up to a number, and never for a tool', () => {
  const own = street();
  own.do({ type: 'money.move', amount: -own.game.state.money, what: 'tin' });
  own.do({ type: 'trade.go', to: 'nurten' });
  const buy = (kind: string) => after(own, { type: 'trade.buy', what: { kind, grade: 'original' }, book: true });
  word(own, 0.2);
  assert.deepEqual(of(buy('belt'), 'trade.short').map(({ credit }) => credit), [false], 'nobody writes your name down');
  word(own, 0.8);
  assert.equal(of(after(own, { type: 'trade.buy', what: { kind: 'belt', grade: 'original' } }), 'trade.short')[0]!.credit, true, 'but she could');
  assert.deepEqual(of(buy('belt'), 'trade.owed').map(({ owes, why }) => [owes, why]), [[BELT, 'bought']]);
  while (of(buy('belt'), 'trade.short').length === 0);
  const { owes } = tradeOf(own).book;
  assert.ok(owes <= TRADE.book && owes + BELT > TRADE.book, `${owes}`);
  assert.equal(of(after(own, { type: 'trade.buy', what: { tool: 'feeler' }, book: true }), 'trade.short').length, 1);
  rich(own, 1000);
  own.do({ type: 'trade.settle', amount: 5 });
  assert.deepEqual([tradeOf(own).book.owes, own.game.state.money], [owes - 5, 995], 'no interest');
  own.do({ type: 'trade.settle' });
  assert.deepEqual([tradeOf(own).book.owes, own.game.state.money], [0, 1000 - owes]);
});

test('on Saturday she comes with the book, and whoever does not settle it gets nothing more on it', () => {
  const own = town();
  word(own, 0.9);
  const said: string[] = [];
  /** To the next morning. */
  const on = (): void => {
    own.do({ type: 'day.end' });
    while (own.game.state.days.stage === 'gap') own.do({ type: 'day.pass' });
    const events = after(own, { type: 'day.begin' });
    said.push(...of(events, 'trade.owed').map(({ why }) => `${own.game.state.days.number} ${why}`));
  };
  on();
  own.do({ type: 'trade.go', to: 'nurten' });
  own.do({ type: 'trade.buy', what: { kind: 'belt', grade: 'original' }, book: true });
  own.do({ type: 'trade.go', to: null });
  while (own.game.state.days.number < 5) on();
  assert.deepEqual(said, ['5 saturday']);
  const [late] = of(after(own, { type: 'day.end' }), 'trade.owed');
  assert.deepEqual([late!.why, late!.owes, late!.looks], ['late', BELT, 1]);
  while (own.game.state.days.stage === 'gap') own.do({ type: 'day.pass' });
  own.do({ type: 'day.begin' });
  own.do({ type: 'trade.go', to: 'nurten' });
  const again = () => after(own, { type: 'trade.buy', what: { kind: 'hose', grade: 'original' }, book: true });
  assert.equal(of(again(), 'trade.got').length, 0);
  rich(own);
  own.do({ type: 'trade.settle' });
  assert.equal(of(again(), 'trade.got').length, 1, 'and then it is as if nothing had been');
});

test('on the first morning her shutter is down', () => {
  const own = town();
  const from = minuteOf(own);
  const events = after(own, { type: 'trade.go', to: 'nurten' });
  assert.equal(of(events, 'trade.shut').length, 1);
  assert.deepEqual([tradeOf(own).out, minuteOf(own) - from], [null, 10], 'and you have been there for nothing');
  assert.equal(of(after(own, { type: 'trade.send', who: 'boy', what: [{ kind: 'belt', grade: 'copy' }] }), 'trade.shut').length, 1);
});

test('the boy goes for a coin, and is back when he is back', () => {
  const own = rich(street());
  const { money } = own.game.state;
  own.do({ type: 'trade.send', who: 'boy', what: [{ kind: 'belt', grade: 'original' }, { material: 'tape' }] });
  assert.equal(own.game.state.money, money - BELT - 3 - 2);
  assert.throws(() => own.do({ type: 'trade.send', who: 'boy', what: [{ kind: 'coil', grade: 'copy' }] }), /isn't here/);
  const tape = tradeOf(own).materials['tape']!;
  assert.equal(of(after(own, { type: 'clock.wait', minutes: 15 }), 'errand.back').length, 0);
  const back = after(own, { type: 'clock.wait', minutes: 15 });
  assert.deepEqual(of(back, 'errand.back').map(({ by }) => by), ['boy']);
  assert.deepEqual(of(back, 'trade.got').map(({ kind, errand }) => [kind, errand]), [['belt', true]]);
  assert.ok(tradeOf(own).materials['tape']! > tape);
  assert.equal(tradeOf(own).errands.length, 0);
});

test('whoever goes for you does not see what you do meanwhile', () => {
  const own = rich(street());
  const { car, job } = promised(own, 'adem', 'coil');
  const near = () => own.game.state.jobs.find(({ id }) => id === job)!.near;
  own.do({ type: 'job.near', job, who: 'zeyno', here: true });
  own.do({ type: 'trade.send', who: 'zeyno', what: [{ kind: 'coil', grade: 'original' }] });
  assert.ok(!near().includes('zeyno'));
  own.do({ type: 'patch.put', slot: 'hose_top', material: 'tape', place: 'tube', care: 0.8, car, by: 'you' });
  const [back] = of(after(own, { type: 'clock.wait', minutes: 30 }), 'errand.back');
  assert.deepEqual([back!.by, back!.missed], ['zeyno', [job]]);
  assert.ok(near().includes('zeyno'), 'and is back beside the car');
  assert.ok(!own.game.state.jobs.find(({ id }) => id === job)!.watched.some(({ who }) => who === 'zeyno'), 'and has seen no tape');
});

test('what is ordered by telephone comes with whoever comes this way next, or it is there in the morning', () => {
  const own = rich(town());
  own.do({ type: 'day.end' });
  while (own.game.state.days.stage === 'gap') own.do({ type: 'day.pass' });
  own.do({ type: 'day.begin' });
  const order = () => own.do({ type: 'trade.order', what: [{ kind: 'water_pump', grade: 'original' }] });
  order();
  assert.equal(things(own, 'shelf', 'water_pump').length, 0);
  const before = own.heard.length;
  for (let n = 0; n < 500 && !own.heard.slice(before).some(({ type }) => type === 'day.arrives'); n++) {
    own.do({ type: 'day.rest' });
    own.game.tick(1 / 120);
    own.game.drain();
  }
  const since = own.heard.slice(before);
  const [came] = of(since, 'day.arrives');
  assert.deepEqual(of(since, 'errand.back').map(({ by }) => by), [came!.who]);
  assert.equal(things(own, 'shelf', 'water_pump').length, 1);
});

test('nobody has to wait for ever: without anybody on the road it is there in the morning', () => {
  const own = rich(street());
  own.do({ type: 'trade.order', what: [{ kind: 'water_pump', grade: 'original' }] });
  const [back] = of(after(own, { type: 'clock.sleep' }), 'errand.back');
  assert.equal(back!.by, null);
  assert.equal(things(own, 'shelf', 'water_pump').length, 1);
});

/** One of the box, with just these numbers. */
function broken(own: Shop, kind: string, numbers: Partial<{ wear: number; damage: number; dirt: number }>): number {
  const one = things(own, 'box')[0]!;
  Object.assign(one, { kind, own: { wear: 0.3, damage: 0, dirt: 0, adjust: 0, ...numbers } });
  return one.no;
}

test('Vahit takes a day, and it is nearly as good as new and costs far less', () => {
  for (const [kind, { price }] of Object.entries(market.trade.stock.mends)) {
    const { used } = market.prices.kinds[kind]!.part;
    const original = newFor(market, kind, 'original');
    assert.ok(price < 0.5 * original && price > 0.3 * used, `${kind}: ${price} to mend, ${original} new`);
    const own = rich(street());
    const no = broken(own, kind, { damage: 0.6, wear: 0.5 });
    own.do({ type: 'trade.go', to: 'vahit' });
    const { money } = own.game.state;
    const [took] = of(after(own, { type: 'trade.mend', thing: no }), 'vahit.took');
    assert.deepEqual([took!.price, took!.ready], [price, 2]);
    assert.equal(own.game.state.money, money - price);
    assert.equal(thing(own, no)!.at, 'vahit');
    const [mended] = of(after(own, { type: 'clock.sleep' }), 'mended');
    assert.equal(mended!.thing, no);
    const { at, own: now, grade } = thing(own, no)!;
    assert.ok(at === 'shelf' && now!.damage === 0 && now!.wear < 0.2 && now!.dirt === 0 && grade === 'used', kind);
  }
});

test('and sometimes his thumb says no', () => {
  const no = (kind: string, numbers: Parameters<typeof broken>[2]): string[] => {
    const own = rich(street());
    const one = broken(own, kind, numbers);
    own.do({ type: 'trade.go', to: 'vahit' });
    const { money } = own.game.state;
    const events = after(own, { type: 'trade.mend', thing: one });
    assert.equal(own.game.state.money, money);
    return of(events, 'vahit.no').map(({ why }) => why);
  };
  assert.deepEqual(no('coil', { damage: 0.6 }), ['never']);
  assert.deepEqual(no('radiator', { damage: 0.97 }), ['too far']);
  assert.deepEqual(no('radiator', {}), ['sound']);
});

test('what sits in somebody\'s car can go to Vahit and back into the same place', () => {
  const own = rich(street());
  const { car } = promised(own, 'adem', 'radiator', 150);
  const state = own.game.state.cars[car]!;
  Object.assign(state.parts['radiator']!, { damage: 0.6 });
  for (const part of Object.keys(state.parts)) if (part !== 'radiator') state.parts[part]!.fitted = false;
  for (const bolt of Object.values(state.bolts)) bolt.turn = 0;
  own.do({ type: 'part.off', slot: 'radiator', car, by: 'you' });
  own.do({ type: 'part.take', slot: 'radiator', car, by: 'you' });
  const [radiator] = things(own, 'cloth', 'radiator');
  assert.equal(radiator!.from, 'adem', 'and it is still theirs');
  assert.ok(after(own, { type: 'part.on', slot: 'radiator', car, by: 'you' }).some((event) => event.type === 'act.blocked' && event.why === 'none'), 'there is a hole where it was');
  own.do({ type: 'trade.go', to: 'vahit' });
  own.do({ type: 'trade.mend', thing: radiator!.no });
  own.do({ type: 'clock.sleep' });
  own.do({ type: 'part.fit', slot: 'radiator', thing: radiator!.no, car, by: 'you' });
  const now = own.game.state.cars[car]!.parts['radiator']!;
  assert.deepEqual([now.damage, now.fitted, now.away, thing(own, radiator!.no)!.at], [0, true, undefined, 'car']);
  assert.equal(things(own, 'cloth').length, 0, 'nothing has come out of a hole');
});

test('there is something of every material, and somebody who has more', () => {
  const { materials } = market.trade.stock;
  assert.deepEqual(Object.keys(materials).sort(), Object.keys(market.materials).sort());
  for (const [id, { price, from }] of Object.entries(materials)) assert.equal(price === 0, from === 'house', id);
});

test('every roll comes to an end', () => {
  const own = rich(street());
  const car = comeIn(own, 'adem', null, { days: 0 });
  const tape = (): GameEvent[] => after(own, { type: 'patch.put', slot: 'hose_top', material: 'tape', place: 'tube', care: 0.8, car, by: 'you' });
  const { holds } = market.trade.stock.materials['tape']!;
  for (let n = 0; n < holds; n++) assert.equal(of(tape(), 'patch.put').length, 1, `${n}`);
  assert.deepEqual(of(tape(), 'act.blocked').map(({ on, why }) => [on, why]), [['tape', 'none']]);
  own.do({ type: 'trade.go', to: 'nurten' });
  own.do({ type: 'trade.buy', what: { material: 'tape' } });
  own.do({ type: 'trade.go', to: null });
  assert.equal(of(tape(), 'patch.put').length, 1);
});

test('eight tools hang there on the first day, and eight more open a way of testing or save work', () => {
  const { tools } = market.trade;
  const first = Object.values(tools).filter((one) => one.first === true);
  const later = Object.values(tools).filter((one) => one.first !== true);
  assert.deepEqual([first.length, later.length], [8, 8]);
  for (const { name, opens, saves, clicks, from } of later) {
    assert.ok(opens !== undefined || saves !== undefined || clicks === true, `${name} is good for nothing`);
    assert.ok(from !== undefined, `nobody has ${name}`);
  }
  assert.deepEqual(tradeOf(street()).tools.length, 8);
});

test('without the feeler gauges nobody measures a valve, and without a rod nobody hears one', () => {
  const own = rich(street());
  const car = comeIn(own, 'adem', null, { days: 0 });
  const tries = (test: Test): string => {
    const [blocked] = of(after(own, { type: 'car.test', test, car, by: 'you' }), 'act.blocked');
    return blocked === undefined ? 'yes' : `${blocked.on}: ${blocked.why}`;
  };
  assert.equal(tries({ kind: 'feeler' }), 'feeler: none');
  own.do({ type: 'trade.go', to: 'nurten' });
  own.do({ type: 'trade.buy', what: { tool: 'feeler' } });
  assert.throws(() => own.do({ type: 'trade.buy', what: { tool: 'feeler' } }), /on your wall/);
  assert.throws(() => own.do({ type: 'trade.buy', what: { tool: 'rod' } }), /Nobody sells/);
  own.do({ type: 'trade.go', to: null });
  assert.equal(tries({ kind: 'feeler' }), 'yes');
  assert.equal(tries({ kind: 'rod', at: 'rocker' }).split(':')[0], 'rod');
  own.do({ type: 'tool.give', tool: 'rod', who: 'sabri' });
  assert.equal(tries({ kind: 'rod', at: 'rocker' }), 'yes');
});

test('a torque wrench stops when it is right', () => {
  const pull = (has: boolean): number => {
    const own = rich(street());
    const car = comeIn(own, 'adem', null, { days: 0 });
    if (has) own.do({ type: 'tool.give', tool: 'torque', who: 'nurten' });
    const bolts = own.game.state.cars[car]!.bolts;
    const bolt = 'alt_arm';
    bolts[bolt]!.turn = 0.5;
    own.do({ type: 'bolt.turn', bolt, to: 1.3, car, by: 'you' });
    return bolts[bolt]!.turn;
  };
  assert.equal(pull(true), 1);
  assert.ok(pull(false) > 1);
});

test('what the others give you hangs there that evening, whether anybody has seen the scene or not', () => {
  const own = town();
  const has = (): string[] => tradeOf(own).tools.filter((id) => market.trade.tools[id]!.first !== true);
  own.do({ type: 'day.end' });
  assert.deepEqual(has(), []);
  while (own.game.state.days.stage === 'gap') own.do({ type: 'day.pass' });
  own.do({ type: 'day.begin' });
  own.do({ type: 'day.end' });
  assert.deepEqual(has(), ['rod', 'scribbler']);
});

test('whoever waits beside their own car may look under the bonnet while you are out', () => {
  let [looked, saw] = [0, 0];
  for (let seed = 1; seed <= 30; seed++) {
    const own = rich(street(seed));
    // Somebody who knows what they are looking at.
    const { car, job } = promised(own, 'zeki', 'coil', 90);
    own.do({ type: 'job.near', job, who: 'zeki', here: true });
    own.do({ type: 'patch.put', slot: 'hose_top', material: 'tape', place: 'tube', care: 0.8, car, by: 'you' });
    own.game.state.jobs.find(({ id }) => id === job)!.watched = [];
    own.do({ type: 'trade.go', to: 'nurten' });
    if (of(after(own, { type: 'trade.go', to: null }), 'shop.peeked').length === 0) continue;
    looked++;
    if (own.game.state.jobs.find(({ id }) => id === job)!.watched.some(({ who, slot }) => who === 'zeki' && slot === 'hose_top')) saw++;
  }
  assert.ok(looked > 3 && looked < 30, `${looked} of 30`);
  assert.equal(saw, looked, 'and whoever looks sees the tape');
});

test('without a shelf everything is simply there, as it always was', () => {
  const own = shop(1, createGame(demirkuyu, 1));
  assert.ok(!('trade' in own.game.state));
  const car = comeIn(own, 'adem', null, { days: 0 });
  for (const bolt of Object.values(own.game.state.cars[car]!.bolts)) bolt.turn = 0;
  for (let n = 0; n < 12; n++) {
    own.do({ type: 'part.off', slot: 'coil', car, by: 'you' });
    const [fitted] = of(after(own, { type: 'part.fit', slot: 'coil', grade: 'copy', car, by: 'you' }), 'part.fitted');
    assert.ok(fitted !== undefined && fitted.thing === undefined);
    assert.equal(of(after(own, { type: 'patch.put', slot: 'hose_top', material: 'tape', place: 'tube', care: 0.8, car, by: 'you' }), 'patch.put').length, 1);
  }
  assert.throws(() => own.do({ type: 'trade.go', to: 'nurten' }), /no shelf/);
});

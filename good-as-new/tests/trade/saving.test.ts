/** Check 4: closed and opened again with a part at Vahit's and a boy on his way, and games from before there was a shelf. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MIGRATIONS } from '../../src/app/save.ts';
import type { Kept } from '../../src/app/save.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { market } from '../../src/content/stock.ts';
import { createGame, loadGame } from '../../src/sim/index.ts';
import type { Command } from '../../src/sim/index.ts';
import { HABITS } from '../day/habits.ts';
import { play } from '../day/play.ts';
import { comeIn, shop } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';
import { supplies, TASTES } from './hands.ts';
import { again, street, things, town, tradeOf } from './street.ts';

test('a part at Vahit\'s, a boy on his way, a parcel ordered and you at Rıza\'s table: the same future', () => {
  const begin = (): Shop => {
    const own = street(4);
    own.do({ type: 'money.move', amount: 500, what: 'tin' });
    comeIn(own, 'adem', null, { days: 0 });
    return own;
  };
  const steps: Command[] = [
    { type: 'trade.go', to: 'vahit' }, { type: 'trade.mend', thing: things(begin(), 'box', 'radiator')[0]!.no }, { type: 'trade.go', to: null },
    { type: 'trade.send', who: 'boy', what: [{ kind: 'coil', grade: 'copy' }] }, { type: 'trade.order', what: [{ material: 'tape' }] },
    { type: 'trade.go', to: 'riza' }, { type: 'offer.try', thing: things(begin(), 'riza')[0]!.no, how: 'look' }, { type: 'offer.bid', thing: things(begin(), 'riza')[0]!.no, price: 1 },
    { type: 'clock.wait', minutes: 40 }, { type: 'clock.sleep' }, { type: 'clock.sleep' },
  ];
  const live = (reopens: boolean): Shop => {
    let own = begin();
    for (const step of steps) {
      own.do(step);
      if (reopens) own = again(own);
    }
    return own;
  };
  const [once, often] = [live(false), live(true)];
  assert.equal(often.game.save(), once.game.save());
  assert.equal(things(once, 'shelf', 'radiator').length, 1, 'and it has come back from Vahit');
  assert.equal(tradeOf(once).errands.length, 0);
});

test('whoever closes the game at every kind of moment lives the same three days', () => {
  const life = (reloads: boolean): string => play(HABITS.honest, 5, {
    content: market, supplies: supplies(TASTES['used ones, tested']), until: 3,
    ...(reloads ? { reload: () => true } : {}),
  }).own.game.save();
  assert.equal(life(true), life(false));
});

test('a game from before there was a shelf gets one, with everything it has had by then', () => {
  const own = shop(6, createGame(demirkuyu, 6));
  for (let day = 0; day < 4; day++) {
    own.do({ type: 'day.begin' });
    own.do({ type: 'day.end' });
    while (own.game.state.days.stage === 'gap') own.do({ type: 'day.pass' });
  }
  const state = JSON.parse(own.game.save()) as Kept['state'];
  assert.ok(!('trade' in state));
  state.v = 1;
  MIGRATIONS[1]!({ state, view: {} });
  const now = shop(6, loadGame(market, JSON.stringify({ ...state, v: 2 })));
  assert.deepEqual(things(now, 'shelf').map(({ kind }) => kind), things(town(1), 'shelf').map(({ kind }) => kind));
  assert.ok(things(now, 'riza').length > 0);
  now.do({ type: 'day.begin' });
  now.do({ type: 'day.end' });
  for (const tool of ['rod', 'scribbler', 'puller']) assert.ok(tradeOf(now).tools.includes(tool), `they had ${tool} long ago`);
});

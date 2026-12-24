/** Whoever stands there again, a hand that is held, a plug with its lead: what people said in a whole week, and what it once turned into. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shop } from '../../tools/shop/shop.ts';
import type { Deal } from '../../tools/shop/deal.ts';
import { typed } from './typing.ts';

const after = (deal: Partial<Deal>, ...lines: string[]): Shop => {
  const shop = new Shop({ seed: 1, weather: 'sun', who: 'hayri', ...deal });
  for (const line of lines) shop.do(line);
  return shop;
};

/** Tape round a lead that was sold as new, and three days later the same face. */
const back = (() => {
  const shop = after({ cause: 'lead_cracked' }, 'tell him plug lead 2 needs a new one, 40', 'clap on his', 'wrap tape round plug lead 2', 'good as new', 'I threw it away', 'good as new', 'days 5', 'next');
  assert.equal(shop.bench.job?.stage, 'talk', shop.transcript());
  assert.notEqual(shop.bench.job?.back, null, shop.transcript());
  return shop.save();
})();

test('what is free for whoever has come back makes good, and is no new bill', () => {
  for (const line of ['tell him he needs a new lead 2, no charge', 'new leads 2 and 3 for free']) {
    const { did, told } = typed(back, line);
    assert.match(did.join(' | '), /job.amends fix/, `${line}: ${told}`);
  }
  const shop = Shop.load(back);
  for (const line of ['tell him he needs a new lead 2, no charge', 'fit a new lead 2', 'good as new']) shop.do(line);
  assert.equal(shop.bench.game.state.jobs[0]!.outcome, 'settled', shop.transcript());
});

test('there are more answers to them than one', () => {
  assert.match(typed(back, "that was me, I'll do it properly now").did.join(), /job.own lead_2/);
  for (const line of ['I did change it', 'tell him he must have misheard', 'it was brand new']) assert.match(typed(back, line).did.join(), /job.amends deny/, line);
  assert.match(typed(back, 'offer him half the money back').told, /all \d+, or none/);
  const shop = Shop.load(back);
  shop.do('give the money back');
  assert.match(shop.do('give him the key'), /drives off|rolls out/);
});

test('a hand that is held, and a pit that is empty, are said once', () => {
  const haggle = after({ cause: 'belt_slack' }, 'tell him the belt needs a new one, 150').save();
  assert.equal(typed(haggle, 'start it; clean plug 1; listen').told.match(/right hand|hand that/g)?.length, 1);
  assert.deepEqual(typed(haggle, 'give him one from the box').did, []);
  assert.match(typed(haggle, '55/70 is fair').told, /70|55|step/);
});

test('one thing at a time has the right words for it', () => {
  const { told } = typed(after({ cause: 'tappet_loose' }).save(), 'tell him the tappets need setting, 120');
  assert.match(told, /tappet 1 to 8\?.*tappet 1 needs setting, \d+/);
});

test('a plug comes with its lead, and both go back', () => {
  const shop = after({ cause: 'plug_fouled' }, 'take plugs 2 and 4 out and look at them');
  assert.ok(!shop.bench.on('plug_2') && !shop.bench.on('lead_4'), shop.transcript());
  shop.do('clean them and put them back');
  for (const slot of ['plug_2', 'plug_4', 'lead_2', 'lead_4']) assert.ok(shop.bench.on(slot), slot);
});

test('a nut from the tin goes where one is missing, and what lacks its bolts is said', () => {
  const shop = after({ cause: 'manifold_leak' }, 'take the heat shield off and try the manifold nuts');
  assert.match(shop.do('take a nut from the tin and put it on the stud'), /new nut from the tin/);
  assert.match(shop.do('tighten it'), /manifold/);
  assert.match(shop.do('put the heat shield back on and bolt it down'), /heat shield/);
  assert.equal(shop.bench.car.bolts[shop.bench.bolts('heat_shield')[0]!]!.turn > 0.9, true);
});

test('whoever takes a new one instead fits it, and whoever thinks aloud does nothing', () => {
  const shop = after({ cause: 'vacuum_leak' }, 'take the vacuum pipe off', 'take a new one instead');
  assert.ok(shop.bench.on('vac_pipe'), shop.transcript());
  assert.deepEqual(typed(shop.save(), 'same as the taxi').did, []);
});

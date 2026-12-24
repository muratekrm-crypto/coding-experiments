/**
 * Somebody types whatever comes into their head, a thousand times. What comes back never says what is
 * wrong, never lets the machinery show, and isn't the same sentence twice.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stream } from '../../src/sim/rng.ts';
import { CAUSES } from '../../tools/shop/deal.ts';
import { Shop } from '../../tools/shop/shop.ts';
import { anything, OF_THE_WEEK, SAYINGS } from './anything.ts';

/** Without the last line, which is only the clock. */
const said = (told: string): string => told.slice(0, told.lastIndexOf('\n'));

/** What nobody could have said who only has eyes, ears, a nose and hands. */
function slips(told: string): string[] {
  const found = CAUSES.filter((cause) => told.includes(cause) || told.includes(cause.replace('_', ' ')));
  for (const wrong of [/\b[a-z]+_[a-z0-9_]+\b/, /undefined|NaN|null|\[object|=>|\$\{/, /\d%|percent/i, /\bcorrect\b/i, /-\d/]) found.push(...told.match(wrong) ?? []);
  // A blade tells tenths of a millimetre. Nothing else in the shop tells more than whole numbers.
  for (const [number] of told.matchAll(/\d+\.\d+/g)) if (!/^[01]\.\d\d?$/.test(number)) found.push(number);
  return found;
}

const day = (cause: string | null, i: number) => {
  const roll = stream({ hands: 1000 + i }, 'hands');
  return { shop: new Shop({ seed: 40 + i, cause }), next: (seen: string) => anything(roll, seen) };
};

test('a thousand things nobody planned', () => {
  const wrong: string[] = [];
  let slowest = 0;
  [...CAUSES, null].forEach((cause, i, all) => {
    const { shop, next } = day(cause, i);
    let [before, seen] = ['', shop.opening];
    for (let n = 0; n < Math.ceil(1000 / all.length); n++) {
      const line = next(seen);
      // What the line costs, not how busy the machine is with other things.
      const began = process.cpuUsage();
      const told = shop.do(line);
      const { user, system } = process.cpuUsage(began);
      slowest = Math.max(slowest, (user + system) / 1000);
      const text = said(told);
      seen = told;
      for (const slip of slips(told)) wrong.push(`${cause}, "${line}" lets out "${slip}":\n${told}`);
      if (text === before) wrong.push(`${cause}, "${line}" says the same twice:\n${told}`);
      if (/  | \.|\.\.(?!\.)|\. [a-z]|^\s*$/.test(text.replaceAll('\n  ', '\n').replaceAll(' … ', ' '))) wrong.push(`${cause}, "${line}" isn't written well:\n${told}`);
      if (!/\[Day \d+, \d+:\d\d · .+\]$/.test(told)) wrong.push(`${cause}, "${line}" doesn't end with the clock:\n${told}`);
      before = text;
    }
  });
  assert.equal(wrong.length, 0, `${wrong.length}:\n${wrong.slice(0, 12).join('\n\n')}`);
  assert.ok(slowest < 2000, `one line took ${Math.round(slowest)} ms`);
});

test('put away and taken out again after every line, it is the same game', () => {
  for (const [i, cause] of ['manifold_leak', 'hose_split'].entries()) {
    const [whole, other] = [day(cause, 100 + i), day(cause, 100 + i)];
    let { shop } = other;
    let seen = shop.opening;
    for (let n = 0; n < 90; n++) {
      const line = whole.next(seen);
      shop = Shop.load(shop.save());
      seen = shop.do(line);
      assert.equal(seen, whole.shop.do(line), `"${line}", the ${n}th`);
    }
    assert.deepEqual(JSON.parse(shop.bench.game.save()), JSON.parse(whole.shop.bench.game.save()));
    assert.deepEqual(shop.bench.book, whole.shop.bench.book);
  }
});

test('the file says what it is and not what is in it', () => {
  const file = new Shop({ seed: 1, cause: 'belt_slack' }).save();
  assert.match(file, /^good as new/);
  assert.ok(!file.includes('belt'));
});

test('everything it offers when it is lost, it knows how to do', () => {
  // On a Monday at noon there is a car over the pit, and somebody at the gate.
  const noon = new Shop({ seed: 5, week: true });
  noon.do('wait 230 minutes');
  assert.ok(noon.week!.waiting.length > 0);
  const saved = noon.save();
  for (const say of new Set(SAYINGS)) {
    const shop = OF_THE_WEEK.includes(say) ? Shop.load(saved) : new Shop({ seed: 5, cause: 'lead_cracked' });
    assert.doesNotMatch(shop.do(say), /scratch your head|don't know how|don't understand|You were with it until|don't know what/, say);
  }
});

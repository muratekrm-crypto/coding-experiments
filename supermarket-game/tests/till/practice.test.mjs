/** Words about keys: for whoever is new here, and for whoever hesitates. */
import { expect, it } from 'vitest';
import { tillKeys, tillLine } from '../../src/ui/till/till.ts';
import { describeOnce } from '../lib/once.mjs';
import { FASTEST, NEEDS, openTill, PRACTISED, SEVEN } from './shop.mjs';

const words = () => tillKeys.value.map(({ does }) => does);

/** Everything that is said about keys while somebody is served, once each. */
async function said(shop, work) {
  const all = new Set();
  const { frame } = shop;
  shop.frame = (...dt) => {
    frame(...dt);
    for (const one of words()) all.add(one);
    for (const { verb } of shop.offers) all.add(`${verb}, at the aim`);
  };
  await work();
  shop.frame = frame;
  return [...all];
}

describeOnce('words about keys at the till', NEEDS, () => {
  it('are there for whoever is new, and gone when they have done it three times', async () => {
    const shop = await openTill({ fps: 30 });
    expect(words()).toEqual(['Step away']);
    const heard = [];
    for (let i = 0; i < 8; i++) {
      shop.visitor(SEVEN.slice(0, 4), { way: i % 2 ? 'card' : 'round' });
      heard.push(await said(shop, () => shop.serve(PRACTISED)));
      shop.run(2.4);
      shop.empty();
    }
    expect(heard[0]).toEqual(expect.arrayContaining(['Scan, or hold and sweep', 'Hold and sweep', 'Give', 'Take back', 'Hand over']));
    expect(heard[1]).toContain('Take the card');
    expect(heard.slice(6)).toEqual([[], []]);
    // The sum is there all the same.
    shop.visitor(SEVEN.slice(0, 4));
    shop.until('goods', () => shop.till.belt.length === 4);
    shop.press('MouseLeft', 0.2);
    expect(tillLine.value).toMatchObject({ about: 'goods', count: 1 });
    expect(words()).toEqual([]);

    // Whoever waits for four seconds is reminded, until they go on.
    shop.run(4.2);
    expect(words()).toEqual(['Scan, or hold and sweep']);
    shop.press('MouseLeft', 0.1);
    expect(words()).toEqual([]);
    shop.sweep();
    shop.until('change', () => shop.stage() === 'cash');
    shop.run(3.5);
    expect(words()).toEqual([]);
    shop.run(0.8);
    expect(words()).toEqual(['Give']);
    shop.count(0.2);
    expect(words()).toEqual([]);
    shop.press('Space', 0.2);
    // While the customer looks for their bag nobody has to do anything.
    shop.run(1.5);
    expect(words()).toEqual([]);
    shop.run(2);
    shop.empty();
    shop.visitor(SEVEN.slice(0, 2), { way: 'card' });
    shop.sweep();
    shop.until('the card on the tray', () => shop.stage() === 'card');
    shop.run(3.5);
    expect(words()).toEqual([]);
    shop.run(0.8);
    expect(words()).toEqual(['Take the card']);
    shop.press('Space', 0.2);
    expect(words()).toEqual([]);
  });

  it('are not said again in another shop', async () => {
    const shop = await openTill();
    shop.visitor(SEVEN.slice(0, 3));
    shop.serve(FASTEST);
    expect(shop.settings.get('known')).toMatchObject({ 'till.scan': 3, 'till.hand_over': 1, 'till.sweep': 1 });
  });

  it('do not lead anybody to hand over an empty hand', async () => {
    const shop = await openTill();
    // One thing for 80 cents, and a florin on the tray.
    shop.visitor(SEVEN.slice(0, 1));
    shop.sweep();
    shop.until('change', () => shop.stage() === 'cash');
    for (const code of ['Space', 'MouseLeft', 'Space']) shop.press(code, 0.3);
    const { x, z } = shop.state.bodies[shop.visit.customer];
    shop.lookAt(x, 1.4, z);
    shop.press('MouseLeft', 0.3);
    expect(shop.stage()).toBe('cash');
    expect(shop.types()).not.toContain('till.mistaken');
    shop.count(0.2);
    shop.press('Space', 0.3);
    expect(shop.types()).toContain('till.paid');
  });
});

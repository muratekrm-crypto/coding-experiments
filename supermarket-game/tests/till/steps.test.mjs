/** Up to the counter and away from it, with E and on foot. */
import { expect, it } from 'vitest';
import { standAt } from '../../src/sim/state/tills.ts';
import { describeOnce } from '../lib/once.mjs';
import { NEEDS, openTill, SEVEN } from './shop.mjs';

const far = ({ state, counter }) => {
  const post = standAt(counter, 'operator');
  return Math.hypot(state.player.x - post.x, state.player.z - post.z);
};
const operator = ({ state, counter }) => state.tills[counter.id].operator;

describeOnce('up to the counter', NEEDS, () => {
  it('E walks the last two metres behind it, and says why it does not from the front', async () => {
    const shop = await openTill({ stands: false });
    const post = standAt(shop.counter, 'operator');
    const { z } = shop.counter;
    // The operator stands on the side away from the street: that way is behind.
    const back = Math.sign(post.z - z);
    shop.place(post.x + 1.5, post.z + back * 0.4, { x: post.x + 0.5, y: 0.9, z });
    shop.run(0.2);
    expect(far(shop)).toBeGreaterThan(1.4);
    expect(shop.offers.find(({ key }) => key === 'KeyE')).toMatchObject({ verb: 'Serve here', unless: null });
    shop.press('KeyE', 0.5);
    expect(operator(shop)).toBe(0);
    shop.run(0.4);
    expect(far(shop)).toBeLessThan(0.1);

    // A step does not count as leaving, walking on does.
    shop.down('KeyS');
    shop.run(0.2);
    shop.up('KeyS');
    shop.run(0.1);
    expect(operator(shop)).toBe(0);
    shop.down('KeyS');
    shop.run(0.6);
    shop.up('KeyS');
    expect(operator(shop)).toBe(null);

    shop.place(post.x, z - back * 1.2, { x: post.x, y: 0.9, z });
    shop.run(0.2);
    shop.press('KeyE', 0.5);
    expect(operator(shop)).toBe(null);

    // Behind it, with the back to it: once somebody waits, it does not matter where one looks.
    shop.place(post.x + 1, post.z, { x: post.x + 1, y: 1.6, z: post.z + back * 3 });
    shop.press('KeyE', 0.5);
    expect(operator(shop)).toBe(null);
    shop.visitor(SEVEN.slice(0, 2));
    shop.press('KeyE', 0.5);
    expect(operator(shop)).toBe(0);
  });
});

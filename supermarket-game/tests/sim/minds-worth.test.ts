/**
 * What the player can do about it, and what a full shop costs, on days that are compared with each other. One day of each is
 * enough here to see a mistake; the long tables come from tools/lab-attention.mjs, and what came out is in docs/balance.md.
 */
import { describe, expect, it } from 'vitest';
import { visitorsFor } from '../../src/sim/systems/arrivals';
import { describeOnce, SIM } from '../lib/once.mjs';
import { busyShop, carelessGoods, carelessLamps, hireClerks, labShop, quietGoods, salesOf, startShop, swapStands, TEA, thoughtfulGoods, tryOut } from './minds-lab';
import { must } from './shop-helpers';

declare const process: { cpuUsage(since?: { user: number }): { user: number } };

describeOnce('days compared with each other', [...SIM, 'tests/sim'], () => {
  describe('what the player can do about it shows within a day', () => {
    const sell = (shop: Parameters<typeof tryOut>[0], days = 1) => tryOut(shop, { days, seed: 3 });

    it('tea at eye level sells several times what it sells on the floor', () => {
      const [atEyeLevel, onFloor] = [quietGoods(), quietGoods()];
      for (const i of [0, 1]) swapStands(onFloor, [2, `3:${i}`], [2, `0:${i}`]);
      const [many, few] = [atEyeLevel, onFloor].map((goods) => salesOf(sell(labShop(goods)), TEA).adults);
      expect(many).toBeGreaterThan(8);
      expect(many).toBeGreaterThan(few! * 2);
    });

    it('the same goods earn far more in a thoughtful layout than in a careless one', () => {
      const [careless, thoughtful] = [sell(labShop(carelessGoods(), { lamps: carelessLamps }), 2), sell(labShop(thoughtfulGoods()), 2)];
      expect(thoughtful.cents / careless.cents).toBeGreaterThan(1.3);
      expect(thoughtful.cents / careless.cents).toBeLessThan(2.8);
    });
  });

  it('a shop full of people costs little: a day with 150 customers takes seconds, not minutes', () => {
    const sim = startShop(busyShop(), { seed: 7, day: 57 });
    sim.state.arrivals.visitors = 150 / visitorsFor(sim);
    must(sim, { type: 'shop.open' });
    hireClerks(sim);
    for (let i = 0; i < 900; i++) sim.tick();
    expect(Object.values(sim.state.shoppers).length).toBeGreaterThan(15);
    // The best of several rounds, in time of this program alone, because others run on this machine. In the lab the
    // whole day is measured.
    let best = Infinity;
    for (let round = 0; round < 8; round++) {
      const start = process.cpuUsage();
      for (let i = 0; i < 40; i++) sim.tick();
      best = Math.min(best, process.cpuUsage(start).user / 1000 / 40);
      sim.drain();
    }
    expect(best).toBeLessThan(2.5);
  });
});

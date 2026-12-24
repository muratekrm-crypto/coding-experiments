/** Somebody is there before the sign is turned, and comes in when it is. */
import { describe, expect, it } from 'vitest';
import { arrivals } from '../../src/data/minds';
import { hashState, loadSim } from '../../src/sim/kernel';
import type { NewGame, Sim } from '../../src/sim/types';
import { wasLastGuest } from '../../src/sim/systems/arrivals';
import { firstMorning, labShop, quietGoods, startShop } from './minds-lab';
import { must } from './shop-helpers';

const { window, apart } = arrivals.early;
const start = (game: Partial<NewGame> = {}, name = 50): Sim => {
  const sim = startShop(game.day === 1 ? firstMorning() : labShop(quietGoods()), { seed: 4, ...game });
  sim.state.town.reputation = name;
  return sim;
};
const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) sim.tick();
};
const outside = (sim: Sim) => Object.values(sim.state.shoppers).flatMap(({ id }) => sim.state.bodies[id] ?? []);
const atOurs = (sim: Sim) => outside(sim).filter(({ x, z }) => x < 5 && z < 1.4);

/** Turns the sign, and says after how many seconds each of those who were there came in. */
function letIn(sim: Sim): number[] {
  must(sim, { type: 'shop.open' });
  const waiting = new Set(Object.keys(sim.state.shoppers).map(Number));
  sim.drain();
  const seconds: number[] = [];
  for (let i = 1; i <= 200; i++) {
    sim.tick();
    for (const event of sim.drain()) if (event.type === 'shopper.entered' && waiting.has(event.id)) seconds.push(i / 10);
  }
  expect(seconds).toHaveLength(waiting.size);
  return seconds;
}

describe('before the sign is turned', () => {
  it('on the first morning somebody comes up to the window, looks in, and is the first inside', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const sim = start({ seed, day: 1 });
      run(sim, 20);
      expect(outside(sim)).toHaveLength(1);
      expect(atOurs(sim)).toHaveLength(0);
      run(sim, 28);
      const [body] = atOurs(sim);
      expect(body).toBeDefined();
      expect(Math.abs(Math.abs(body!.heading) - Math.PI)).toBeLessThan(0.2);
      const seen = new Set<string>();
      for (let i = 0; i < 600; i++) {
        sim.tick();
        if (body!.gesture) seen.add(body!.gesture.kind);
      }
      expect(seen).toContain('look');
      expect(letIn(sim)[0]).toBeLessThan(8);
    }
  });

  it.each([[0, 45, 0], [0.5, 45, 0], [3, 50, 0], [60, 40, 0], [60, 50, 1], [60, 60, 2], [600, 60, 2]])('after %d seconds with a good name of %d there are %d at the window, and the bell rings in time', (seconds, name, many) => {
    for (const seed of [1, 2]) {
      const sim = start({ seed }, name);
      run(sim, seconds);
      expect(atOurs(sim)).toHaveLength(many);
      const [first, second] = outside(sim);
      if (first && second) expect(Math.hypot(first.x - second.x, first.z - second.z)).toBeGreaterThan(apart - 0.2);
      expect(Math.min(...letIn(sim))).toBeLessThan(8);
    }
  });

  it('they stand where nothing else stands, also when the delivery has not been taken in', () => {
    const sim = start({ day: 1 });
    run(sim, 60);
    for (const { x, z } of atOurs(sim)) {
      expect(window.x.some((free) => Math.abs(free - x) < 0.3)).toBe(true);
      expect(z).toBeGreaterThan(0.6);
    }
  });

  it('they want what there is when the sign is turned, not what there was when they came', () => {
    const sim = start();
    run(sim, 5);
    expect(Object.values(sim.state.shoppers).map(({ needs }) => needs)).toEqual([[]]);
    must(sim, { type: 'shop.open' });
    for (const { needs } of Object.values(sim.state.shoppers)) expect(needs.length).toBeGreaterThan(0);
  });

  it('nobody, if the test wants to be alone', () => {
    const sim = start({ visitors: 0 });
    run(sim, 30);
    expect(sim.state.shoppers).toEqual({});
  });

  it('it goes on in the same way after loading, before and after the sign', () => {
    const sim = start({}, 60);
    run(sim, 12);
    const other = loadSim(JSON.parse(JSON.stringify(sim.state)));
    for (const one of [sim, other]) {
      run(one, 20);
      must(one, { type: 'shop.open' });
      run(one, 60);
    }
    expect(hashState(other.state)).toBe(hashState(sim.state));
    const third = loadSim(JSON.parse(JSON.stringify(sim.state)));
    for (const one of [sim, third]) run(one, 60);
    expect(hashState(third.state)).toBe(hashState(sim.state));
  });

  it('whether the sign is turned at once or at noon, the first is there, and nobody comes before the clock says so', () => {
    const sim = start({}, 60);
    run(sim, 30);
    must(sim, { type: 'clock.set', time: 12 * 3600 });
    expect(letIn(sim)[0]).toBeLessThan(8);
    for (const { time } of sim.state.arrivals.plan) expect(time).toBeGreaterThan(11.4 * 3600);
  });
});

describe('the last guest', () => {
  it('has gone when nobody is expected and nobody is about, and not before the shop is open or after it has closed', () => {
    const sim = start({ day: 1 });
    expect(wasLastGuest(sim.state)).toBe(false);
    must(sim, { type: 'shop.open' });
    run(sim, 1);
    sim.state.arrivals.plan = [];
    expect(wasLastGuest(sim.state)).toBe(false);
    for (const shopper of Object.values(sim.state.shoppers)) shopper.doing = 'away';
    // On a day on which nobody has come at all it says nothing.
    expect(wasLastGuest(sim.state)).toBe(false);
    sim.state.stats.today.visitors = 1;
    expect(wasLastGuest(sim.state)).toBe(true);
    must(sim, { type: 'shop.close' });
    expect(wasLastGuest(sim.state)).toBe(false);
  });
});

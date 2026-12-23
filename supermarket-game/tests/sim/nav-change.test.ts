/** Shelves that are moved while people walk, people who leave the world, and worlds that are saved. */
import { describe, expect, it } from 'vitest';
import { loadSim } from '../../src/sim/kernel';
import { roomAt } from '../../src/sim/nav/floor';
import type { Sim } from '../../src/sim/types';
import { audit } from '../../src/test/audit';
import { startPreset } from '../../src/test/presets';
import { arrivals, aisle, bodyOf, deepest, play, put, send, shopWith } from './nav-helpers';
import { must, withOutside } from './shop-helpers';
import { startCrowd, wanderers } from './walk-lab';
import { systems } from '../../src/sim/systems/index';

/** Puts a shelf somewhere without asking whether it may stand there. */
function drop(sim: Sim, piece: number, x: number, z: number): void {
  Object.assign(sim.state.shop.furniture[piece]!, { x, z });
  // Any purchase tells the world that the layout has changed. The first lamp hangs elsewhere already.
  const lamps = Object.values(sim.state.shop.furniture).filter(({ kind }) => kind === 'pendant_lamp').length;
  must(sim, { type: 'furniture.buy', kind: 'pendant_lamp', x: 7.25 - lamps / 2, z: -5.25, rot: 0 });
  sim.drain();
}

describe('a shelf that is moved', () => {
  it('sends people another way', () => {
    const sim = shopWith([...aisle(1), { kind: 'low_aisle_shelf', x: 6.5, z: -5.5 }]);
    const id = put(sim, 1.5, -0.7, { heading: Math.PI });
    send(sim, id, { to: 'point', x: 1.5, z: -5.2 });
    play(sim, 60, () => bodyOf(sim, id).z < -1.8);
    // Closes the aisle in front of it: the way back and round is about ten metres.
    drop(sim, 9, 1.5, -4);
    const events = play(sim, 250, (all) => arrivals(all).length > 0, () => {
      const { x, z } = bodyOf(sim, id);
      expect(roomAt(sim.derived.walkFloor, x, z)).toBeGreaterThan(0.1);
    });
    expect(events.at(-1)!.tick).toBeGreaterThan(100);
  });

  it('is followed by whoever looks at it', () => {
    const sim = startPreset('slice', { bot: true });
    const id = put(sim, 3.2, -1.4);
    send(sim, id, { to: 'slot', slot: '5:0:0' });
    play(sim, 60, (all) => arrivals(all).length > 0);
    const { x, z } = bodyOf(sim, id);
    const shelf = sim.state.shop.furniture[5]!;
    drop(sim, 5, shelf.x + 2, shelf.z);
    play(sim, 100, (all) => arrivals(all).length > 0);
    expect(bodyOf(sim, id).x - x).toBeCloseTo(2, 0);
    expect(Math.abs(bodyOf(sim, id).z - z)).toBeLessThan(0.8);
  });

  it.each([[0.28, 0], [0.28, 3], [0.5, 1]])('lets those come out on foot whom it lands on: radius %d, and %i beside them', (radius, others) => {
    const sim = startPreset('slice', { bot: true });
    const id = put(sim, 4, -2, { radius });
    for (let i = 0; i < others; i++) put(sim, 4 + Math.sin(i * 2) * 0.9, -2 + Math.cos(i * 2) * 0.9);
    drop(sim, 5, 4, -2);
    expect(play(sim, 1, () => true)).toContainEqual(expect.objectContaining({ type: 'walk.rescued', id, from: { x: 4, z: -2 } }));
    let { x, z } = bodyOf(sim, id);
    play(sim, 40, () => sim.state.walking.walks[id]!.out === null, () => {
      const body = bodyOf(sim, id);
      // Nobody ever sees somebody jump.
      expect(Math.hypot(body.x - x, body.z - z)).toBeLessThan(0.1);
      ({ x, z } = body);
      expect(deepest(sim)).toBeLessThan(0.1);
    });
    expect(roomAt(sim.derived.walkFloor, x, z)).toBeGreaterThan(0.15);
    expect(Math.hypot(x - 4, z + 2)).toBeLessThan(1.3);
  });

  it('never shuts anybody in', () => {
    const sim = shopWith([...aisle(1), { kind: 'low_aisle_shelf', x: 6.5, z: -5.5 }, { kind: 'low_aisle_shelf', x: 5.5, z: -5.5 }]);
    const id = put(sim, 1.5, -3);
    drop(sim, 9, 1.5, -4.5);
    drop(sim, 10, 1.5, -1.5);
    play(sim, 5, (all) => all.some((event) => event.type === 'walk.rescued' && event.id === id));
    send(sim, id, { to: 'away' });
    play(sim, 600, (all) => arrivals(all).length > 0);
  });
});

describe('the edge of the world', () => {
  it('throws nobody back who walks up to it', () => {
    const sim = startPreset('slice', { bot: true });
    const id = put(sim, 35.25, 11.97, { speed: 0.8 });
    send(sim, id, { to: 'away', way: 'left' });
    let { x, z } = bodyOf(sim, id);
    for (let t = 0; t < 30; t++) {
      sim.tick();
      const body = bodyOf(sim, id);
      expect(Math.hypot(body.x - x, body.z - z)).toBeLessThan(0.25);
      ({ x, z } = body);
    }
  });
});

describe('somebody who leaves the world', () => {
  it('leaves behind what is ours, and what is not paid for is lost', () => {
    const sim = startPreset('slice', { bot: true }, { systems: withOutside });
    const { id: carton, at } = Object.values(sim.state.shop.cartons).find((one) => one.at.where === 'floor')!;
    if (at.where !== 'floor') throw new Error('It stands somewhere else');
    const worker = put(sim, at.x, at.z + 0.6, { role: 'staff' });
    must(sim, { type: 'carton.take', carton, by: worker });
    const { id: thief } = must(sim, { type: 'test.enter', x: 1.5, z: -5 });
    must(sim, { type: 'slot.take', slot: '3:0:0', count: 3, into: 'basket', by: thief });
    must(sim, { type: 'slot.take', slot: '3:1:0', by: thief });
    const { id: buyer } = must(sim, { type: 'test.enter', x: 1.5, z: -5 });
    must(sim, { type: 'slot.take', slot: '3:0:0', count: 2, into: 'basket', by: buyer });
    must(sim, { type: 'test.checkout', customer: buyer });
    sim.drain();

    for (const id of [worker, thief, buyer]) must(sim, { type: 'body.remove', id });
    expect(sim.state.shop.cartons[carton]).toMatchObject({ at: { where: 'floor' } });
    const lost = sim.drain().filter(({ type }) => type === 'goods.lost');
    expect(lost).toHaveLength(2);
    expect(lost).toEqual(expect.arrayContaining([
      expect.objectContaining({ product: 'millrace_sugar', count: 3, why: 'stolen' }),
      expect.objectContaining({ product: 'fennimore_breakfast_tea', count: 1, why: 'stolen' }),
    ]));
    expect(sim.state.stats.ever.millrace_sugar).toMatchObject({ lost: 3, sold: 2 });
    expect(audit(sim)).toEqual([]);
    expect(sim.state.walking.walks).toEqual({});
  });
});

describe('a day', () => {
  const run = (sim: Sim, ticks: number) => {
    const events: unknown[] = [];
    for (let t = 0; t < ticks; t++) {
      sim.tick();
      events.push(...sim.drain());
    }
    return events;
  };
  const crowd = { shoppers: 20, wide: 0.1, rebuild: 90 };

  it('goes on from a save as if nothing had happened, in the middle of the crowd', () => {
    const sim = startCrowd(crowd, 5);
    run(sim, 250);
    const saved = JSON.stringify(sim.state);
    const loaded = loadSim(JSON.parse(saved), { systems: [...systems, wanderers] });
    expect(run(loaded, 200)).toEqual(run(sim, 200));
    expect(JSON.stringify(loaded.state)).toBe(JSON.stringify(sim.state));
  });

  it('is the same with the same seed, and another one with another', () => {
    const [a, b, c] = [5, 5, 6].map((seed) => {
      const sim = startCrowd(crowd, seed);
      run(sim, 150);
      return JSON.stringify(sim.state.bodies);
    });
    expect(b).toBe(a);
    expect(c).not.toBe(a);
  });
});

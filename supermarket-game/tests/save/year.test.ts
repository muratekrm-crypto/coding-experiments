/** The largest shop there is, after a year with customers: how much room a copy takes, and how long the page is busy with it. */
import { expect, it } from 'vitest';
import { products } from '../../src/data/index';
import { loadSim } from '../../src/sim/kernel';
import { frontOf, slotId } from '../../src/sim/state/shop';
import { count } from '../../src/sim/systems/stats';
import { DONE, type SimSystem } from '../../src/sim/types';
import { encode, encodeNow } from '../../src/save/codec';
import { revive } from '../../src/save/revive';
import { audit } from '../../src/test/audit';
import { startPreset } from '../../src/test/presets';
import { must, withOutside } from '../sim/shop-helpers';
import { headerFor } from './helpers';

declare module '../../src/sim/types' {
  interface CommandMap {
    /** Everybody looks at everything. */
    'test.look': { times: number };
  }
}

const eyes: SimSystem = {
  id: 'eyes',
  part: 'attention',
  commands: {
    'test.look'(c, { times }) {
      for (const { id, slots } of Object.values(c.state.shop.furniture)) {
        slots.forEach((level, l) =>
          level.forEach(({ product }, i) => {
            if (!product) return;
            count(c, 'looks', product, slotId(id, l, i), times + ((id * 7 + l) % 13));
            count(c, 'noticed', product, slotId(id, l, i), 3 + ((id + i) % 5));
          }),
        );
      }
      return DONE;
    },
  },
};

const DAYS = 56;
/** Milliseconds: the longest time in which the page cannot draw, and the time for the whole copy. */
const LONGEST_STEP = 4;
const LONGEST_WRITE = 30;
const LARGEST = 300_000;
/** Characters: a picture as the renderer will make it. */
const PICTURE = `data:image/jpeg;base64,${'q7Zk'.repeat(5000)}`;

/**
 * Best of several rounds, because other programs run on this machine. While it is so busy that `isGood` is not true, it
 * takes more of them: code that is too slow is too slow in every single one.
 */
async function best(rounds: number, turn: () => Promise<number>, isGood: (time: number) => boolean = () => true): Promise<number> {
  let time = Infinity;
  for (let i = 0; i < rounds || (i < 300 && !isGood(time)); i++) time = Math.min(time, await turn());
  return time;
}

it('a year-old shop is small and quickly written', { timeout: 60_000 }, async () => {
  const sim = loadSim(startPreset('full_shop', { bot: true }).state, { systems: [...withOutside, eyes] });
  const shelves = Object.values(sim.state.shop.furniture).filter(({ slots }) => slots.some((level) => level.length > 0));
  for (let day = 0; day < DAYS; day++) {
    must(sim, { type: 'shop.open' });
    must(sim, { type: 'test.look', times: 40 });
    for (let customer = 0; customer < 40; customer++) {
      const { id } = must(sim, { type: 'test.enter', x: 6.5, z: -1 });
      const piece = shelves[(day * 40 + customer * 3) % shelves.length]!;
      const level = piece.slots.findIndex((slots) => slots.some((slot) => slot.count > 1));
      if (level >= 0) {
        const index = piece.slots[level]!.findIndex((slot) => slot.count > 1);
        const { x, z } = frontOf(piece, level, index);
        sim.do({ type: 'body.place', body: { id, x, z } });
        if (sim.do({ type: 'slot.take', slot: slotId(piece.id, level, index), into: 'basket', by: id }).ok) must(sim, { type: 'test.checkout', customer: id });
      }
      must(sim, { type: 'test.leave', body: id });
    }
    must(sim, { type: 'clock.set', phase: 'evening' });
    must(sim, { type: 'day.end' });
    sim.drain();
  }
  expect(audit(sim)).toEqual([]);

  const { state } = sim;
  const header = headerFor(state, { picture: PICTURE });
  let size = 0;
  /** Every step at its best, for they are the same ones every time: hardly ever is a whole round spared by the other programs. */
  const steps: number[] = [];
  const longest = () => Math.max(...steps);
  /** The one step that cannot be divided. On a machine with other work to do it takes longer, and so may the others. */
  let asOne = Infinity;
  const whole = await best(12, async () => {
    const start = performance.now();
    let since = start;
    let number = 0;
    const step = () => {
      steps[number] = Math.min(steps[number] ?? Infinity, performance.now() - since);
      number++;
    };
    const line = JSON.stringify(state);
    asOne = Math.min(asOne, performance.now() - start);
    const text = await encode(header, line, async () => {
      step();
      since = performance.now();
    });
    step();
    size = text.length;
    return performance.now() - start;
  }, (time) => time < LONGEST_WRITE && longest() < LONGEST_STEP);
  const longestAllowed = Math.max(LONGEST_STEP, 1.6 * asOne);
  const leaving = await best(12, async () => {
    const start = performance.now();
    encodeNow(header, JSON.stringify(state));
    return performance.now() - start;
  });
  const text = await encode(header, JSON.stringify(state));
  const opening = await best(5, async () => {
    const start = performance.now();
    await revive(text);
    return performance.now() - start;
  });
  // Shown if one of them is too much.
  const ms = (time: number) => `${time.toFixed(1)} ms`;
  const json = JSON.stringify(state).length;
  const numbers = `${products.all.length} products: ${json} characters, ${size} packed; write ${ms(whole)}, longest of ${steps.length} steps ${ms(longest())} (${ms(asOne)} for one that is whole), at once ${ms(leaving)}, open ${ms(opening)}`;
  expect(size, numbers).toBeLessThan(LARGEST);
  expect(whole, numbers).toBeLessThan(LONGEST_WRITE);
  expect(longest(), numbers).toBeLessThan(longestAllowed);
});

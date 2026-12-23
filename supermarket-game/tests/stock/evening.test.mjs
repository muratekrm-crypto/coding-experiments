/**
 * An evening at the shelves, against the clock of the game: with the events of a real mouse and a real keyboard, and at
 * the speed of a hand. Each time the aim goes somewhere it takes about a third of a second, and it rests a moment before
 * a press.
 */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { sitDown } from '../game/driver.mjs';
import { describeOnce, SIM } from '../lib/once.mjs';

const PEAS = 'vob_garden_peas';
const TEA = 'fennimore_breakfast_tea';
/** The right one of the two wall shelves of the slice. */
const SHELF = 4;

describeOnce('stocking by hand', [...SIM, 'src/game', 'src/render/goods', 'src/render/hands', 'src/ui', 'src/modules.ts', 'src/app.ts', 'tests/stock/evening.test.mjs', 'tests/game/driver.mjs'], () => {
  let hand;
  let seconds = 0;
  beforeAll(async () => {
    hand = await sitDown({ width: 640, height: 400 });
  }, 60_000);
  afterAll(async () => {
    expect(hand.problems).toEqual([]);
    expect(await hand.errors()).toEqual([]);
    await hand.close();
  });

  const wait = async (time) => {
    const pictures = Math.max(1, Math.round(time * 60));
    seconds += pictures / 60;
    await hand.step(pictures);
  };

  /** The view goes there in one movement that starts and stops softly. */
  async function aim(x, y, z, time = 0.3) {
    const { eye, heading, pitch } = await hand.now();
    const to = { heading: Math.atan2(x - eye.x, z - eye.z), pitch: Math.atan2(y - eye.y, Math.hypot(x - eye.x, z - eye.z)) };
    const turn = Math.atan2(Math.sin(to.heading - heading), Math.cos(to.heading - heading));
    const steps = Math.round(time * 20);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const way = t * t * (3 - 2 * t);
      await hand.face(heading + turn * way, pitch + (to.pitch - pitch) * way);
    }
    // The movements above have cost pictures of their own; what counts is that a hand needs so long.
    seconds += time;
    await wait(0.08);
  }

  async function press(button, time = 0.05) {
    await hand.page.mouse.down({ button });
    await wait(time);
    await hand.page.mouse.up({ button });
  }

  const slot = (id) => hand.page.evaluate((name) => {
    const [piece, level, index] = name.split(':').map(Number);
    const { product, count } = __sc.state().shop.furniture[piece].slots[level][index];
    return { product, count };
  }, id);
  const unitsOf = (product) => hand.page.evaluate((wanted) => {
    const { shop } = __sc.state();
    const all = [...Object.values(shop.furniture).flatMap((piece) => piece.slots.flat()), ...Object.values(shop.cartons)];
    return all.reduce((sum, one) => sum + (one.product === wanted ? one.count : 0), 0);
  }, product);

  it('fills an empty wall shelf from ten cartons in less than forty seconds', { timeout: 120_000 }, async () => {
    // Beside the shelf stand ten cartons, three on top of each other, as one would put them there.
    const at = await hand.page.evaluate(([shelf, product]) => {
      const { shop } = __sc.state();
      for (const one of shop.furniture[shelf].slots.flat()) Object.assign(one, { product: null, count: 0, pulled: 0, batches: [] });
      const model = Object.values(shop.cartons).find((one) => one.product === product);
      for (const id of Object.keys(shop.cartons)) delete shop.cartons[id];
      const high = 0.212;
      return Array.from({ length: 10 }, (_, i) => {
        const place = { where: 'floor', x: 3.35 + Math.floor(i / 3) * 0.5, y: (i % 3) * high, z: -4.9, heading: 0 };
        shop.cartons[900 + i] = { ...model, id: 900 + i, count: 12, open: false, batches: [], at: place };
        return place;
        // The nearest first, and from the top.
      }).toSorted((a, b) => a.x - b.x || b.y - a.y);
    }, [SHELF, PEAS]);
    await hand.page.evaluate(() => __sc.player.place(2.75, -4.45, Math.PI, -0.3));
    await hand.step(30);
    const before = await unitsOf(PEAS);
    seconds = 0;
    const log = [];
    for (let i = 0; i < 10; i++) {
      const { x, y, z } = at[i];
      await aim(x, y + 0.12, z);
      await press('left');
      const [level, index] = [Math.floor(i / 2), i % 2];
      const [px, py] = [2.265 + index * 0.47, 0.14 + level * 0.38];
      await aim(px, py + 0.12, -5.6);
      // It opens and pours in one go. One looks at the shelf meanwhile, and lets go when the carton is empty.
      await press('left', 1.75);
      if (i < 8) await press('left');
      // Under the arm is no room for more: the last two go to the floor.
      else await hand.key('KeyQ', 0.05);
      await wait(0.1);
      log.push(`${level}:${index} ${(await slot(`${SHELF}:${level}:${index}`)).count} ${seconds.toFixed(1)}`);
    }
    const counts = [];
    for (let i = 0; i < 10; i++) counts.push(await slot(`${SHELF}:${Math.floor(i / 2)}:${i % 2}`));
    expect(counts, log.join('\n')).toEqual(Array.from({ length: 10 }, () => ({ product: PEAS, count: 12 })));
    expect(await unitsOf(PEAS)).toBe(before);
    expect(seconds, log.join('\n')).toBeLessThan(40);
  });

  it('moves the tea from the floor to the height of the eyes in less than five seconds', { timeout: 60_000 }, async () => {
    await hand.page.evaluate(([shelf, tea, peas]) => {
      __sc.newGame({ preset: 'slice' });
      const { slots } = __sc.state().shop.furniture[shelf];
      Object.assign(slots[0][0], { product: tea, count: 24, pulled: 0, batches: [] });
      Object.assign(slots[3][0], { product: peas, count: 30, pulled: 0, batches: [] });
      Object.assign(slots[3][1], { product: null, count: 0, pulled: 0, batches: [] });
      __sc.player.place(2.4, -4.5, Math.PI, -0.3);
    }, [SHELF, TEA, PEAS]);
    await hand.step(30);
    const before = [await unitsOf(TEA), await unitsOf(PEAS)];

    // Onto a free place.
    seconds = 0;
    await aim(2.265, 0.25, -5.6);
    await press('right');
    await wait(0.1);
    await aim(2.735, 1.4, -5.6);
    await press('left');
    const free = seconds;
    expect(await slot(`${SHELF}:3:1`)).toEqual({ product: TEA, count: 24 });
    await wait(0.6);

    // And the peas beside it to where the tea is now: both change places.
    seconds = 0;
    await aim(2.265, 1.4, -5.6);
    await press('right');
    await wait(0.1);
    await aim(2.735, 1.4, -5.6);
    await press('left');
    expect(await slot(`${SHELF}:3:0`)).toEqual({ product: TEA, count: 24 });
    expect(await slot(`${SHELF}:3:1`)).toEqual({ product: PEAS, count: 30 });
    expect(free).toBeLessThan(5);
    expect(seconds).toBeLessThan(2);
    expect([await unitsOf(TEA), await unitsOf(PEAS)]).toEqual(before);
  });
});

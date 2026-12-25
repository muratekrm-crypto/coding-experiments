/** Three days in a row by the hands of the first person, from the pavement to bed and again, and what the evening does by itself. */
import { signal } from '@preact/signals';
import { expect, it } from 'vitest';
import type { Module } from '../../src/app';
import { createDay } from '../../src/game/day/module';
import { duskAt, morningAt, QUIET } from '../../src/game/day/hours';
import { furniture, products } from '../../src/data/index';
import { goRound, prepareTitle, titleGame } from '../../src/game/day/title';
import { createSim } from '../../src/sim/kernel';
import type { Screen } from '../../src/ui/screens/stack';
import { createStack } from '../../src/ui/screens/stack';
import { startLab, type Lab } from '../game/lab';
import { hireClerks } from '../sim/minds-lab';
import { must } from '../sim/shop-helpers';

interface Evening extends Lab {
  readonly screens: string[];
  close(id: string): void;
  played: string[];
}

/** The lab with a stack of pages, a shop that is saved, and a day around it. */
async function startDays(preset: string): Promise<Evening> {
  const stack = createStack(() => undefined);
  const played: string[] = [];
  let taken: { value: boolean } | null = null;
  const parts: Module = {
    id: 'parts',
    init(ctx) {
      taken = ctx.ui.pointer.taken as unknown as { value: boolean };
      const follow = () => void (taken && (taken.value = stack.open.peek().some(({ walks }) => !walks)));
      Object.assign(ctx.ui, {
        screens: stack.open, closeAll: () => (stack.closeAll(), follow()), close: (id: string) => (stack.close(id), follow()),
        show: (screen: Screen) => (stack.show(screen), follow()), slip: () => undefined,
      });
      Object.assign(ctx.ui.hud, { note: signal(null), shown: signal(true), wake: () => undefined });
      Object.assign(ctx, {
        save: { current: signal('ours'), shops: signal([]), now: () => Promise.resolve(true) }, music: { page: (page: string | null) => played.push(`page ${page}`), sting: () => undefined },
        audio: { play: (sound: string) => void played.push(sound), door: () => undefined, listenFrom: () => undefined },
      });
    },
  };
  const lab = await startLab(preset, [parts, createDay()]);
  // Asked anew each time: Object.assign would copy the pages of this moment.
  Object.defineProperty(lab, 'screens', { get: () => stack.open.peek().map(({ id }) => id) });
  return Object.assign(lab, { played, close: (id: string) => lab.app.ctx.ui.close(id) }) as Evening;
}

/** What happens behind the eyelids is a promise. */
async function pass(lab: Evening, seconds: number): Promise<void> {
  for (let i = 0; i < Math.ceil(seconds * 10); i++) {
    lab.run(0.1);
    await Promise.resolve();
    await Promise.resolve();
  }
}

/** The hours in which the shop is open, without pictures. */
function trade(lab: Evening): void {
  const { app } = lab;
  hireClerks(app.ctx.sim);
  for (let i = 0; app.ctx.sim.state.clock.phase !== 'evening'; i++) {
    if (i > 12_000) throw new Error('Somebody never leaves');
    app.tick();
  }
}

it('goes from morning to morning three times, by the sign, the clipboard and the stairs', { timeout: 60_000 }, async () => {
  const lab = await startDays('day1');
  const { ctx } = lab.app;
  for (const day of [1, 2, 3]) {
    expect(ctx.sim.state.clock).toMatchObject({ day, phase: 'morning' });
    lab.place(6.5, -0.9, { x: 6.5, y: 1.74, z: 0.2 });
    lab.run(0.2);
    lab.tap('MouseLeft');
    expect(ctx.sim.state.clock.phase, `the sign on day ${day}`).toBe('open');

    lab.place(6.3, -4.9);
    trade(lab);
    expect(ctx.day.sheet).toBe('none');
    // A last quiet, and then the till begins by itself and the sheet is in sight.
    await pass(lab, QUIET - 0.5);
    expect(lab.screens).toEqual([]);
    await pass(lab, 1);
    expect(lab.screens).toEqual(['day_sheet']);
    lab.close('day_sheet');
    expect(ctx.day.sheet).toBe('torn');

    lab.tap('Tab');
    expect(lab.screens).toEqual(['order']);
    must(ctx.sim, { type: 'order.write', product: 'vob_garden_peas', cartons: 3 });
    must(ctx.sim, { type: 'order.send' });
    lab.close('order');

    lab.place(1.2, -8, { x: -0.2, y: 1.2, z: -8 });
    lab.run(0.2);
    lab.tap('KeyE');
    await pass(lab, 0.5);
    expect(lab.screens).toEqual(['lids']);
    // In the night nobody walks.
    const { x, z } = ctx.sim.state.player;
    lab.down('KeyW');
    await pass(lab, 1);
    lab.up('KeyW');
    expect(ctx.sim.state.player).toMatchObject({ x, z });
    await pass(lab, 10);
    expect(lab.screens).toEqual([]);
  }
  expect(ctx.sim.state.clock).toMatchObject({ day: 4, phase: 'morning' });
  // What was ordered stands outside, every time, and paid for.
  const { arrived } = ctx.sim.state.stats.ever['vob_garden_peas'] ?? { arrived: 0 };
  expect(arrived).toBeGreaterThanOrEqual(9 * products.get('vob_garden_peas').carton);
  // Every night all lamps, and the one upstairs last. Nobody touched a switch for that: they burn as before.
  const lamps = Object.values(ctx.sim.state.shop.furniture).filter(({ kind }) => furniture.get(kind).lamp);
  expect(lamps.length).toBeGreaterThan(0);
  expect(lamps.every(({ on }) => on)).toBe(true);
  expect(lab.played.filter((sound) => sound === 'switch_off')).toHaveLength(3 * (lamps.length + 1));

  expect(lab.played.filter((sound) => sound === 'letterbox')).toHaveLength(1);
  // This is the first morning with something on the mat. Whoever picks it up has the clipboard in the hand.
  lab.place(6.4, -1.3, { x: 6.4, y: 0, z: -0.4 });
  lab.run(0.2);
  expect(ctx.player.aim).toMatchObject({ target: { kind: 'post' } });
  expect(lab.offers.map(({ verb }) => verb)).toEqual(['Pick it up']);
  lab.tap('MouseLeft');
  // The hand holds it up now, and no words lie on it.
  lab.run(0.05);
  expect(lab.offers).toEqual([]);
  await pass(lab, 1);
  expect(lab.screens).toEqual(['order']);
  lab.close('order');
  await pass(lab, 0.3);
  expect(ctx.player.aim?.target?.kind).not.toBe('post');
  expect(ctx.log.errors()).toEqual([]);
});

it('lets somebody who is elsewhere finish, and prints without them', async () => {
  const lab = await startDays('day1');
  const { ctx } = lab.app;
  must(ctx.sim, { type: 'shop.open' });
  must(ctx.sim, { type: 'shop.close' });
  lab.place(1.5, -1.5);
  await pass(lab, QUIET + 6);
  expect([ctx.sim.state.clock.phase, ctx.day.sheet, lab.screens]).toEqual(['evening', 'ready', []]);
  expect(lab.played.filter((sound) => sound === 'ui_print').length).toBeGreaterThan(20);
  lab.place(6.6, -4.9, { x: 7.2, y: 1.15, z: -3.9 });
  lab.run(0.2);
  expect(lab.offers.map(({ verb }) => verb)).toContain('Take the day sheet');
  lab.tap('KeyE');
  expect(lab.screens).toEqual(['day_sheet']);
});

it('has a few people behind the title, and never the same crowd at once', () => {
  const sim = createSim(titleGame);
  prepareTitle(sim);
  const near = () => Object.values(sim.state.bodies).filter(({ x, z }) => x > -3 && x < 12 && z > -7).length;
  const counts: number[] = [];
  // Two rounds of the evening.
  for (let i = 0; i < 1500; i++) {
    sim.tick();
    goRound(sim);
    if (i % 100 === 0) counts.push(near());
  }
  expect(Math.min(...counts), counts.join(' ')).toBeGreaterThan(0);
  expect(Math.max(...counts), counts.join(' ')).toBeLessThanOrEqual(14);
  expect(sim.state.clock.phase).toBe('open');
});

it('never lets the light jump, or go back', () => {
  // Shut early, on the hour, and with somebody who stayed until half past eight.
  const dusks = [11, 19.02, 20.2, 20.67, 21.3].map((closed) => ({ from: closed, hour: (t: number) => duskAt(closed, t) }));
  for (const { from, hour } of [...dusks, { from: 7.25, hour: (t: number) => morningAt(t, 8, null) }, { from: null, hour: (t: number) => morningAt(30 + t, 8, t) }]) {
    let before = hour(0);
    if (from !== null) expect(before).toBeCloseTo(from, 6);
    for (let t = 0.1; t < 200; t += 0.1) {
      const now = hour(t);
      expect(now).toBeGreaterThanOrEqual(before - 1e-9);
      expect(now - before).toBeLessThan(0.2);
      before = now;
    }
  }
  expect(morningAt(30, 8, 3)).toBe(8);
});

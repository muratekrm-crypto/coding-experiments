/** The quiet notes: the opera glasses, what was seen through them, and the last guest. In any order, after loading, and gone when they are wrong. */
import { signal } from '@preact/signals';
import { describe, expect, it } from 'vitest';
import type { Module } from '../../src/app';
import { products } from '../../src/data/index';
import { called, notes } from '../../src/data/text/dot.slice';
import { whatIsNext, wordsOf, type Seen } from '../../src/game/day/guide';
import { createDay } from '../../src/game/day/module';
import { createGlasses } from '../../src/game/glasses/module';
import { whereTheyLie } from '../../src/render/overlay/lies';
import { countWords } from '../../src/shared/text';
import { loadSim } from '../../src/sim/kernel';
import type { Sim, WorldState } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { sheetOf } from '../../src/ui/screens/daysheet.lines';
import { listenToDot } from '../../tools/bots/notes';
import { hire, playDay as playAsBot } from '../../tools/bots/week';
import { startLab, type Lab } from '../game/lab';
import { playDay } from '../sim/minds-lab';
import { must } from '../sim/shop-helpers';

const seen: Seen = { hasEmptied: true, hasServed: true, sheet: 'none', till: null, knowsGlasses: false, hasJustLooked: false, knowsClipboard: false, hasPost: false };
const next = (state: WorldState, more: Partial<Seen> = {}) => whatIsNext(state, { ...seen, ...more }, () => null);
const again = (sim: Sim) => loadSim(JSON.parse(JSON.stringify(sim.state)));

/** The first day with one shopper among the shelves, who will not go away as long as nothing ticks. */
function quietShop(day = 1): Sim {
  const sim = startPreset('day1', { visitors: 0, day });
  must(sim, { type: 'shop.open' });
  must(sim, { type: 'shopper.send', kind: 'pensioner', luck: 7 });
  const [shopper] = Object.values(sim.state.shoppers);
  for (let i = 0; i < 900 && !(shopper!.doing !== 'comes' && sim.state.bodies[shopper!.id]?.role === 'shopper'); i++) sim.tick();
  expect(sim.state.bodies[shopper!.id]?.role).toBe('shopper');
  sim.state.stats.today.buyers = 2;
  return sim;
}

describe('the opera glasses', () => {
  const glasses = { thing: { glasses: true }, note: 'glasses' };

  it('are named in a quiet moment after the second sale, also after loading, and never to somebody who knows them', () => {
    const sim = quietShop();
    expect(next(sim.state)).toEqual(glasses);
    expect(next(again(sim).state)).toEqual(glasses);
    expect(next(sim.state, { knowsGlasses: true }).note).toBeNull();
    sim.state.stats.today.buyers = 1;
    expect(next(sim.state).note).toBeNull();
  });

  it('wait while the hands are full or somebody wants to pay, and flat cartons under the arm are no hindrance', () => {
    const { state } = quietShop();
    const { hands } = state.player;
    hands.right = { kind: 'carton', carton: 1 };
    expect(next(state).note).toBeNull();
    [hands.right, hands.left] = [null, { kind: 'cards', count: 3 }];
    expect(next(state)).toEqual(glasses);
    const [shopper] = Object.values(state.shoppers);
    for (const doing of ['queues', 'pays', 'leaves'] as const) {
      shopper!.doing = doing;
      expect(next(state).note, doing).toBeNull();
    }
  });

  it('have a second day, and no third', () => {
    const sale = (day: number) => {
      const sim = quietShop(day);
      return next(sim.state);
    };
    expect(sale(2)).toEqual(glasses);
    expect(sale(3).note).toBeNull();
  });

  it('are found on the first day by nine of ten, and the note goes', () => {
    let found = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const sim = startPreset('day1', { seed });
      const dot = listenToDot(sim);
      playAsBot(sim, hire(sim, 'average', seed), { each: dot.hear });
      const those = dot.said.filter(({ note }) => note === 'glasses');
      if (those.some(({ seconds }) => seconds > 5)) found++;
      for (const { seconds } of those) expect(seconds).toBeLessThan(60);
      expect(dot.said.at(-1)?.note).toBe('last');
    }
    expect(found).toBeGreaterThanOrEqual(9);
  });
});

describe('what one has just seen', () => {
  const justLooked = { knowsGlasses: true, hasJustLooked: true };

  it('is said only if enough people were here and it is true, and is taken back when somebody looks', () => {
    const { state } = quietShop();
    state.stats.today.visitors = 2;
    expect(next(state, justLooked).note).toBeNull();
    state.stats.today.visitors = 5;
    const told = next(state, justLooked);
    expect(told.note).toBe('unseen');
    const product = told.about!;
    expect(state.stats.today.products[product]?.looks ?? 0).toBe(0);
    expect(Object.values(state.shop.furniture).some(({ slots }) => slots.flat().some((slot) => slot.product === product && slot.count > 0))).toBe(true);
    expect(wordsOf(told)).toContain(called[product] ?? products.get(product).name);
    state.stats.today.products[product] = { looks: 1, noticed: 0, taken: 0, returned: 0, sold: 0 };
    expect(next(state, justLooked).about).not.toBe(product);
    for (const { id } of products.all) state.stats.today.products[id] = { looks: 1, noticed: 0, taken: 0, returned: 0, sold: 0 };
    expect(next(state, justLooked).note).toBeNull();
  });

  it('fits on the paper with every name', () => {
    for (const { id } of products.all) expect(countWords(wordsOf({ thing: null, note: 'unseen', about: id }) ?? ''), id).toBeLessThanOrEqual(12);
    expect(Object.values(notes).some((note) => /press|key\b|click/i.test(note))).toBe(false);
  });
});

describe('the last guest', () => {
  const last = { thing: { door: 'shop_door' }, note: 'last' };

  it('is told of on two days, whether the glasses were found or not, also after loading, and not when somebody comes after all', () => {
    for (const day of [1, 2, 3]) {
      const sim = quietShop(day);
      for (const id of Object.keys(sim.state.shoppers)) sim.state.shoppers[Number(id)]!.doing = 'away';
      const wanted = day < 3 ? last : { thing: null, note: null };
      expect(next(sim.state)).toEqual(wanted);
      expect(next(sim.state, { knowsGlasses: true })).toEqual(wanted);
      expect(next(again(sim).state)).toEqual(wanted);
      must(sim, { type: 'shopper.send', kind: 'commuter', luck: 3 });
      expect(next(sim.state).note).not.toBe('last');
      must(sim, { type: 'shop.close' });
      expect(next(sim.state).note).toBeNull();
    }
  });

  it('comes also when the sign was turned at noon', () => {
    const sim = startPreset('day1', { seed: 5 });
    must(sim, { type: 'clock.set', time: 12 * 3600 });
    const dot = listenToDot(sim);
    playDay(sim, 'average', dot.hear);
    expect(dot.said.at(-1)).toMatchObject({ note: 'last', day: 1 });
    expect(dot.said.at(-1)!.hour).toBeLessThan(17);
  });

  it('may be the end of the day: whoever shuts then has the same evening as whoever waits', () => {
    const evenings = [true, false].map((isEarly) => {
      const sim = startPreset('day1', { seed: 5, bot: true });
      playDay(sim, 'average', () => {
        if (isEarly && next(sim.state).note === 'last') must(sim, { type: 'shop.close' });
      });
      const { lines, remark, remarks, ...rest } = sheetOf(sim, 1)!;
      // Only the hour above it is another one, and what Dot thinks of the hour.
      const [head, date, ...others] = lines;
      expect(remarks).toContain(remark);
      return { hour: sim.state.clock.time, remark, sheet: JSON.stringify([head, { ...date, value: null }, others, rest]) };
    });
    const [early, late] = evenings;
    expect(early!.hour).toBeLessThan(late!.hour - 2 * 3600);
    expect(early!.sheet).toBe(late!.sheet);
    expect(early!.remark).not.toBe(late!.remark);
  });
});

/** The page around it: a shop that is saved, a note on the screen, and the glasses in the hands. */
async function startPage(): Promise<{ lab: Lab; note(): string | null }> {
  const note = signal<{ text: string } | null>(null);
  const parts: Module = {
    id: 'parts',
    init(ctx) {
      Object.assign(ctx.ui, { screens: signal([]) });
      Object.assign(ctx.ui.hud, { note, shown: signal(true) });
      Object.assign(ctx, { save: { current: signal('ours'), now: () => Promise.resolve(true) }, audio: { play: () => undefined, glasses: () => undefined, door: () => undefined, listenFrom: () => undefined } });
    },
  };
  const lab = await startLab('day1', [parts, createGlasses(), createDay()]);
  return { lab, note: () => note.peek()?.text ?? null };
}

describe('in the page', () => {
  /** Turns the sign, and waits by hand for the moment. */
  async function quietPage() {
    const page = await startPage();
    const { ctx } = page.lab.app;
    ctx.sim.state.arrivals.visitors = 0;
    must(ctx.sim, { type: 'shop.open' });
    must(ctx.sim, { type: 'shopper.send', kind: 'pensioner', luck: 7 });
    const [id] = Object.keys(ctx.sim.state.shoppers).map(Number).slice(-1) as [number];
    for (let i = 0; i < 900 && ctx.sim.state.bodies[id]?.role !== 'shopper'; i++) ctx.sim.tick();
    Object.assign(ctx.sim.state.stats.today, { buyers: 2, visitors: 5 });
    page.lab.place(6.3, -4.9);
    page.lab.run(0.1);
    return page;
  }
  const aimAtGlasses = (lab: Lab) => {
    const { x, y, z } = whereTheyLie(lab.state.shop)!;
    lab.lookAt(x, y + 0.02, z);
    lab.frame();
  };

  it('the prompt names them and their key, and a click takes them up like the key', async () => {
    const { lab, note } = await quietPage();
    expect(note()).toBe(notes.glasses);
    // What the counter itself offers comes after them.
    lab.player.verbs.add({ id: 'test.serve', on: 'furniture', by: 'use', says: 'Serve here', when: () => true, press: () => undefined });
    aimAtGlasses(lab);
    expect(lab.offers.map(({ verb }) => verb)).toEqual(['Look through them', 'Serve here']);
    expect(lab.player.aim?.target).toMatchObject({ kind: 'glasses' });
    expect(lab.prompt?.title).toBe('Dot’s opera glasses');
    expect(lab.offers[0]).toMatchObject({ key: 'KeyV', verb: 'Look through them' });
    lab.tap('MouseLeft');
    expect(lab.app.ctx.glasses.isUp).toBe(true);
    // A glance is not enough: they are named until they have been before the eyes for two seconds.
    lab.run(1);
    expect(note()).toBe(notes.glasses);
    lab.run(1.4);
    expect(note()).not.toBe(notes.glasses);
    expect(lab.settings.get('known')).toMatchObject({ glasses: 1 });
    lab.tap('KeyV');
    lab.run(0.5);
    expect(note()).toMatch(/^Nobody has looked at the /);
    lab.run(9.5);
    expect(note()).toBeNull();
  });

  it('whoever has used them before never hears of them, in no shop', async () => {
    const page = await startPage();
    page.lab.settings.set('known', { glasses: 1 });
    const { lab, note } = await quietPage();
    expect(note()).toBe(notes.glasses);
    lab.settings.set('known', { glasses: 1 });
    lab.run(0.1);
    expect(note()).not.toBe(notes.glasses);
  });
});

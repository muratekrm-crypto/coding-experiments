/** The day sheet says what the books and the counts say, and calls nothing a success that was none. */
import { describe, expect, it } from 'vitest';
import * as sheetText from '../../src/data/text/daysheet';
import { called, notes, remarks } from '../../src/data/text/dot.slice';
import { products } from '../../src/data/index';
import type { Sim } from '../../src/sim/types';
import { createSim } from '../../src/sim/kernel';
import { missedGoods } from '../../src/sim/look/report';
import { smallChanges } from '../../src/sim/systems/changes';
import { countWords } from '../../src/shared/text';
import { sheetOf, type ChangeLine, type Sheet } from '../../src/ui/screens/daysheet.lines';
import { playDay } from '../sim/minds-lab';
import { must } from '../sim/shop-helpers';

const TEA = 'fennimore_breakfast_tea';

const sheetNow = (sim: Sim): Sheet => sheetOf(sim, sim.state.clock.day) as Sheet;
const valueOf = (sheet: Sheet, name: string) => sheet.lines.find((line) => line.kind === 'entry' && line.name === name) as { value: string } | undefined;
const cents = (text = 'ƒ0') => Math.round(Number(text.replace('−', '-').replace('ƒ', '')) * 100);
const changesOn = (sheet: Sheet) => sheet.lines.filter((line): line is ChangeLine => line.kind === 'change');

/** Dot's shop as one finds it, one day in which nobody touches a thing, and then the tea goes from the floor to the eyes. */
function twoDays(change: (sim: Sim) => void): { sim: Sim; first: Sheet; second: Sheet } {
  const sim = createSim({ seed: 3, bot: true });
  playDay(sim);
  const first = sheetNow(sim);
  must(sim, { type: 'day.end' });
  change(sim);
  playDay(sim);
  return { sim, first, second: sheetNow(sim) };
}

describe('the day sheet', () => {
  const { sim, first, second } = twoDays((shop) => {
    must(shop, { type: 'slot.swap', a: '3:0:0', b: '3:3:0' });
  });
  const words = sheetText.sheetWords;

  it('adds up from the money of the morning to that of the evening', () => {
    for (const sheet of [first, second]) {
      const from = sheet.lines.findIndex((line) => line.kind === 'entry' && line.name === words.morning);
      const to = sheet.lines.findIndex((line) => line.kind === 'entry' && line.name === words.evening);
      const sums = sheet.lines.slice(from, to).map((line) => cents((line as { value: string }).value));
      expect(sums.reduce((a, b) => a + b, 0)).toBe(cents(valueOf(sheet, words.evening)?.value));
    }
    expect(cents(valueOf(second, words.evening)?.value)).toBe(sim.state.money.cash);
    expect(valueOf(second, words.morning)?.value).toBe(valueOf(first, words.evening)?.value);
  });

  it('counts up to what the till holds, for the tag in the corner', () => {
    const tills = second.lines.flatMap((line) => (line.kind === 'entry' && line.till !== undefined ? [line.till] : []));
    expect(tills[0]).toBe(cents(valueOf(second, words.morning)?.value));
    expect(tills.at(-1)).toBe(sim.state.money.cash);
  });

  it('says the same as the books and the counts of the day', () => {
    const { money, stats, looks } = sim.state;
    const book = money.books.at(-1);
    const sales = book?.lines.filter(({ category }) => category === 'sales').reduce((sum, line) => sum + line.cents, 0);
    expect(cents(valueOf(second, words.sales)?.value)).toBe(sales);
    const day = stats.days.at(-1);
    expect(valueOf(second, words.people)?.value).toBe(String(day?.visitors));
    expect(valueOf(second, words.bought)?.value).toBe(String(day?.buyers));
    expect(valueOf(second, words.without)?.value).toBe(String(looks.yesterday?.visits.without));
    const missed = missedGoods(sim).filter(({ why }) => why !== 'not_carried' && why !== 'sold_out');
    if (missed.length > 0) expect(valueOf(second, words.missed)?.value).toMatch(/\(\d+\)/);
  });

  it('shows what was moved, with the numbers of both days', () => {
    const change = smallChanges(sim.state, 2).find(({ products: goods }) => goods[0] === TEA);
    const line = changesOn(second).find(({ name }) => name === products.get(TEA).name);
    expect(line).toMatchObject({
      how: expect.stringContaining('to eye level'),
      looks: { before: change?.before?.looks, now: change?.after.looks }, sold: { before: change?.before?.sold, now: change?.after.sold },
    });
    const tallies = sim.state.stats.days.map((day) => day.products[TEA]);
    // The whole of both days was compared, so these are the numbers of the days.
    expect([line?.looks.before, line?.looks.now]).toEqual(tallies.map((tally) => tally?.looks ?? 0));
  });

  it('has nothing to say on a day on which nothing was moved', () => {
    const { second: quiet } = twoDays(() => {});
    expect(changesOn(quiet)).toEqual([]);
    expect(quiet.lines).toContainEqual({ kind: 'say', text: words.untouched });
  });

  it('is there only once a day is over', () => {
    expect(sheetOf(createSim({ seed: 1 }), 1)).toBeNull();
  });
});

describe('what a change is said to have done', () => {
  const { outcomes, outcomeWords } = sheetText;

  it('says honestly that nothing came of it', () => {
    expect(outcomes.same.same).toMatch(/no difference/);
    for (const [looks, bySold] of Object.entries(outcomes)) {
      for (const [sold, text] of Object.entries(bySold)) if (sold === 'fewer' && looks !== 'more') expect(text).not.toMatch(/sells|more sold/);
    }
  });

  it('counts in words, and never beyond ten', () => {
    expect(outcomeWords.many(6)).toBe('Six times the looks, and it sells.');
    expect(outcomeWords.many(40)).toMatch(/^Ten times/);
  });
});

describe('the words', () => {
  it('keeps Dot to twelve words, whatever the goods are called', () => {
    const goods = Object.values(called).toSorted((a, b) => countWords(b) - countWords(a))[0] ?? '';
    const all = [...Object.values(remarks).flat(), ...Object.values(notes)].map((text) => text.replace(/\{\w+\}/g, goods));
    for (const text of all) expect(countWords(text), text).toBeLessThanOrEqual(12);
  });

  it('knows a short name for everything the first suppliers bring', () => {
    const { open } = createSim({ seed: 1 }).state.orders;
    const missing = products.all.filter(({ line, id }) => open.includes(line) && !called[id] && countWords(products.get(id).name) > 1);
    expect(missing.map(({ id }) => id)).toEqual([]);
  });
});

/** The day sheet says what the books and the counts say, and calls nothing a success that was none. */
import { describe, expect, it } from 'vitest';
import * as sheetText from '../../src/data/text/daysheet';
import { called, notes, remarks } from '../../src/data/text/dot.slice';
import { reasons } from '../../src/data/text/reasons';
import { groups, products } from '../../src/data/index';
import type { GroupId } from '../../src/data/types';
import type { Sim } from '../../src/sim/types';
import { createSim } from '../../src/sim/kernel';
import { missedGoods } from '../../src/sim/look/report';
import { misses, type Miss } from '../../src/sim/state/looks';
import { smallChanges } from '../../src/sim/systems/changes';
import { countWords } from '../../src/shared/text';
import { sheetOf, type ChangeLine, type Sheet } from '../../src/ui/screens/daysheet.lines';
import { playDay } from '../sim/minds-lab';
import { must } from '../sim/shop-helpers';

const TEA = 'fennimore_breakfast_tea';

const sheetNow = (sim: Sim): Sheet => sheetOf(sim, sim.state.clock.day) as Sheet;
const valueOf = (sheet: Sheet, name: string) => sheet.lines.find((line) => line.kind === 'entry' && line.name === name) as { value: string } | undefined;
const cents = (text = 'ƒ0') => Math.round(Number(text.replace('−', '-').replace('ƒ', '')) * 100);
const missesOn = (sheet: Sheet) => sheet.lines.filter((line): line is Extract<Sheet['lines'][number], { kind: 'miss' }> => line.kind === 'miss');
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
    const { count = 0, without = 0 } = looks.yesterday?.visits ?? {};
    expect(count).toBe(day?.visitors);
    expect(valueOf(second, words.found)?.value).toBe(String(count - without));
  });

  it('says of each thing that people went without how many it were, and what kept most of them from it', () => {
    const rows = missedGoods(sim);
    const lines = missesOn(second);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.length).toBeLessThanOrEqual(4);
    const counts = lines.map(({ goods }) => Number(/ \((\d+)\)$/.exec(goods)?.[1]));
    expect(counts).toEqual(counts.toSorted((a, b) => b - a));
    expect(new Set(lines.map(({ goods }) => goods.replace(/ \(.*/, ''))).size).toBe(lines.length);
    for (const [i, { why }] of lines.entries()) expect(rows.some((row) => row.count === counts[i] && why === reasons[row.why]), why).toBe(true);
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

describe('one sheet never says two things that do not go together', () => {
  /** A list written by hand instead of a day that would have to go exactly like this. */
  const sheetWith = (sim: Sim, lists: Partial<Record<GroupId, Partial<Record<Miss, number>>>>): Sheet => {
    const { yesterday } = sim.state.looks;
    if (!yesterday) throw new Error('No day has been counted yet.');
    yesterday.lists = Object.fromEntries(Object.entries(lists).map(([group, row]) => [group, { got: 0, ...row }]));
    return sheetNow(sim);
  };
  const said = (sheet: Sheet) => missesOn(sheet).map(({ goods, why }) => `${goods} ${why}`);
  const { sim } = twoDays((shop) => {
    must(shop, { type: 'slot.swap', a: '3:0:0', b: '3:3:0' });
  });

  it('does not call too low what it has just seen at eye level', () => {
    expect(changesOn(sheetNow(sim)).some(({ how }) => how.includes('to eye level'))).toBe(true);
    expect(said(sheetWith(sim, { tea: { too_low: 5, few: 2 }, sugar: { too_low: 1 } }))).toEqual(['tea (2) too few left', 'sugar (1) too low']);
  });

  it('gives each thing one line, with what kept most people from it', () => {
    expect(said(sheetWith(sim, { sugar: { too_low: 2, dark: 3 }, spreads: { dear: 1, purse: 1, sold_out: 1 } }))).toEqual(['sugar (3) too dark', 'jam (2) too dear']);
    expect(said(sheetWith(sim, { sweets: { too_high: 2 }, sugar: { too_high: 1 } }))).toEqual(['sweets (2) too high', 'sugar (1) too high']);
    expect(said(sheetWith(sim, { sugar: { dark: 9 }, spreads: { few: 8 }, baking: { dear: 7 }, bread: { not_carried: 6 }, eggs: { not_carried: 5 } }))).toHaveLength(4);
  });

  it('has no heading above nothing, and lets Dot say that nobody went without', () => {
    const { sim: happy } = twoDays(() => {});
    const { vain, found, people } = sheetText.sheetWords;
    expect(sheetWith(happy, { tea: { few: 1 } }).lines).toContainEqual({ kind: 'say', text: vain });
    if (happy.state.looks.yesterday) happy.state.looks.yesterday.visits.without = 0;
    const sheet = sheetWith(happy, {});
    expect(sheet.lines).not.toContainEqual({ kind: 'say', text: vain });
    expect(valueOf(sheet, found)?.value).toBe(valueOf(sheet, people)?.value);
    expect(sheetText.dotOnNone).toContain(sheet.remark);
  });

  it('knows a dark corner if something was missed in the dark', () => {
    expect(valueOf(sheetWith(sim, { sugar: { dark: 2 } }), sheetText.sheetWords.dark)?.value).toBe('by the Sugar');
  });

  it('does not name among the most seen what nobody has found', () => {
    const corn = sim.state.stats.days.at(-1)?.products.vob_sweetcorn;
    if (!corn) throw new Error('Nobody has walked past the sweetcorn.');
    Object.assign(corn, { looks: 90, taken: 0, returned: 0, sold: 0 });
    const ignoredWith = (why: Miss) => valueOf(sheetWith(sim, { tinned_vegetables: { [why]: 3 } }), sheetText.sheetWords.ignored)?.value;
    expect(ignoredWith('dear')).toBe('Sweetcorn, 90 looks');
    expect(ignoredWith('too_low')).not.toMatch(/Sweetcorn/);
  });

  it('lets Dot speak only of what stands on it', () => {
    const { sim: quiet } = twoDays(() => {});
    const dotOn = (lists: Parameters<typeof sheetWith>[1]) => sheetWith(quiet, lists).remark;
    const name = (goods: string) => new RegExp(`\\b${goods}\\b`, 'i');
    for (const why of misses) {
      const remark = dotOn({ sugar: { [why]: 6 }, eggs: { not_carried: 2 } });
      expect(remark, why).toMatch(why === 'waited' ? /queue/ : name('sugar'));
      expect(remark, why).not.toMatch(/eggs|\{/);
    }
    expect(dotOn({ sweets: { too_high: 3 } })).toMatch(/children|kneel/i);
    // She had written about whoever left the queue, and nothing on the sheet said so.
    expect(dotOn({ sugar: { few: 9 }, tea: { few: 8 }, eggs: { few: 7 }, bread: { few: 6 }, soups: { waited: 5 } })).toMatch(name('sugar'));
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
    const kinds = Object.values(groups.all).map(({ id, name }) => sheetText.inShort[id] ?? name.toLowerCase());
    const longest = kinds.toSorted((a, b) => countWords(b) - countWords(a))[0] ?? '';
    for (const text of [...Object.values(sheetText.dotOnMisses).flat(), ...sheetText.dotOnSmallOnes, ...sheetText.dotOnNone, ...sheetText.dotTooEarly]) expect(countWords(text.replace('{goods}', longest)), text).toBeLessThanOrEqual(12);
  });

  it('has a reason of three words at most for everything, and something for Dot to say about it', () => {
    for (const why of misses) {
      expect(countWords(reasons[why]), why).toBeLessThanOrEqual(3);
      const said = why === 'sold_out' ? remarks.soldOut : why === 'waited' ? remarks.waited : why === 'purse' ? ['–'] : sheetText.dotOnMisses[why];
      expect(said?.length, why).toBeGreaterThan(0);
    }
  });

  it('knows a short name for everything the first suppliers bring', () => {
    const { open } = createSim({ seed: 1 }).state.orders;
    const missing = products.all.filter(({ line, id }) => open.includes(line) && !called[id] && countWords(products.get(id).name) > 1);
    expect(missing.map(({ id }) => id)).toEqual([]);
  });
});

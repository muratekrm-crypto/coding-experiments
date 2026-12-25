/** What three bots and a few odd shops read in their first three weeks: every line is true, and nothing that was written is never said. */
import { expect, it } from 'vitest';
import { lines as goods, products } from '../../src/data/index';
import { sheetWords } from '../../src/data/text/daysheet';
import { notes, onMisses, remarks } from '../../src/data/text/dot.slice';
import { dayNames } from '../../src/data/text/daysheet';
import { weekdayOf } from '../../src/shared/calendar';
import { countWords } from '../../src/shared/text';
import { loadSim } from '../../src/sim/kernel';
import { forecastSunday } from '../../src/sim/state/money';
import type { Sim, WorldState } from '../../src/sim/types';
import type { AheadLine } from '../../src/ui/screens/daysheet.ahead';
import { playEvenings, type Evening } from '../../tools/bots/evenings';
import { describeOnce, SIM } from '../lib/once.mjs';

const NEEDS = [...SIM, 'src/game/day', 'src/ui/screens', 'src/ui/money.tsx', 'tools/bots', 'tests/day/evenings.test.ts'];
const BOTS = ['careless', 'average', 'expert'] as const;
/** Their shops are different enough that most of what she has written is said in them. */
const SEEDS = { careless: 12, average: 2, expert: 1 } as const;
const DAYS = 21;
const LONG = 600_000;

const worldOf = ({ state }: { state: string }): WorldState => JSON.parse(state);
const aheadOn = ({ sheet }: Evening) => sheet.lines.filter((line): line is AheadLine => line.kind === 'ahead');
const cents = (text: string) => Math.round(Number(/ƒ([\d.]+)/.exec(text)?.[1] ?? Number.NaN) * 100);

describeOnce('everything on paper in the first three weeks', NEEDS, () => {
  const weeks = new Map<string, Evening[]>();
  const weekOf = (who: (typeof BOTS)[number]) => {
    let week = weeks.get(who);
    if (!week) weeks.set(who, (week = playEvenings(who, SEEDS[who], DAYS)));
    return week;
  };

  for (const who of BOTS) {
    it(`${who}: the foot of the sheet says what the forecast and the lines of goods say`, { timeout: LONG }, () => {
      const week = weekOf(who);
      expect(week).toHaveLength(DAYS);
      for (const evening of week) {
        const { day } = evening;
        const world = worldOf(evening);
        // As the till knew it: what was in it when the book was closed.
        const { left, rent, day: sunday } = forecastSunday({ ...world, money: { ...world.money, cash: world.money.book.before, book: { ...world.money.book, lines: [] } } });
        const ahead = aheadOn(evening);
        expect(ahead.length).toBeLessThanOrEqual(3);
        const nameOfDay = (to: number) => (to === day + 1 ? 'Tomorrow' : to - day >= 7 ? `Next ${dayNames[weekdayOf(to)]}` : dayNames[weekdayOf(to)]);
        const due = ahead.filter(({ what }) => what.startsWith('Rent'));
        expect(due).toHaveLength(1);
        const [{ when, what, note = '' }] = due as [AheadLine];
        expect([when, cents(what)]).toEqual([nameOfDay(sunday), rent]);
        expect(weekdayOf(sunday)).toBe('sun');
        if (left < 0) expect(cents(note), note).toBe(-left);
        else expect(note).toMatch(/till (will|should|may) (just )?do/);
        expect(note.startsWith('Early')).toBe(day <= 2);
        const news = goods.all.filter(({ id, from }) => from !== null && from > day && from <= day + 3 && !world.orders.open.includes(id));
        const told = ahead.filter(({ what: said }) => said.startsWith('New: '));
        expect(told.map((line) => `${line.when} ${line.what}`)).toEqual([...new Set(news.map(({ from }) => from ?? 0))].toSorted((a, b) => a - b).slice(0, 2)
          .map((from) => `${nameOfDay(from)} New: ${news.filter((line) => line.from === from).map(({ name }) => name).join(' and ')}`));
      }
    });

    it(`${who}: a coupon lies on the mat on exactly the mornings on which something is new`, { timeout: LONG }, () => {
      for (const { day, post, sheet } of weekOf(who)) {
        const wanted = day < 2 ? [] : goods.all.filter(({ from }) => from === day).map(({ id }) => id);
        expect(post.morning, `day ${day}`).toEqual(wanted);
        expect(wanted, `day ${day}`).toEqual(expect.arrayContaining(post.open));
        expect(post.evening).toEqual([]);
        // The evening before has said so.
        const before = weekOf(who).find((evening) => evening.sheet.day === sheet.day - 1);
        const said = before && aheadOn(before).some(({ when, what }) => when === 'Tomorrow' && what.startsWith('New: '));
        if (before) expect(said, `day ${day}`).toBe(wanted.length > 0);
      }
    });
  }

  /* What no bot does by itself, before each morning: one price on everything, and a shop with nothing but peas. */
  const priced = (price: number) => (sim: Sim) => {
    for (const { id } of products.all) sim.do({ type: 'price.set', product: id, price });
  };
  const onlyPeas = ({ state }: Sim) => {
    const isOther = ({ product }: { product: string | null }) => product !== null && product !== 'vob_garden_peas';
    for (const { slots } of Object.values(state.shop.furniture)) for (const slot of slots.flat()) if (isOther(slot)) Object.assign(slot, { product: null, count: 0 });
    for (const carton of Object.values(state.shop.cartons)) if (isOther(carton)) carton.count = 0;
  };
  /** Shops of people who shut early, late or not at all, never change anything, wander off, are poor, dear or cheap. */
  const oddShops = () => [
    playEvenings('average', 1, 2, { shuts: () => 5 }),
    playEvenings('average', 2, 2, { shuts: (day) => (day === 2 ? 0 : undefined) }),
    playEvenings('careless', 1, 3, { shuts: () => 8.2 }),
    playEvenings('average', 1, 1, { mark: priced(9990) }),
    playEvenings('careless', 2, 3, { changes: { hesitates: 99, writes: 0 }, mark: onlyPeas }),
    playEvenings('expert', 4, 16, { changes: { hesitates: 99 } }),
    playEvenings('careless', 1, 2, { changes: { wanders: 1, away: 90 } }),
    playEvenings('expert', 1, 2, { changes: { markup: 25 } }),
    playEvenings('expert', 1, 2, { changes: { markup: -15 } }),
    playEvenings('careless', 1, 7, { cash: 3000 }),
    playEvenings('average', 1, 5),
    playEvenings('careless', 6, 9),
    playEvenings('careless', 9, 11),
    playEvenings('careless', 7, 21),
  ].flat();

  it('nothing Dot has written is longer than twelve words, and all of it is said on some day', { timeout: LONG }, () => {
    const all = [...BOTS.flatMap(weekOf), ...oddShops()];
    const said = new Set([...all.flatMap(({ sheet }) => sheet.remarks), ...all.flatMap((evening) => evening.notes.map(({ words }) => words))]);
    for (const text of said) {
      expect(countWords(text), text).toBeLessThanOrEqual(12);
      expect(text).not.toMatch(/[{}]|undefined/);
    }
    const isSaid = (text: string) => {
      const [head = '', ...rest] = text.split(/\{\w+\}/).map((part) => part.toLowerCase());
      return [...said].some((one) => {
        const small = one.toLowerCase();
        let at = small.startsWith(head) ? head.length : -1;
        for (const part of rest) at = at < 0 ? at : ((found) => (found < 0 ? found : found + part.length))(small.indexOf(part, at + 1));
        return at >= 0;
      });
    };
    const written = [...Object.values(remarks).flat(), ...Object.values(onMisses).flat(), ...Object.values(notes)];
    expect(written.filter((text) => !isSaid(text))).toEqual([]);
  });

  it('what she says about goods is true at that moment', { timeout: LONG }, () => {
    for (const { sheet, notes: told, ...evening } of BOTS.flatMap(weekOf)) {
      const world = worldOf(evening);
      const hours = (world.clock.time - world.clock.opens) / (world.clock.closes - world.clock.opens);
      const isEarly = [...remarks.short, ...remarks.firstShort].some((text) => text === sheet.remark);
      if (isEarly) expect(hours).toBeLessThan(8 / 11);
      if (remarks.first.some((text) => text === sheet.remark)) expect([sheet.day, hours >= 8 / 11]).toEqual([1, true]);
      for (const { note, words, state } of told) {
        const then: WorldState = JSON.parse(state);
        const about = products.all.filter(({ name }) => words.includes(name));
        const counts = about.map(({ id }) => Object.values(then.shop.furniture).flatMap(({ slots }) => slots.flat()).filter(({ product }) => product === id).reduce((sum, { count }) => sum + count, 0));
        if (note === 'gone' && about.length > 0) expect(Math.min(...counts), words).toBe(0);
        if (note === 'unseen' && about.length > 0) expect(about.some(({ id }) => !then.stats.today.products[id]?.looks), words).toBe(true);
        if (note === 'shelves') expect(then.money.cash).toBeLessThan(then.money.books[0]?.before ?? 0);
        if (note === 'rent') expect([then.clock.day, cents(words)]).toEqual([2, 6000]);
      }
    }
  });

  it('two goods are next to each other only on one board with nothing between them', { timeout: LONG }, () => {
    let [beside, near] = [0, 0];
    // On the second day of the last one the jam has moved to the rack beside that of the flour, with an empty space between.
    for (const evening of [...BOTS.flatMap(weekOf), ...playEvenings('expert', 3, 2)]) {
      const { shop } = worldOf(evening);
      for (const line of evening.sheet.lines) {
        if (line.kind !== 'change') continue;
        if (/ near the /.test(` ${line.how}`)) near++;
        if (!/next to the /.test(line.how)) continue;
        beside++;
        const product = products.all.find(({ name }) => line.name.startsWith(name));
        const boards = Object.values(shop.furniture).flatMap(({ slots }) => slots).filter((board) => board.some((slot) => slot.product === product?.id));
        const hasOther = boards.some((board) => {
          const row = board.filter((slot) => slot.product !== null).map((slot) => slot.product);
          return row.some((id, i) => id === product?.id && [row[i - 1], row[i + 1]].some((other) => other && other !== id));
        });
        expect(hasOther, `${line.name} ${line.how}`).toBe(true);
      }
    }
    expect([beside > 0, near > 0]).toEqual([true, true]);
  });

  it('can be read again from a kept shop, word for word', { timeout: LONG }, async () => {
    const { sheetOf } = await import('../../src/ui/screens/daysheet.lines');
    for (const evening of weekOf('average').slice(0, 8)) {
      expect(sheetOf(loadSim(worldOf(evening)), evening.day)).toEqual(evening.sheet);
      expect(evening.sheet.lines[0]).toEqual({ kind: 'head', shop: sheetWords.shop });
    }
  });
});

/** Orders, prices, the ledger, and what is counted. */
import { describe, expect, it } from 'vitest';
import { economy, seasonOfPrices } from '../../src/data/economy';
import { groups, lines, products } from '../../src/data/index';
import { HOUR } from '../../src/shared/calendar';
import { createSim, hashState, loadSim } from '../../src/sim/kernel';
import { daySheet } from '../../src/sim/state/daysheet';
import { cashAfter, dailyPower, forecastSunday, weekBookOf, weeklyRent } from '../../src/sim/state/money';
import { previewOrder } from '../../src/sim/state/orders';
import { costOf, faceOf, fairPriceOf, priceOf, priceOfUnit, roundPrice, stickerPriceOf } from '../../src/sim/state/prices';
import { stockFigures } from '../../src/sim/state/stats';
import type { NewGame, Sim } from '../../src/sim/types';
import { audit } from '../../src/test/audit';
import { startPreset } from '../../src/test/presets';
import { eventsOf, must, refused, slotId, withOutside } from './shop-helpers';

const PEAS = 'vob_garden_peas';
const TEA = 'fennimore_breakfast_tea';
const slice = (game: Partial<NewGame> = {}) => startPreset('slice', { bot: true, ...game }, { systems: withOutside });
const nextMorning = (sim: Sim) => {
  must(sim, { type: 'clock.set', phase: 'evening' });
  must(sim, { type: 'day.end' });
};
/** Somebody buys so many tins of peas. */
function sellPeas(sim: Sim, count: number): void {
  const piece = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'low_aisle_shelf')!;
  const slot = slotId(piece.id, 0, 0);
  if ((piece.slots[0]?.[0]?.count ?? 0) < count) {
    if (piece.slots[0]?.[0]?.count) must(sim, { type: 'goods.discard', slot });
    must(sim, { type: 'slot.fill', slot, product: PEAS, count: 40 });
  }
  const { id } = must(sim, { type: 'test.enter', x: 3, z: -2 });
  must(sim, { type: 'slot.take', slot, count, into: 'basket', by: id });
  must(sim, { type: 'test.checkout', customer: id });
  must(sim, { type: 'test.leave', body: id });
}

describe('orders', () => {
  it('that are sent before going to bed are here in the morning, on Sundays too', () => {
    const sim = slice({ day: 6 });
    must(sim, { type: 'shop.open' });
    must(sim, { type: 'order.write', product: PEAS, cartons: 1 });
    expect(previewOrder(sim.state)).toMatchObject({ fee: 150, arrives: { day: 7, time: 0 } });
    must(sim, { type: 'order.send' });
    must(sim, { type: 'clock.set', phase: 'evening', time: 19 * HOUR });
    expect(sim.state.orders.underway).toHaveLength(1);

    // The day sheet is read. What is ordered now comes with the same van, and the fee is paid already.
    must(sim, { type: 'order.write', product: PEAS, cartons: 1 });
    expect(previewOrder(sim.state)).toMatchObject({ fee: 0, arrives: { day: 7, time: 0 } });
    must(sim, { type: 'order.send' });
    sim.drain();
    must(sim, { type: 'day.end' });
    expect(sim.state.clock).toMatchObject({ day: 7, phase: 'morning' });
    expect(sim.state.orders.underway).toEqual([]);
    const peas = { product: PEAS, count: 12, at: { where: 'pavement' } };
    expect(eventsOf(sim, 'carton.arrived')).toMatchObject([peas, peas]);

    must(sim, { type: 'order.write', product: PEAS, cartons: 1 });
    expect(previewOrder(sim.state)).toMatchObject({ fee: 150, arrives: { day: 8, time: 0 } });
  });

  it('cost a fee below ƒ15, once for each van', () => {
    const sim = slice();
    must(sim, { type: 'order.write', product: PEAS, cartons: 1 });
    expect(previewOrder(sim.state)).toMatchObject({ cost: 660, fee: 150 });
    must(sim, { type: 'order.send' });
    must(sim, { type: 'order.repeat' });
    expect(previewOrder(sim.state)).toMatchObject({ cost: 660, fee: 0 });
    must(sim, { type: 'order.write', product: PEAS, cartons: 3 });
    expect(previewOrder(sim.state)).toMatchObject({ cost: 1980, fee: 0 });
  });

  it('of new lines are possible once they were offered and paid for', () => {
    const sim = slice({ day: 3 });
    refused(sim, { type: 'line.open', line: 'from_the_sea' }, 'not_offered');
    must(sim, { type: 'clock.set', phase: 'evening' });
    sim.drain();
    must(sim, { type: 'day.end' });
    expect(eventsOf(sim, 'line.offered')).toMatchObject([{ line: 'from_the_sea' }]);
    const { cash } = sim.state.money;
    must(sim, { type: 'line.open', line: 'from_the_sea' });
    expect(sim.state.money.cash).toBe(cash - lines.get('from_the_sea').fee);
    must(sim, { type: 'order.write', product: 'tidewell_sardines_in_oil', cartons: 2 });
    expect(previewOrder(sim.state)).toMatchObject({ cartons: 2, lines: [{ units: 2 * products.get('tidewell_sardines_in_oil').carton }] });
  });

  it('by express come within the hour, and always before the shop is closed', () => {
    const sim = slice();
    must(sim, { type: 'shop.open' });
    must(sim, { type: 'clock.set', time: 18 * HOUR });
    must(sim, { type: 'order.express', product: TEA });
    const { arrives } = sim.state.orders.underway[0]!;
    expect(arrives.time).toBeGreaterThanOrEqual(18 * HOUR + economy.express.leastMinutes * 60);
    expect(arrives.time).toBeLessThanOrEqual(18 * HOUR + economy.express.mostMinutes * 60);
    // The player closes early. The van unloads all the same.
    must(sim, { type: 'shop.close' });
    sim.tick();
    expect(sim.state.clock.phase).toBe('evening');
    expect(sim.state.orders.underway).toEqual([]);
    expect(stockFigures(sim.state)[TEA]?.inCartons).toBe(24);
  });
});

describe('prices', () => {
  it('are rounded to what one sees in a shop', () => {
    expect([52, 53, 87.4].map((cents) => roundPrice(cents, 5))).toEqual([50, 55, 85]);
    expect([52, 55, 87.4].map((cents) => roundPrice(cents, 10))).toEqual([50, 60, 90]);
    expect([187, 201, 92, 147, 32].map((cents) => roundPrice(cents, 95))).toEqual([195, 195, 95, 145, 35]);
    expect(roundPrice(0.4, 5)).toBe(5);
  });

  it('follow the rule of their department, but for those written by hand', () => {
    const sim = slice();
    must(sim, { type: 'price.set', product: PEAS, price: 70 });
    sim.drain();
    must(sim, { type: 'price.rule', department: 'groceries', rule: { percent: 10, rounding: 5 } });
    expect(priceOf(sim.state, PEAS)).toBe(70);
    expect(priceOf(sim.state, TEA)).toBe(175);
    expect(eventsOf(sim, 'price.changed').find(({ product }) => product === TEA)).toMatchObject({ from: 160, to: 175, cause: 'rule', slot: null });
    must(sim, { type: 'price.set', product: PEAS, price: null });
    expect(priceOf(sim.state, PEAS)).toBe(90);
    must(sim, { type: 'price.rule', department: 'groceries', rule: null });
    expect(priceOf(sim.state, PEAS)).toBe(90);
  });

  it('look like a bargain, fair or dear', () => {
    const { state } = slice();
    expect([70, 75, 85, 90].map((price) => faceOf(state, PEAS, price))).toEqual(['bargain', 'fair', 'fair', 'dear']);
  });

  it('may be half on a yellow sticker', () => {
    const { state } = slice();
    expect(stickerPriceOf(state, PEAS)).toBe(40);
    expect(priceOfUnit(state, { product: PEAS, best: 4, sticker: 40, slot: null })).toBe(40);
    expect(priceOfUnit(state, { product: PEAS, best: 4, sticker: null, slot: null })).toBe(80);
  });

  it('creep over a year, stay near the usual ones, and leave a margin', () => {
    const sim = createSim({ seed: 3 }, { systems: withOutside });
    const winters: number[] = [];
    let changes = 0;
    let quickest = 0;
    for (let day = 2; day <= 336; day++) {
      const before = Object.fromEntries(products.all.map(({ id }) => [id, fairPriceOf(sim.state, id)]));
      sim.drain();
      must(sim, { type: 'clock.set', day });
      const changed = eventsOf(sim, 'costs.changed');
      if (changed.length > 0) expect(day % 7).toBe(1);
      changes += changed.length;
      for (const { id, price, cost } of products.all) {
        const fair = fairPriceOf(sim.state, id);
        quickest = Math.max(quickest, Math.abs(fair - before[id]!) / price);
        expect(Math.abs(fair / price - 1)).toBeLessThanOrEqual(economy.prices.fairRangePart + 0.001);
        expect(Math.abs(costOf(sim.state, id) / cost - 1)).toBeLessThanOrEqual(economy.prices.costRangePart + 0.01);
        expect(costOf(sim.state, id)).toBeLessThan(fair);
      }
      winters.push(fairPriceOf(sim.state, 'ladle_and_co_tomato_soup'));
    }
    expect(changes).toBeGreaterThan(40);
    expect(quickest).toBeLessThan(0.05);
    expect(Math.max(...winters) / Math.min(...winters)).toBeGreaterThan(1.05);
  });

  it('know the seasons of groups that exist', () => {
    expect(Object.keys(seasonOfPrices).filter((group) => !groups.has(group))).toEqual([]);
  });
});

describe('the ledger', () => {
  it('asks for rent on Sunday evening, whether there is money or not', () => {
    const sim = slice({ day: 7, cash: 1_000 });
    expect(weeklyRent(sim.state)).toBe(6_000);
    sim.drain();
    must(sim, { type: 'clock.set', phase: 'evening' });
    const power = dailyPower(sim.state);
    expect(eventsOf(sim, 'bill.paid')).toMatchObject([{ bill: 'power', cents: power }, { bill: 'rent', cents: 6_000, cash: 1_000 - power - 6_000 }]);
    refused(sim, { type: 'price.set', product: PEAS, price: 1 }, 'bad_value');
    must(sim, { type: 'order.write', product: PEAS, cartons: 1 });
    refused(sim, { type: 'order.send' }, 'not_enough_money');
  });

  it('charges for the lamps that are on', () => {
    const sim = slice();
    const before = dailyPower(sim.state);
    const lamp = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'pendant_lamp')!;
    must(sim, { type: 'furniture.switch', piece: lamp.id, on: false });
    // Four lamps of 60 W for eleven hours at 20 cents: 52.8, and 39.6 without one of them.
    expect([before, dailyPower(sim.state)]).toEqual([53, 40]);
  });

  it('pays 60 % for used furniture, and nothing is free', () => {
    const sim = slice();
    const { cash } = sim.state.money;
    const { piece } = must(sim, { type: 'furniture.buy', kind: 'wall_shelf', x: 3.5, z: -5.75, rot: 0 });
    must(sim, { type: 'furniture.sell', piece });
    must(sim, { type: 'room.paint', room: 'back', floor: 'old_boards', wall: 'paint_oat' });
    expect(sim.state.money.cash).toBe(cash - 2_200 + 1_320 - 24 * 60);
    expect(sim.state.money.book.lines).toEqual([
      { category: 'furniture', about: 'wall_shelf', count: 1, cents: -2_200, worth: 0 },
      { category: 'resale', about: 'wall_shelf', count: 1, cents: 1_320, worth: 0 },
      { category: 'surfaces', about: 'back', count: 1, cents: -1_440, worth: 0 },
    ]);
  });

  it('writes what is spent in the evening into the book of the next day', () => {
    const sim = slice();
    must(sim, { type: 'clock.set', phase: 'evening' });
    const { cash } = sim.state.money;
    must(sim, { type: 'furniture.buy', kind: 'wall_shelf', x: 3.5, z: -5.75, rot: 0 });
    expect(daySheet(sim.state)).toMatchObject({ day: 2, isClosed: true, invested: 0, cashAfter: cash });
    must(sim, { type: 'day.end' });
    expect(daySheet(sim.state)).toMatchObject({ day: 3, isClosed: false, invested: 2_200, cashBefore: cash });
    expect(daySheet(sim.state, 1)).toBeNull();
  });

  it('says on the day sheet what was stolen and thrown away, at what it had cost', () => {
    const sim = slice();
    const { id } = must(sim, { type: 'test.enter', x: 3, z: -2 });
    const shelf = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'low_aisle_shelf')!;
    must(sim, { type: 'slot.take', slot: slotId(shelf.id, 0, 0), count: 2, into: 'basket', by: id });
    must(sim, { type: 'test.leave', body: id });
    must(sim, { type: 'goods.discard', slot: slotId(shelf.id, 5, 1) });
    must(sim, { type: 'clock.set', phase: 'evening' });
    const power = dailyPower(sim.state);
    expect(daySheet(sim.state)).toMatchObject({ lost: { units: 8, worth: 2 * 55 + 6 * 75 }, profit: -560 - power, visitors: 1, buyers: 0, best: null, worst: null });
  });
});

describe('the forecast for Sunday', () => {
  it('has only a rule of thumb at first', () => {
    const sim = slice({ day: 6 });
    const power = 2 * dailyPower(sim.state);
    const takings = 2 * economy.forecast.firstTakingsCents;
    const goods = Math.round(takings * economy.forecast.goodsPart);
    expect(forecastSunday(sim.state)).toEqual({ day: 7, cash: 40_000, takings, goods, power, rent: 6_000, left: 40_000 + takings - goods - power - 6_000 });
  });

  it('goes by the same day of last week later on', () => {
    const sim = slice({ day: 1 });
    for (let day = 1; day <= 12; day++) {
      sellPeas(sim, day);
      nextMorning(sim);
    }
    // Saturday and Sunday of last week: 6 and 7 tins at 80 cents. Two were sold today already.
    sellPeas(sim, 2);
    const forecast = forecastSunday(sim.state);
    expect(forecast.day).toBe(14);
    const price = priceOf(sim.state, PEAS);
    expect(forecast.takings).toBe(13 * 80 - 2 * price);
    expect(forecast.goods / forecast.takings).toBeCloseTo(55 / 80, 1);
  });
});

describe('a year', () => {
  it('stays small, adds up week by week, and can be read again', () => {
    const sim = slice({ day: 1, cash: 1e7 });
    const start = sim.state.money.cash;
    const sizes: number[] = [];
    for (let day = 1; day <= 336; day++) {
      sellPeas(sim, 1 + (day % 9));
      if (day % 28 === 0) sizes.push(JSON.stringify([sim.state.stats, sim.state.money]).length);
      nextMorning(sim);
    }
    const { stats, money } = sim.state;
    expect(stats.days).toHaveLength(14);
    expect(money.books).toHaveLength(14);
    expect(stats.weeks).toHaveLength(46);
    expect(stats.weeks.every(({ visitors, buyers }) => visitors === 7 && buyers === 7)).toBe(true);
    expect(stats.days.slice(0, -1).every(({ slots }) => Object.keys(slots).length === 0)).toBe(true);
    // Eleven more months cost less than 20 kB.
    expect(sizes.at(-1)! - sizes[0]!).toBeLessThan(20_000);
    expect(audit(sim)).toEqual([]);

    // From the first day to the last, week by week.
    let cash = start;
    for (let week = 1; week <= 48; week++) {
      const book = weekBookOf(sim.state, week);
      expect(book?.before).toBe(cash);
      cash = Object.values(book!.sums).reduce((sum, { cents }) => sum + cents, cash);
      expect(book?.sums.rent?.cents).toBe(-6_000);
    }
    expect(cash).toBe(money.cash);
    expect(cashAfter(money.book)).toBe(cash);
    expect(weekBookOf(sim.state, 50)).toBeNull();

    const loaded = loadSim(JSON.parse(JSON.stringify(sim.state)), { systems: withOutside });
    for (const world of [sim, loaded]) nextMorning(world);
    expect(hashState(loaded.state)).toBe(hashState(sim.state));
  });
});

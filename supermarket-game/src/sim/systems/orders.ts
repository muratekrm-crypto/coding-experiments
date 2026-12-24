/** Suppliers, the order form, and vans that bring what was ordered. Goods are paid for when they are ordered. */
import { economy } from '../../data/economy';
import { lines, products } from '../../data/index';
import type { LineId, ProductId } from '../../data/types';
import { HOUR } from '../../shared/calendar';
import { int } from '../../shared/rng';
import { orderLine, previewOrder, type Arrival, type Order, type OrdersState } from '../state/orders';
import { DONE, refuse, type Nothing, type SimContext, type SimSystem } from '../types';
import { deliver } from './cartons';
import { canPay, spend } from './money';

declare module '../types' {
  interface WorldState {
    orders: OrdersState;
  }
  interface NewGame {
    /** Supplier lines to begin with, instead of those that cost nothing. */
    lines?: LineId[];
  }
  interface CommandMap {
    /** Takes on a supplier line that is offered. */
    'line.open': { line: LineId };
    /** Writes on the order form: so many cartons, 0 for none. */
    'order.write': { product: ProductId; cartons: number };
    /** Empties the form. */
    'order.clear': Nothing;
    /** Fills the form in like the last time. */
    'order.repeat': Nothing;
    /** Sends the form and pays. previewOrder() says what it costs and when it comes. */
    'order.send': Nothing;
    /** One carton, brought by Cousin Bram within the hour. */
    'order.express': { product: ProductId };
  }
  interface ResultMap {
    'order.send': { order: number };
    'order.express': { order: number };
  }
  interface ReasonMap {
    /** This supplier has not offered it (yet). */
    not_offered: true;
    /** Its line is not one of ours. */
    not_supplied: true;
    /** More cartons than the van takes. */
    too_many: true;
    /** Nothing is on the form. */
    form_empty: true;
    /** Bram is on his way already. */
    van_is_out: true;
    /** He would arrive after closing time. */
    too_late: true;
  }
  interface EventMap {
    'line.offered': { line: LineId };
    'line.opened': { line: LineId; cents: number };
    /** `cartons` of this product on the form now, and what all of it costs. */
    'order.written': { product: ProductId; cartons: number; cost: number };
    'order.cleared': Nothing;
    'order.sent': { order: number; cartons: number; cost: number; fee: number; arrives: Arrival; express: boolean };
    /** The van is here. `cartons` stand on the pavement or in the loading bay now. */
    'order.arrived': { order: number; cartons: number[]; express: boolean };
  }
}

/** For the story: a supplier who is ready to deliver. */
export function offerLine(c: SimContext, line: LineId): void {
  const { open, offered } = c.state.orders;
  if (open.includes(line) || offered.includes(line)) return;
  offered.push(line);
  c.emit('line.offered', { line });
}

function send(c: SimContext, order: Omit<Order, 'id'>): number {
  const id = c.newId();
  const { cost, fee, arrives, express } = order;
  for (const line of order.lines) spend(c, line.cost, { category: 'goods', about: line.product, count: line.units });
  if (fee > 0) spend(c, fee, { category: 'delivery', about: express ? 'express' : null });
  c.state.orders.underway.push({ id, ...order });
  const cartons = order.lines.reduce((sum, line) => sum + line.cartons, 0);
  c.emit('order.sent', { order: id, cartons, cost, fee, arrives: { ...arrives }, express });
  return id;
}

/** Unloads every van that is due. In the evening Cousin Bram is let in as well, if he is still on his way. */
function unload(c: SimContext): void {
  const { orders, clock } = c.state;
  const now = clock.phase === 'evening' ? Infinity : clock.time;
  const isDue = ({ arrives: { day, time } }: Order) => day < clock.day || (day === clock.day && time <= now);
  if (!orders.underway.some(isDue)) return;
  const due = orders.underway.filter(isDue);
  orders.underway = orders.underway.filter((order) => !isDue(order));
  for (const { id, lines: goods, express } of due) {
    c.emit('order.arrived', { order: id, cartons: deliver(c, goods, c.rng(), id), express });
  }
}

export const orders: SimSystem = {
  id: 'orders',
  part: 'money',

  init(c, { lines: open = lines.all.filter(({ fee }) => fee === 0).map(({ id }) => id) }) {
    for (const line of open) lines.get(line);
    // What is on offer when the shop begins is no news.
    const offered = lines.all.filter(({ id, from }) => from !== null && from <= c.state.clock.day && !open.includes(id)).map(({ id }) => id);
    c.state.orders = { open: [...open], offered, form: {}, last: {}, underway: [] };
  },

  tick(c) {
    if (c.state.orders.underway.length > 0) unload(c);
  },

  on: {
    'day.began'(c, { day }) {
      for (const { id, from } of lines.all) if (from !== null && from <= day) offerLine(c, id);
      unload(c);
    },
    'phase.changed'(c, { to }) {
      if (to === 'evening') unload(c);
    },
  },

  commands: {
    'line.open'(c, { line }) {
      if (!lines.has(line)) return refuse('not_found');
      const { orders: ours } = c.state;
      if (ours.open.includes(line)) return refuse('already_ours');
      if (!ours.offered.includes(line)) return refuse('not_offered');
      const { fee: cents } = lines.get(line);
      if (!spend(c, cents, { category: 'suppliers', about: line })) return refuse('not_enough_money');
      ours.offered = ours.offered.filter((other) => other !== line);
      ours.open.push(line);
      c.emit('line.opened', { line, cents });
      return DONE;
    },

    'order.write'(c, { product, cartons }) {
      if (!products.has(product)) return refuse('not_found');
      if (!Number.isInteger(cartons) || cartons < 0) return refuse('bad_value');
      const { form, open } = c.state.orders;
      if (!open.includes(products.get(product).line)) return refuse('not_supplied');
      const before = form[product] ?? 0;
      if (cartons === before) return refuse('nothing_to_do');
      const all = Object.values(form).reduce((sum, many) => sum + many, 0) - before + cartons;
      if (all > economy.orders.mostCartons) return refuse('too_many');
      if (cartons === 0) delete form[product];
      else form[product] = cartons;
      c.emit('order.written', { product, cartons, cost: previewOrder(c.state).cost });
      return DONE;
    },

    'order.clear'(c) {
      if (Object.keys(c.state.orders.form).length === 0) return refuse('nothing_to_do');
      c.state.orders.form = {};
      c.emit('order.cleared', {});
      return DONE;
    },

    'order.repeat'(c) {
      const { last, form } = c.state.orders;
      const written = Object.entries(last).filter(([product, cartons]) => form[product] !== cartons);
      if (written.length === 0) return refuse('nothing_to_do');
      c.state.orders.form = { ...last };
      const { cost } = previewOrder(c.state);
      for (const [product, cartons] of written) c.emit('order.written', { product, cartons, cost });
      return DONE;
    },

    'order.send'(c) {
      const { lines: goods, cost, fee, arrives } = previewOrder(c.state);
      if (goods.length === 0) return refuse('form_empty');
      if (!canPay(c.state, cost + fee)) return refuse('not_enough_money');
      c.state.orders.last = c.state.orders.form;
      c.state.orders.form = {};
      return { ok: true, order: send(c, { lines: goods, cost, fee, express: false, arrives }) };
    },

    'order.express'(c, { product }) {
      if (!products.has(product)) return refuse('not_found');
      const { orders: ours, clock } = c.state;
      if (!ours.open.includes(products.get(product).line)) return refuse('not_supplied');
      if (clock.phase !== 'morning' && clock.phase !== 'open') return refuse('wrong_phase');
      if (ours.underway.some(({ express }) => express)) return refuse('van_is_out');
      const { feeCents: fee, leastMinutes, mostMinutes } = economy.express;
      // In the morning the clock stands still, so he comes after opening.
      if (clock.time + (mostMinutes / 60) * HOUR > clock.closes) return refuse('too_late');
      const line = orderLine(c.state, product, 1);
      if (!canPay(c.state, line.cost + fee)) return refuse('not_enough_money');
      const arrives = { day: clock.day, time: clock.time + int(c.rng(), leastMinutes, mostMinutes) * 60 };
      return { ok: true, order: send(c, { lines: [line], cost: line.cost, fee, express: true, arrives }) };
    },
  },
};

/** Who supplies us, what is on the order form and what is on its way. */
import { economy } from '../../data/economy';
import { products } from '../../data/index';
import type { LineId, ProductId } from '../../data/types';
import type { WorldState } from '../types';
import { costOf } from './prices';

export interface OrdersState {
  /** Lines we are supplied with. */
  open: LineId[];
  /** Lines we could take on. */
  offered: LineId[];
  /** The order form: cartons of each product. */
  form: Record<ProductId, number>;
  /** The form as it was when it was last sent, to be repeated. */
  last: Record<ProductId, number>;
  /** Paid for and not here yet. */
  underway: Order[];
}

export interface Order {
  id: number;
  lines: OrderLine[];
  /** Cents for the goods, and for bringing them. */
  cost: number;
  fee: number;
  /** Cousin Bram brings it. */
  express: boolean;
  arrives: Arrival;
}

export interface OrderLine {
  product: ProductId;
  cartons: number;
  units: number;
  /** Cents for the whole line. */
  cost: number;
}

/**
 * The van comes every morning before the shop opens, whenever the order was sent the day before: then `time` is 0.
 * For Cousin Bram it is in seconds since midnight.
 */
export interface Arrival {
  day: number;
  time: number;
}

/** What the form comes to at this moment. */
export interface OrderPreview {
  lines: OrderLine[];
  cartons: number;
  cost: number;
  fee: number;
  arrives: Arrival;
}

/** Cents for a full carton now. */
export function cartonCostOf(state: WorldState, product: ProductId): number {
  return costOf(state, product) * products.get(product).carton;
}

export function orderLine(state: WorldState, product: ProductId, cartons: number): OrderLine {
  return { product, cartons, units: cartons * products.get(product).carton, cost: cartons * cartonCostOf(state, product) };
}

export function previewOrder(state: WorldState): OrderPreview {
  const { orders: { form, underway }, clock } = state;
  const lines = Object.entries(form).map(([product, cartons]) => orderLine(state, product, cartons));
  const cost = lines.reduce((sum, line) => sum + line.cost, 0);
  // What comes with the same van counts together, and it is paid only once.
  const together = underway.filter((order) => !order.express);
  const total = together.reduce((sum, order) => sum + order.cost, cost);
  const isCharged = cost > 0 && total < economy.orders.minimumCents && !together.some((order) => order.fee > 0);
  return {
    lines,
    cartons: lines.reduce((sum, line) => sum + line.cartons, 0),
    cost,
    fee: isCharged ? economy.orders.feeCents : 0,
    arrives: { day: clock.day + 1, time: 0 },
  };
}

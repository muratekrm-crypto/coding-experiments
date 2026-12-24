/** The clipboard with tomorrow's order, in its plain form. */
import { plural } from '../../shared/text';

export const orderWords = {
  title: (day: string) => `For ${day}`,
  /** Beside what there is to spend. */
  till: 'in the till',
  goods: 'Goods',
  shelf: 'Shelves',
  shelfHint: 'Units on the shelves',
  back: 'Cartons',
  backHint: 'Units in cartons, wherever they stand',
  sold: 'Sold',
  soldHint: { today: 'Units sold today', yesterday: 'Units sold yesterday' },
  carton: 'A carton',
  order: 'Order',
  none: 'none',
  /** Read out: "Cartons of Garden Peas" */
  cartonsOf: (name: string) => `Cartons of ${name}`,
  fee: (fee: string, least: string) => `${fee} of it for the van. From ${least} it comes free.`,
  underway: (cartons: number) => `${plural(cartons, 'carton')} on the way already.`,
  send: 'Order for',
  again: 'As last time',
  away: 'Put it away',
  nothing: 'Set a number first',
  short: (cents: string) => `${cents} short`,
  full: 'The van is full',
  /** Above the lines of goods the wholesaler could bring as well. */
  more: 'The wholesaler has more. Pay once, then order it like the rest.',
  /** What comes in the next days: "Thursday: From the sea" */
  soon: (day: string, names: string) => `${day}: ${names}`,
  takeOn: 'Take on',
  taken: (line: string, goods: number) => `${line}: ${plural(goods, 'new kind')} on the list.`,
  sent: (cartons: number) => `${plural(cartons, 'carton')}, on the pavement tomorrow morning.`,
} as const;

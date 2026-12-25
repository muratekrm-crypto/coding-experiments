/**
 * What the shop has on the first morning, what the neighbours have on theirs, and which copies are not
 * worth the box they come in. What parts cost is in `prices.ts`, and Nurten knows it by heart.
 */
import type { CarContent } from '../sim/car/types.ts';
import type { DayContent } from '../sim/day/types.ts';
import type { Prices } from '../sim/job/types.ts';
import type { PeopleContent } from '../sim/people/types.ts';
import type { Stock, TradeContent } from '../sim/trade/types.ts';
import { demirkuyu } from './people/index.ts';
import { table } from './riza.ts';
import { tools } from './tools.ts';

export const stock: Stock = {
  // Twenty-seven years, and this is what was left over.
  shelf: [
    { kind: 'belt', grade: 'original' },
    { kind: 'plug', grade: 'copy' }, { kind: 'plug', grade: 'copy' }, { kind: 'plug', grade: 'copy' }, { kind: 'plug', grade: 'copy' },
    { kind: 'oil_filter', grade: 'original' },
    { kind: 'hanger', grade: 'original' }, { kind: 'hanger', grade: 'original' },
    { kind: 'coil', grade: 'used', own: { wear: 0.3, dirt: 0.4 } },
    { kind: 'wiper', grade: 'original' },
  ],
  box: [
    { kind: 'alternator', grade: 'used', own: { wear: 0.5, damage: 0.7, dirt: 0.5 } },
    { kind: 'belt', grade: 'used', own: { wear: 0.9, damage: 0.4 } },
    { kind: 'plug', grade: 'used', own: { wear: 0.8, dirt: 0.7 } },
    { kind: 'radiator', grade: 'used', own: { wear: 0.4, damage: 0.35, dirt: 0.3 } },
    { kind: 'hose', grade: 'used', own: { wear: 0.8, damage: 0.6 } },
  ],
  materials: {
    tape: { holds: 10, price: 3, from: 'nurten' },
    tube: { holds: 6, price: 4, from: 'nurten' },
    wire: { holds: 12, price: 2, from: 'nurten' },
    tie: { holds: 10, price: 3, from: 'nurten' },
    putty: { holds: 4, price: 8, from: 'nurten' },
    rope: { holds: 6, price: 2, from: 'nurten' },
    honey: { holds: 5, price: 6, from: 'riza' },
    tights: { holds: 2, price: 0, from: 'house' },
    soap: { holds: 8, price: 0, from: 'house' },
    gum: { holds: 3, price: 0, from: 'house' },
    tin: { holds: 3, price: 0, from: 'house' },
    card: { holds: 6, price: 0, from: 'house' },
    foil: { holds: 4, price: 0, from: 'house' },
    egg: { holds: 2, price: 0, from: 'house' },
  },
  // Without it nobody would ever earn anything by putting the better one in.
  rebate: 0.1,
  // Rubber, copper and coal are where a copy saves its money. Tin is tin.
  copies: {
    belt: 'poor', points: 'poor', lead: 'poor', wiper: 'poor', rad_cap: 'poor',
    lamp: 'good', radiator: 'good', silencer: 'good', air_filter: 'good', fuel_filter: 'good', clamp: 'good', strap: 'good', disc: 'good', drum: 'good',
  },
  mends: {
    radiator: { how: 'solders', price: 35 },
    tank: { how: 'solders', price: 32 },
    alternator: { how: 'presses', price: 30 },
    water_pump: { how: 'presses', price: 22 },
    bearing: { how: 'presses', price: 10 },
    head: { how: 'skims', price: 90 },
    disc: { how: 'skims', price: 14 },
    drum: { how: 'skims', price: 12 },
    silencer: { how: 'welds', price: 14 },
    pipe: { how: 'welds', price: 9 },
    manifold: { how: 'welds', price: 25 },
    valve: { how: 'grinds', price: 8 },
    starter: { how: 'turns', price: 30 },
    distributor: { how: 'turns', price: 26 },
    carburettor: { how: 'turns', price: 40 },
    joint: { how: 'turns', price: 9 },
    track_rod: { how: 'turns', price: 9 },
  },
  runners: {
    boy: { coin: 2, minutes: 25 },
    zeyno: { coin: 0, minutes: 20, since: 'zeyno' },
  },
  shut: { nurten: ['nurten shut'] },
};

/** For whoever makes a game with a shelf: `{ ...demirkuyu, ...trade }`. */
export const trade: TradeContent = { trade: { stock, tools, table } };

/** Everybody in the street, with their counters open. */
export const market: CarContent & PeopleContent & { prices: Prices } & DayContent & TradeContent = { ...demirkuyu, ...trade };

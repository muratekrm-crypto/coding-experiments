/**
 * Who comes in: the kinds of passers-by, and what makes them different. This file says what somebody is; what a mind
 * does with it is in src/sim/mind. Lengths are in metres, times in real seconds, money in cents. Where there are two
 * numbers, everybody is somewhere between them.
 */
import type { Weekday } from '../shared/calendar';
import { createTable } from './table';
import type { GroupId } from './types';

type Span = [number, number];

export type KindId = 'commuter' | 'pensioner' | 'parent' | 'schoolchild';

export interface Kind {
  id: KindId;

  /** How many of them there are, or groups of them, compared with the others, if the shop has what they want. */
  share: number;
  /** For every hour from 8 to 18: how many come then, compared with the other hours. */
  hours: number[];
  /** Monday to Sunday, compared with an average day. */
  weekdays: number[];
  /** How many come together. */
  party: Span;

  height: Span;
  /** How far below their eyes they see best. */
  looksDown: number;
  pace: Span;
  /** Half the width they need, with their pram if they have one. */
  radius: number;
  /** Somebody small who is with them and points at things: another pair of eyes. */
  child?: { eye: number; looksDown: number; liking: Partial<Record<GroupId, number>>; others: number };

  /** Things on the list, if the shop has little to offer. The list grows with the range. */
  needs: Span;
  /** How much more or less often than others they want a group, */
  liking: Partial<Record<GroupId, number>>;
  /** and every group that is not named. */
  others: number;
  purse: Span;
  /** The day on which their money comes, and they have more of it with them. */
  richOn: Weekday | null;
  /** Part of the purse for what was not on the list. */
  treats: number;
  /** −1 does not look at prices, 1 counts every cent. */
  thrift: Span;

  /** How long they look along a shelf for something. */
  looks: Span;
  /** At how many shelves they look for what they have not found: one more for everything that makes their list longer than usual, */
  searches: Span;
  /** and at how many more just so, once they have everything. */
  strolls: Span;
  /** How likely they were here lately: then they know at which shelf each kind of goods stood yesterday, and look for it there first. */
  local: number;
  /** How likely they even remember the very place of a thing on their list, if one finds it there. */
  knows: number;
  /** How likely they are to ask. */
  asks: number;
  /** How long they stand waiting to be served. */
  patience: Span;
  /** Seconds from one thing to the next while they lay their goods on the counter. */
  lays: number;
  pays: Partial<Record<'round' | 'exact' | 'small' | 'card', number>>;
  /** How likely they are to give back what was too much. */
  honest: number;
  /** 0 never leaves a tip, 1 often. */
  generous: Span;
}

export const kinds = createTable<Kind>('kind of people', [
  {
    // In a hurry, before and after work: knows what it wants, sees what lies on the way, and hates a queue.
    id: 'commuter',
    share: 1,
    hours: [8, 5, 2, 1, 3, 2, 1, 1, 3, 7, 6],
    weekdays: [1.15, 1.1, 1.1, 1.1, 1.2, 0.5, 0.4],
    party: [1, 1],
    height: [1.62, 1.86],
    looksDown: 0.22,
    pace: [1.45, 1.65],
    radius: 0.28,
    needs: [2, 3],
    liking: {
      coffee_and_cocoa: 2.2, bread: 1.8, papers: 2.5, pastries: 2, juice: 1.5, chocolate: 1.3, soups: 1.2, frozen_meals: 1.8, cold_cuts: 1.3,
      baking: 0.4, sugar: 0.5, cleaning: 0.5, cooking_vegetables: 0.5, pets: 0.6,
    },
    others: 1,
    purse: [800, 2500],
    richOn: 'fri',
    treats: 0.3,
    thrift: [-0.6, 0.4],
    looks: [1.5, 2.2],
    searches: [3, 5],
    strolls: [0, 1],
    local: 0.7,
    knows: 0.2,
    asks: 0.15,
    patience: [28, 50],
    lays: 0.4,
    pays: { round: 0.45, exact: 0.1, card: 0.45 },
    honest: 0.85,
    generous: [0.1, 0.8],
  },
  {
    // Has time, bends down, reads the tags, asks, and counts out the exact change.
    id: 'pensioner',
    share: 1,
    hours: [3, 8, 9, 6, 3, 1, 3, 5, 3, 1, 0],
    weekdays: [1, 1, 1.1, 1.7, 1, 0.7, 0.5],
    party: [1, 1],
    height: [1.5, 1.72],
    looksDown: 0.28,
    pace: [0.9, 1.1],
    radius: 0.28,
    needs: [3, 4],
    liking: {
      tea: 1.7, biscuits: 1.4, papers: 1.6, soups: 1.3, tinned_fish: 1.3, bread: 1.2, flowers: 1.4, sugar: 1.2, spreads: 1.2, crisps_and_nuts: 0.4,
      soda: 0.3, frozen_meals: 0.4, cereal: 0.6, ice_cream: 0.7,
    },
    others: 1,
    purse: [900, 2200],
    richOn: 'thu',
    treats: 0.18,
    thrift: [0, 0.9],
    looks: [2.4, 3.8],
    searches: [5, 9],
    strolls: [0, 2],
    local: 0.9,
    knows: 0.3,
    asks: 0.5,
    patience: [55, 90],
    lays: 0.6,
    pays: { exact: 0.7, round: 0.3 },
    honest: 0.95,
    generous: [0, 0.4],
  },
  {
    // A long list, a pram that needs a metre of aisle, and somebody in it who sees what stands low.
    id: 'parent',
    share: 0.8,
    hours: [1, 4, 7, 5, 2, 1, 3, 6, 6, 4, 1],
    weekdays: [1, 0.9, 0.9, 0.9, 1.1, 1.6, 0.6],
    party: [1, 1],
    height: [1.58, 1.8],
    looksDown: 0.22,
    pace: [1.15, 1.35],
    radius: 0.5,
    child: { eye: 0.95, looksDown: 0.5, liking: { sweets: 1.2, chocolate: 1.1, biscuits: 1.2, cereal: 1.4, yoghurt_and_puddings: 1, ice_cream: 1 }, others: 0.1 },
    needs: [3, 5],
    liking: {
      milk: 1.6, yoghurt_and_puddings: 1.8, fruit: 1.6, paper_goods: 2, cereal: 1.7, biscuits: 1.2, pasta: 1.4, sauces: 1.2, eggs: 1.3, first_aid: 1.4,
      soap_and_hair: 1.3, papers: 0.4, delicacies: 0.6,
    },
    others: 1,
    purse: [1500, 4000],
    richOn: 'fri',
    treats: 0.2,
    thrift: [-0.2, 0.6],
    looks: [1.5, 2.4],
    searches: [4, 7],
    strolls: [0, 1],
    local: 0.8,
    knows: 0.25,
    asks: 0.35,
    patience: [35, 60],
    lays: 0.4,
    pays: { round: 0.5, exact: 0.1, card: 0.4 },
    honest: 0.9,
    generous: [0.1, 0.6],
  },
  {
    // Two or three after school, eyes at 1.05 m, a fist full of coins, and all afternoon to spend them.
    id: 'schoolchild',
    share: 0.5,
    hours: [3, 0, 0, 0, 2, 6, 8, 7, 4, 2, 0],
    weekdays: [1, 1, 1, 1, 1.1, 1, 0.7],
    party: [2, 3],
    height: [1.08, 1.26],
    looksDown: 0.75,
    pace: [1.3, 1.55],
    radius: 0.24,
    needs: [1, 1],
    liking: { sweets: 4, chocolate: 2.6, crisps_and_nuts: 2.4, soda: 2, ice_cream: 3, biscuits: 1.3, pastries: 1.2, cards_and_stamps: 0.6, juice: 0.5, fruit: 0.3 },
    others: 0.08,
    purse: [100, 350],
    richOn: null,
    treats: 0.9,
    thrift: [-0.4, 0.6],
    looks: [1.6, 3],
    searches: [3, 6],
    strolls: [0, 2],
    local: 0.8,
    knows: 0.15,
    asks: 0.2,
    patience: [25, 45],
    lays: 0.4,
    pays: { small: 1 },
    honest: 0.75,
    generous: [0, 0.1],
  },
]);

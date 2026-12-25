/** Everything the till prints on the day sheet, and what stands beside it. */
import type { Miss } from '../../sim/state/looks';
import type { Category } from '../../sim/state/money';
import type { Effect, Height } from '../../sim/systems/changes';
import type { GroupId } from '../types';

export const sheetWords = {
  shop: 'Quill’s Corner Shop',
  street: '17 Lantern Street, Ternsea',
  morning: 'In the till this morning',
  sales: 'Sales',
  goods: 'New goods',
  invested: 'Put into the shop',
  /** Loans and gifts. */
  other: 'Borrowed or given',
  evening: 'In the till tonight',
  /** After costs, and what the sold goods had cost. */
  earned: 'Profit',
  people: 'People',
  bought: 'Of them bought',
  found: 'Found everything',
  /** Above the list of what the others went without. */
  vain: 'Looked in vain for',
  changes: 'Small Changes',
  /** Above the numbers of the day before and of today. */
  before: 'before',
  now: 'now',
  looks: 'looks',
  sold: 'sold',
  /** The stamp beside two that belong together. */
  pair: 'Pair found',
  ignored: 'Most seen, never bought',
  dark: 'Darkest corner',
  noDark: 'none',
  noIgnored: 'none',
  /** No change was made, on the first day and later. */
  untouched: 'Nothing was moved. Nothing to compare.',
  /** Changes were made, but there was no day before. */
  tomorrow: 'Tomorrow there are two days to compare.',
  tear: 'Tear it off',
  faster: 'Print faster',
  away: 'Put it away',
  order: 'Order for tomorrow',
} as const;

/** Lines of money besides sales and goods. */
export const categoryWords: Partial<Record<Category, string>> = {
  tips: 'Tips', standing_orders: 'Standing orders', deposits: 'Deposits', cardboard: 'Cardboard', resale: 'Sold furniture',
  delivery: 'Delivery', rent: 'Rent', power: 'Light and power', wages: 'Wages', repairs: 'Repairs', adverts: 'Adverts', till_differences: 'Wrong change',
};

const heights: Record<Height, string> = {
  floor: 'to the bottom shelf', knees: 'to knee height', hands: 'to hip height', eyes: 'to eye level', top: 'to the top shelf',
};

/** How a change is called. `whole`: it was done to all that stands on a shelf. */
export const changeWords = {
  up: (height: Height) => heights[height],
  down: (height: Height) => heights[height],
  moved: 'to another shelf',
  shelf: 'stands elsewhere, shelf and all',
  dearer: (from: string, to: string) => `up from ${from} to ${to}`,
  cheaper: (from: string, to: string) => `down from ${from} to ${to}`,
  lighter: 'has more light',
  darker: 'has less light',
  wider: 'more room',
  narrower: 'less room',
  paired: (group: string) => `next to the ${group}`,
  fresh: 'new on the shelf',
  /** "Sugar and 3 more" */
  more: (name: string, others: number) => `${name} and ${others} more`,
};

/** What came of it: looks first, then sales. */
export const outcomes: Record<Effect, Record<Effect, string>> = {
  more: { more: 'More looks, and more sold.', same: 'Seen more. It sold about the same.', fewer: 'Seen more, bought less.' },
  same: { more: 'Seen as often, and bought more.', same: 'It made no difference.', fewer: 'Seen as often, but bought less.' },
  fewer: { more: 'Seen less, bought more.', same: 'Seen less. It sold about the same.', fewer: 'It did harm. Fewer see it there.' },
};

const TIMES = ['', '', 'Twice', 'Three times', 'Four times', 'Five times', 'Six times', 'Seven times', 'Eight times', 'Nine times', 'Ten times'];

export const outcomeWords = {
  /** The numbers differ, but by no more than from one day to another. */
  chance: 'May be chance. One more day will tell.',
  /** The looks are certain, the sales are not. */
  unsure: { more: 'Seen more. The sales may be chance.', fewer: 'Seen less. The sales may be chance.' },
  early: 'Too few people to tell. Ask tomorrow.',
  /** People took it because of what stands beside it. */
  paired: (times: number) => `${times} took both.`,
  /** Nobody looked at it on the day before, and now it is bought. */
  found: 'Nobody saw it before. Now it sells.',
  /** At least twice as many looks, and more of it sold. */
  many: (times: number) => `${TIMES[Math.min(times, TIMES.length - 1)]} the looks, and it sells.`,
};

/**
 * What Dot writes about the first line of what people went without: so that she never speaks of something that does not
 * stand on the sheet. {goods} is a group as in `inShort`, one or many: no word may depend on it.
 */
export const dotOnMisses: Partial<Record<Miss, readonly string[]>> = {
  too_low: ['The {goods}? By the ankles. Nobody bends, dear.', 'I kept the {goods} down there, too. Nine years.'],
  too_high: ['Nobody brings a ladder for the {goods}.', 'Up there I forgot about the {goods} myself.'],
  dark: ['I kept a torch by the {goods}. Buy a lamp.', 'The {goods}? In the dark I sold mostly the wrong things.'],
  untidy: ['What is left of the {goods} hides at the back.', 'Face up the {goods}. It is like combing hair.'],
  few: ['A board with hardly any {goods} looks closed.', 'Nobody trusts the last of the {goods}. Fill up.'],
  misplaced: ['The {goods} among strangers. I would get lost, too.', 'The {goods} would like company of the same kind.'],
  overlooked: ['They stood right before the {goods}. I was like that.'],
  not_passed: ['Nobody gets as far as the {goods}. I rarely did.', 'The {goods}? People turn round before they get there.'],
  not_carried: ['They ask for {goods}. The clipboard listens, dear.', 'No {goods} in the house. I would write that down.'],
  dear: ['They saw the price first and the {goods} second.'],
  crowded: ['Everybody wants the {goods} at once. Give them room.'],
  narrow: ['A pram does not bend. Make way to the {goods}.'],
  closed: ['Some came for {goods} at the last bell. Some always do.'],
};

/** The same for goods that mostly children want: "too high" may be the eye level of everybody else. */
export const dotOnSmallOnes: readonly string[] = ['Children want {goods}, dear. Children are short.', 'Kneel down once. Can you see the {goods} from there?'];

/** Everybody went home with all they came for. */
export const dotOnNone: readonly string[] = ['Everybody found everything. I had to sit down.', 'Nobody went without. Write down the date, dear.'];

/** And about something that was moved, on a day with too few people to tell. */
export const dotTooEarly: readonly string[] = ['Too early to tell. Leave it alone for one more day.', 'One day says little. Do not move it back yet.'];

/** Short names of groups, as one says them in the shop: "next to the tea". */
export const inShort: Partial<Record<GroupId, string>> = {
  tinned_vegetables: 'tins', tinned_fish: 'tinned fish', rice_and_grains: 'rice', coffee_and_cocoa: 'coffee', spreads: 'jam', baking: 'flour',
  crisps_and_nuts: 'crisps', salt_and_spices: 'salt', oil_and_vinegar: 'oil', soap_and_hair: 'soap', butter_and_cream: 'butter',
  frozen_vegetables: 'frozen veg', yoghurt_and_puddings: 'yoghurt', cooking_vegetables: 'vegetables', cards_and_stamps: 'cards', cleaning: 'soap powder', candles_and_matches: 'candles',
  batteries_and_bulbs: 'batteries', pets: 'cat food', counter_cheese_and_salads: 'counter cheese', teeth: 'toothpaste', first_aid: 'plasters', season_goods: 'decorations',
};

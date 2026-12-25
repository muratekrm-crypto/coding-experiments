/** Everything the till prints on the day sheet, and what stands beside it. */
import type { Weekday } from '../../shared/calendar';
import type { Category } from '../../sim/state/money';
import type { Effect, Height } from '../../sim/systems/changes';
import type { GroupId } from '../types';

export const sheetWords = {
  /** As it is painted on the counter and over the door. */
  shop: 'D. Quill · Provisions',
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
  bought: 'Bought',
  /** Went home with everything they came for. */
  found: 'Found all',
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
  /** The goods most people had their eyes on and nobody bought, and those in the darkest corner. Nothing is printed if there are none. */
  ignored: 'Only looked at',
  dark: 'Darkest corner',
  /** No change was made, on the first day and later. */
  untouched: 'Nothing was moved. Nothing to compare.',
  /** Changes were made, but there was no day before. */
  tomorrow: 'Tomorrow there are two days to compare.',
  tear: 'Tear it off',
  faster: 'Print faster',
  away: 'Put it away',
  order: 'Order for tomorrow',
} as const;

export const dayNames: Record<Weekday, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

/** The foot of the sheet: what is to come, and only what is certain. */
export const aheadWords = {
  title: 'Ahead',
  tomorrow: 'Tomorrow',
  /** Exactly a week from now. */
  inAWeek: (weekday: string) => `Next ${weekday}`,
  goods: (names: string) => `New: ${names}`,
  rent: (sum: string) => `Rent ${sum}`,
  /** What the till will do about the rent, if the days go on like the last ones. */
  usual: { enough: 'As things go, the till will do.', close: 'As things go, the till will just do.', short: (sum: string) => `As things go, ${sum} will be missing.` },
  /** The same after one day or two, which say little. */
  early: { enough: 'Early to say. The till should do.', close: 'Early to say. The till may just do.', short: (sum: string) => `Early to say. ${sum} may be missing.` },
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
  /** On the same board with nothing between them, and otherwise. */
  beside: (group: string) => `next to the ${group}`,
  near: (group: string) => `near the ${group}`,
  fresh: 'new on the shelf',
  freshly: (name: string) => `${name}, new`,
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
  early: 'Too early to tell. Ask tomorrow.',
  /** People took it because of what stands beside it. */
  paired: (times: number) => `${times} took both.`,
  /** Nobody looked at it on the day before, and now it is bought. */
  found: 'Nobody saw it before. Now it sells.',
  /** At least twice as many looks, and more of it sold. */
  many: (times: number) => `${TIMES[Math.min(times, TIMES.length - 1)]} the looks, and it sells.`,
};

/** Short names of groups, as one says them in the shop: "next to the tea". */
export const inShort: Partial<Record<GroupId, string>> = {
  tinned_vegetables: 'tins', tinned_fish: 'tinned fish', rice_and_grains: 'rice', coffee_and_cocoa: 'coffee', spreads: 'jam', baking: 'flour',
  crisps_and_nuts: 'crisps', salt_and_spices: 'salt', oil_and_vinegar: 'oil', soap_and_hair: 'soap', butter_and_cream: 'butter',
  frozen_vegetables: 'frozen veg', yoghurt_and_puddings: 'yoghurt', cooking_vegetables: 'vegetables', cards_and_stamps: 'cards', cleaning: 'soap powder', candles_and_matches: 'candles',
  batteries_and_bulbs: 'batteries', pets: 'cat food', counter_cheese_and_salads: 'counter cheese', teeth: 'toothpaste', first_aid: 'plasters', season_goods: 'decorations',
};

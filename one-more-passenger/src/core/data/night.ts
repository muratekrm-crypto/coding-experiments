import type { RuleId } from '../acts/cityrules.ts';
import type { Content, PartDef } from '../content.ts';
import type { Stat } from '../sheet.ts';
import { ACT4, EVERYBODY } from './act4.ts';

/*
 * Night Shift. Everybody has been to the last stop, and now everybody wants to go home. A night takes about ten minutes; what is at which
 * stop follows from its number, so that Night 14 is the same for everybody. Nobody stays aboard: every trip brings home whoever is in.
 */

/** Numbers of the night. People are heads, times are seconds. */
export const NIGHT = {
  /** From midnight to six. The door stays open for so many seconds after that, for whoever is just at it. */
  long: 540,
  hours: 6,
  grace: 40,
  /** On the road, until the bus goes on by itself to the first of the three places that it could go to. */
  road: 7,
  offers: 3,
  /** Giants at each stop, and how many people the first one at the first stop is; so many times more at every further stop, and behind each other. */
  giants: 5,
  people: 2700,
  later: 1.05,
  behind: 1.22,
  /** The bus is so many times roomier than in the city with the same parts. */
  room: 1.3,
  /** An ordinary shove takes so many times what it took in the city, and in some places still more: nobody wants to spend a night on one ferry. */
  bite: 2.7,
  slow: { soap: 1.25, jetlag: 1.3, whistle: 1.7 } as Partial<Record<RuleId, number>>,
  /** What a guest's rule can be worth at most, as a factor. */
  guest: 2.4,
  /** From this stop on somebody strange may be among them, and from that one on some have two guests. `odd`: the chance of it for each place in the line; it grows by `odder` with every stop. */
  strangeFrom: 1,
  twoFrom: 6,
  odd: [0, 0.1, 0.35, 0.7, 1],
  odder: 0.025,
  /** Coins for a wish. */
  wish: 10_000,
} as const;

/** Rules that can come along as a guest, by the rule that they visit. Soap, floors and the other time of day want the hand for themselves: they are never guests. */
export const GUESTS: Readonly<Record<RuleId, readonly RuleId[]>> = {
  slosh: ['band', 'asleep', 'stamps', 'wave', 'whistle'],
  carpet: ['slosh', 'band', 'asleep', 'stamps', 'whistle'],
  wave: ['band', 'slosh', 'stamps', 'asleep', 'whistle'],
  asleep: ['slosh', 'carpet', 'band', 'stamps'],
  band: ['slosh', 'carpet', 'stamps', 'whistle', 'wave'],
  soap: ['band', 'slosh', 'stamps', 'asleep'],
  whistle: ['slosh', 'band', 'stamps'],
  stamps: ['slosh', 'carpet', 'band', 'asleep', 'whistle'],
  jetlag: ['band', 'carpet', 'stamps', 'whistle'],
  floors: ['slosh', 'band', 'asleep', 'stamps', 'whistle'],
};
/** Two guests that get on with each other. */
export const PAIRS: readonly (readonly [RuleId, RuleId])[] = [['band', 'stamps'], ['slosh', 'stamps'], ['asleep', 'stamps'], ['slosh', 'band'], ['band', 'whistle'], ['stamps', 'whistle'], ['slosh', 'whistle'], ['carpet', 'stamps']];

/** What they are called: `{}` is the noun of the kind. */
export const NOUNS: Readonly<Record<string, string>> = {
  ferry: 'ferry', market: 'bazaar', 'wedding-hall': 'wedding', campus: 'lecture', hamam: 'bathhouse', stadium: 'stadium', factory: 'night shift', ministry: 'ministry', airliner: 'airliner', tower: 'tower block',
};
export const WITH: Readonly<Record<RuleId, string>> = {
  slosh: 'A seasick {}', carpet: 'A {} on a carpet', wave: 'A {}, standing up', asleep: 'A sleepwalking {}', band: 'A {} with a band', soap: 'A {} in a towel', whistle: 'A {} on overtime', stamps: 'A {} in triplicate', jetlag: 'A {} from tomorrow', floors: 'A folding {}',
};
/** And who stands behind them. */
export const BEHIND = ['', 'The same again', 'Their neighbours', 'Whoever heard about it', 'And everybody else'] as const;

/** What the guest does here, on the sign: twenty-eight letters. */
export const GUEST_SIGN: Readonly<Record<RuleId, string>> = {
  slosh: 'It sways. Go with it.', carpet: 'Two quick ones: they glide.', wave: 'Hold on for a wave.', asleep: 'Softly. They are asleep.', band: 'Keep the beat of the band.', soap: 'Soap. Hold them.', whistle: 'Shove on the whistle.', stamps: 'A stamp helps.', jetlag: 'They breathe tomorrow.', floors: 'Fold them.',
};

/** Somebody who is only out at night. `does`: how the bus changes as long as they are at the door. */
export interface Visitor {
  id: string;
  kind: string;
  name: string;
  /** Said as they roll up. */
  about: string;
  does?: readonly { stat: Stat; times: number }[];
  /** Times as many people, and times the fare. */
  size?: number;
  pays?: number;
}
export const VISITORS = [
  { id: 'late-ferry', kind: 'ferry', name: 'The 8:15', about: 'It is twenty to four.', does: [{ stat: 'tempo', times: 0.8 }] },
  { id: 'ghost-ferry', kind: 'ferry', name: 'The ferry from 1911', about: 'They still want to go to 1911.', does: [{ stat: 'shock', times: 0.5 }] },
  { id: 'socks', kind: 'market', name: 'The left socks', about: 'All of them. So here they are.', size: 1.5 },
  { id: 'moonlight', kind: 'market', name: 'Moonlight, second hand', about: 'Hardly used. Cannot be returned.', pays: 1.6 },
  { id: 'divorce', kind: 'wedding-hall', name: 'The divorce party', about: 'The same guests. Better music.', does: [{ stat: 'tempo', times: 1.2 }], pays: 1.4 },
  { id: 'ex', kind: 'wedding-hall', name: 'The wedding, day three', about: 'Nobody remembers whose.', does: [{ stat: 'swing', times: 1.25 }] },
  { id: 'exam', kind: 'campus', name: 'The exam you dreamed of', about: 'You have not studied for this.', does: [{ stat: 'window', times: 0.75 }], pays: 1.8 },
  { id: 'snore', kind: 'campus', name: 'Institute of Snoring', about: 'One long breath. Then nothing.', does: [{ stat: 'exhale', times: 1.35 }] },
  { id: 'fog', kind: 'hamam', name: 'Just the steam', about: 'It has a ticket.', does: [{ stat: 'shock', times: 0.4 }], size: 1.3 },
  { id: 'cold', kind: 'hamam', name: 'The cold bathhouse', about: 'They want to stand very close.', does: [{ stat: 'settle', times: 1.7 }] },
  { id: 'extra-time', kind: 'stadium', name: 'Extra time', about: 'It is still going on. Since May.', size: 1.6 },
  { id: 'referees', kind: 'stadium', name: 'A stadium of referees', about: 'They saw that.', does: [{ stat: 'window', times: 0.8 }], pays: 1.7 },
  { id: 'robots', kind: 'factory', name: 'The machines', about: 'Their shift is over, too.', does: [{ stat: 'tempo', times: 1.15 }, { stat: 'shock', times: 0.7 }] },
  { id: 'strike', kind: 'factory', name: 'The strike', about: 'They are being carried.', does: [{ stat: 'tempo', times: 0.8 }] },
  { id: 'form', kind: 'ministry', name: 'Form 27b itself', about: 'In person. Unsigned.', pays: 1.6 },
  { id: 'lunch', kind: 'ministry', name: 'Back from lunch', about: 'They left in 1998.', size: 1.4 },
  { id: 'found', kind: 'airliner', name: 'Flight 1, found him', about: 'He was in the other queue.', does: [{ stat: 'exhale', times: 1.2 }] },
  { id: 'date-line', kind: 'airliner', name: 'The date line', about: 'It has always been moving.', does: [{ stat: 'tempo', times: 1.2 }], pays: 1.5 },
  { id: 'thirteen', kind: 'tower', name: 'The thirteenth floor', about: 'Only the floor. The rest denies it.', does: [{ stat: 'swing', times: 1.2 }], pays: 1.5 },
  { id: 'cellar', kind: 'tower', name: 'All the cellars', about: 'They have never seen the street.', size: 1.4 },
] as const satisfies readonly Visitor[];

/**
 * Three of these are wished for each night, one from each row. `n`: how much of it, one of these numbers. `counts` says how: `sum` and `most` of what the night
 * keeps a tally of; `until` = it must not have happened before that hour.
 */
export interface WishDef {
  id: string;
  text: string;
  counts: 'sum' | 'most' | 'until';
  n: readonly number[];
  /** Some want to be hoped for, others to be practised, others to be risked. */
  row: 0 | 1 | 2;
}
export const WISHES = [
  { id: 'home', text: 'Bring {} people home', counts: 'sum', n: [160_000, 190_000], row: 0 },
  { id: 'giants', text: 'Get {} of them all in', counts: 'sum', n: [30, 35], row: 0 },
  { id: 'strange', text: 'Take {} strange ones along', counts: 'sum', n: [7, 10], row: 0 },
  { id: 'parts', text: 'Buy {} things', counts: 'sum', n: [16, 18], row: 0 },
  { id: 'clean', text: 'Leave nobody half in, {} times', counts: 'sum', n: [2, 3], row: 0 },
  { id: 'streak', text: '{} perfect ones in a row', counts: 'most', n: [12, 16], row: 1 },
  { id: 'perfect', text: '{} perfect shoves', counts: 'sum', n: [70, 85], row: 1 },
  { id: 'pfft', text: 'Press {} pfffts out', counts: 'sum', n: [5, 8], row: 1 },
  { id: 'heap', text: '{} people with one shove', counts: 'most', n: [3500, 5000], row: 1 },
  { id: 'saves', text: 'Leave in the scream, {} times', counts: 'sum', n: [3, 5], row: 2 },
  { id: 'crowd', text: '{} of them in one trip', counts: 'most', n: [5], row: 2 },
  { id: 'calm', text: 'No burst before {} o\u2019clock', counts: 'until', n: [3, 4, 5], row: 2 },
  { id: 'stops', text: 'Make {} stops', counts: 'sum', n: [11, 14], row: 2 },
] as const satisfies readonly WishDef[];
export type WishId = (typeof WISHES)[number]['id'];

/** What it says on the certificate, from so many coins on. */
export const TITLES = [
  { from: 0, name: 'Asleep at the door' }, { from: 80_000, name: 'Night watchman' }, { from: 150_000, name: 'Night person' }, { from: 210_000, name: 'Owl, with licence' }, { from: 270_000, name: 'Mayor of the night' },
  { from: 350_000, name: 'Insomnia itself' },
] as const;

/** Prices of the night, and what is worth hanging out at all: nothing against jams, as nothing jams, and nothing for people who stay. The cheapest first. */
const PRICES: Readonly<Record<string, readonly number[]>> = {
  hangar: [2500, 9000, 24_000], 'red-carpet': [4000], 'soap-bucket': [5000], crane: [6500], 'coffee-urn': [7500, 20_000], confetti: [8500], 'wrecking-ball': [10_000, 22_000, 36_000], steamroller: [12_000, 26_000, 48_000], windmill: [13_000, 30_000],
  'air-bag': [15_000], hooter: [16_000], triplicate: [18_000], lane: [14_000],
};
const parts: readonly PartDef[] = ACT4.parts.filter((p) => p.id in PRICES).map(({ id, name, about, slot, effects, ...rest }) => ({ id, name, about, slot, effects, price: PRICES[id]!, ...('more' in rest && { more: 1.35 }) }));

/** The night in place of Act IV: the same people at the door, other prices, and nothing to be reached any more. */
export const NIGHT_CONTENT: Content = {
  base: { ...ACT4.base, fare: 0.25 }, openings: [], kinds: ACT4.kinds.filter((k) => k.id !== 'driver'), parts,
  milestones: [{ id: 'all-home', at: EVERYBODY, name: 'Home' }],
};

/** Words of the night, for whoever paints it. */
export const NIGHT_TALK = {
  title: 'NIGHT SHIFT', start: ['And now everybody back.', 'Lights on. It is midnight.'],
  road: ['Where to?', 'Three stops. One bus.'],
  hours: ['', 'One. The soup place is open.', 'Two. Somebody is singing.', 'Three. Even the cat sits down.', 'Four. The baker is up.', 'Five. A bird. One.', 'Six. Good morning.'],
  granted: ['As you wished.', 'That was one of the three.', 'All three. Now what?'], lost: 'Well. Not tonight.', dawn: 'The last ones, please!', over: 'And tomorrow again.', record: 'The best night so far.',
} as const;

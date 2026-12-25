import type { Content } from '../content.ts';
import type { RuleId } from '../acts/cityrules.ts';

/** Everybody there is, the driver included. */
export const EVERYBODY = 1_000_000;

export const CITY = {
  /** Aboard from the day the act begins. They stay, like everybody after them. */
  start: 50_000,
  /** What a trip can take on: heads of loose people. Those who stay are folded flat, and always take this much beside it. */
  space: 4400,
  kept: 0.43,
  /** An ordinary shove takes this share of the space. */
  unit: 1 / 31,
  /** What goes in with a dull shove, with a good one, and with a perfect one. */
  bites: [0.5, 1, 1.35],
  /** And a quick tap moves only this share of it: something as big as a ferry has to be leant on. `lean`: how flat it has to be pressed for nothing, and for all of a bite; that is a quarter of a second. */
  tap: 0.12,
  lean: [0.3, 0.64],
  /** One can lean on something like this for a long time. Seconds until the hand lets go all the same. */
  tired: 25,
  /** Those who are in pull at those who are not: a bite in an empty bus, and in one with nothing left of its space. */
  pull: [0.75, 1.35],
  /** A giant has a waist in the middle: there it is hard. And its end comes more easily; if less than this share of a bite is left, it comes along. */
  waist: 0.22,
  tail: 1.25,
  crumbs: 0.4,
  /** So many bites of the very last giant are for the player: no ball, no mill and no rope takes them. */
  yours: 5,
  /** Each burst since the last giant that is in makes the next one so much easier, and at most so many of them count. */
  worn: 0.2,
  mostWorn: 4,
  /** Of the people of this trip, those who come back by themselves after a burst. */
  back: 0.34,
  /**
   * And the giant at the door comes out again as far as the last place where it held: a fold, or a quarter of it if that is less. If hardly anything had gone in since
   * then, less than `slips` of such a step, it comes out by one more, so that a burst is always seen.
   */
  steps: 4,
  slips: 0.25,
  /** Seconds until the next giant has rolled up to the door. */
  roll: 0.8,
  /** Seconds from the last piece of a giant until the apprentices have folded what stands about, what is left of its room, and how everybody sighs. */
  fold: 0.35,
  flat: 0.36,
  sigh: 0.6,
  relief: 0.95,
  /** Seconds on the road out of an empty district until the bus goes on by itself, if there is a choice and nobody has made it. */
  road: 11,
  /** For a giant that is all in: this share of its plain fares at once. */
  bounty: 0.2,
} as const;

/** The apprentices call for you after so many giants that went well, and whenever one went in crooked. It is a short trip in there, and pays this share of what it would have paid. */
export const JAM = { every: 5, first: 3, work: 0.5, pays: 0.5, /** Seconds from the parcel in there until all the others are folded: time to come up and look. */ after: 1.3 } as const;

/** The last person. Seconds: the door is open and nobody comes; the driver climbs down and walks round the bus to the queue. */
export const ENDING = { empty: 10.6, walk: 15.4 } as const;

export interface Giant {
  name: string;
  people: number;
  /** The apprentices can fold it in so many goes. Left out: when all of it is in. */
  goes?: number;
  /** The rule of another district is in force as well, once that one is empty. */
  guest?: RuleId;
  /** But only after so many goes. */
  from?: number;
}
export interface District {
  id: string;
  /** For the map and the road sign. */
  name: string;
  /** The kind that waits there. */
  kind: string;
  rule: RuleId;
  /** It is on the map once so many districts are empty. */
  after: number;
  /** An ordinary shove here takes so many times the usual. */
  size: number;
  giants: readonly Giant[];
}

/** 949,999 people, who all live somewhere. The order is that of the map; within what is open the player chooses. */
export const DISTRICTS = [
  {
    id: 'pier', name: 'The Waterfront', kind: 'ferry', rule: 'slosh', after: 0, size: 1.5,
    giants: [
      { name: 'The 8:15', people: 5200 }, { name: 'The 8:35', people: 6800 }, { name: 'The late one', people: 8000 }, { name: 'The one with tea', people: 9000 },
      { name: 'The car ferry', people: 11_000 }, { name: 'The 8:15, back again', people: 12_000 },
    ],
  },
  {
    id: 'bazaar', name: 'The Bazaar', kind: 'market', rule: 'carpet', after: 1, size: 0.75,
    giants: [
      { name: 'Buttons', people: 5000 }, { name: 'Left slippers', people: 5000 }, { name: 'Copper pots', people: 5000 }, { name: 'Right slippers', people: 5000 },
      { name: 'Antiques, new', people: 5000 }, { name: 'Lamps', people: 5000 }, { name: 'Spices', people: 5000 }, { name: 'More buttons', people: 5000 },
      { name: 'Carpets', people: 5000 },
    ],
  },
  {
    id: 'wedding-street', name: 'Wedding Street', kind: 'wedding-hall', rule: 'band', after: 1, size: 0.7,
    giants: [{ name: 'The small wedding', people: 8000 }, { name: 'The cousins', people: 12_000 }, { name: 'Everybody else', people: 18_000, goes: 2 }],
  },
  {
    id: 'campus', name: 'The Campus', kind: 'campus', rule: 'asleep', after: 1, size: 1,
    giants: [{ name: 'Law, first year', people: 14_000 }, { name: 'Physics', people: 16_000 }, { name: 'Sleep research', people: 18_000 }, { name: 'Statistics', people: 22_000, goes: 2 }],
  },
  {
    id: 'bathhouse', name: 'The Bathhouse', kind: 'hamam', rule: 'soap', after: 3, size: 1,
    giants: [{ name: 'The warm room', people: 12_000 }, { name: 'The hot room', people: 16_000 }, { name: 'The hotter room', people: 20_000 }, { name: "The bride's bath", people: 24_000, goes: 2, guest: 'band' }],
  },
  {
    id: 'stadium', name: 'The Stadium', kind: 'stadium', rule: 'wave', after: 3, size: 0.9,
    // At half-time somebody has married somebody, and the band comes on.
    giants: [{ name: 'The cup final', people: 150_000, goes: 10, guest: 'band', from: 5 }],
  },
  {
    id: 'factory', name: 'The Factory', kind: 'factory', rule: 'whistle', after: 4, size: 0.9,
    giants: [{ name: 'Early shift', people: 22_000 }, { name: 'Late shift', people: 22_000 }, { name: 'Night shift', people: 22_000 }, { name: 'The shipyard', people: 22_000, guest: 'slosh' }],
  },
  {
    id: 'ministry', name: 'The Ministry', kind: 'ministry', rule: 'stamps', after: 6, size: 0.7,
    giants: [
      { name: 'Forms', people: 24_000 }, { name: 'Forms for forms', people: 24_000 }, { name: 'Lost forms', people: 24_000 }, { name: 'Counter 7', people: 24_000 },
      { name: 'After lunch', people: 24_000, guest: 'asleep' },
    ],
  },
  {
    id: 'airport', name: 'The Airport', kind: 'airliner', rule: 'jetlag', after: 6, size: 0.7,
    // Somebody is missing on the first flight. Everybody knows who.
    giants: [
      { name: 'Flight 1, one missing', people: 19_999 }, { name: 'From far away', people: 22_000 }, { name: 'From further away', people: 25_000 }, { name: 'From yesterday', people: 28_000 },
      { name: 'The duty-free flight', people: 30_000, goes: 2, guest: 'carpet' },
    ],
  },
  {
    id: 'high-rise', name: 'High-Rise', kind: 'tower', rule: 'floors', after: 9, size: 0.65,
    giants: [
      { name: 'Block A', people: 30_000, goes: 2 }, { name: 'Block B', people: 40_000, goes: 2 }, { name: 'Block C', people: 50_000, goes: 2 }, { name: 'Block D, no lift', people: 70_000, goes: 3, guest: 'slosh' },
    ],
  },
] as const satisfies readonly District[];

/** What the hand has to know in each district. Bars are parts of the 9/8 bar; bites are times as many as usual. */
export const RULE = {
  /** The crowd sways to the door and away from it, there and back in two bars. Each good shove with it makes it sway more. */
  slosh: { from: 0.35, with: 1.25, more: 1.6, most: 3, against: 0.25, still: 0.7, soft: 0.8, rough: 1.4 },
  /** A good shove lays the carpet out: from here to there it carries the next one; a little later it is pulled away. */
  carpet: { from: 0.02, to: 0.4, gone: 0.72, plain: 0.75, glide: 3, soft: 0.45, tangled: 0.4, rough: 1.6 },
  /** A bite after so many long beats of holding on; the first is for whoever has not heard any. Each lap strains and quickens. */
  wave: { laps: [0.2, 0.5, 2.8, 6.2, 10], strain: 0.035, tempo: 0.1, broken: 0.5, early: 0.04 },
  /**
   * Whoever taps gets more of them in than whoever leans on them, and there is time for many. Noise: of a tap in the breath out, of one that follows another in less than `slow` seconds, and of one before it; of a push in the breath out and before
   * it, of a pocket of air, of somebody else; how much of it a bar forgets, and for how many bars they are awake.
   */
  asleep: { soft: 1.18, firm: 1.12, awake: 0.1, gently: 0.6, tap: 0.06, hurry: 0.36, slow: 0.6, early: 1, push: 0.3, dull: 0.9, air: 0.04, others: 0.005, quiet: 0.3, bars: 5, exhale: 2.1, tempo: 0.95, short: 0.7, fast: 1.35 },
  /** Bites by how fast they play: one step faster with each shove on the drum, half as fast after one beside it. As a guest the band gets only this far. */
  band: { bite: 0.6, more: 0.36, most: 8, tempo: 0.12, waits: 2, guest: 4 },
  /** Let go in this part of the next breath in, and have held them all through the breath out. Every slip dries them a little. */
  soap: { from: 0.2, to: 0.6, best: [0.28, 0.54], slack: 0.1, bite: 2.4, slip: 0.55, dries: 0.08 },
  /** The doorway holds so many, each of this size if one has leant on it, any time, and with every load by the share `press` more; one more, and so many are out again. It blows on the long beat of every so many bars. */
  whistle: { every: 3, most: 10, each: 0.55, press: 0.07, tap: 0.17, out: 2, rough: 0.6, more: 0.17, /** At night, where somebody else's shift is the guest: a shove on the whistle takes so many times more. */ guest: 3 },
  /** On these beats the stamp counts twice. The clerk does one a bar, and more if nobody helps him. */
  stamps: { beats: [0, 2, 4], near: 0.05, on: 2, most: 9, /** With fewer nobody boards. */ least: 3, each: 0.32, ink: 0.11, clerk: 3 },
  /** Hours that they are behind, at first, by plane. Good shoves on their beat bring them nearer to ours, dull ones do not. `ours`: how good our own beat is as long as they are not there. */
  jetlag: { hours: [12, 9, 11, 7, 10], perfect: 2, good: 1.4, dull: 1, ours: 0.95, most: 12, bite: 0.9, home: 1.5 },
  /** Floors that are folded, and what then goes in at once. One more than that and all of them spring open. They do so by themselves, one a bar, after so many bars. */
  floors: { bites: [0.45, 0.9, 1.6, 2.5, 3.5, 4.6, 5.8, 7.2], gap: 0.09, early: 0.07, waits: 3, spring: 0.12 },
} as const;

const more = { type: 'space', times: 1.018 } as const;

/** Act IV, The City: 50,000 → 1,000,000 people in a little more than an hour. */
export const ACT4 = {
  base: { fare: 420, work: 16, stake: 1.4, draft: 0.3, tempo: 0.87 },
  openings: [],

  // Each of them is one, and as soft as everybody else. They go in bit by bit.
  kinds: [
    { id: 'ferry', name: 'Ferry', about: 'It leans to one side, then to the other. So does everybody on it.', weight: 0, whole: true },
    { id: 'market', name: 'Covered market', about: 'The roof comes, too. The carpets go first.', weight: 0, whole: true },
    { id: 'wedding-hall', name: 'Wedding hall', about: 'With the band. The band does not get tired.', weight: 0, whole: true },
    { id: 'campus', name: 'Lecture hall', about: 'Fast asleep since October. Quietly, please.', weight: 0, whole: true },
    { id: 'hamam', name: 'Hamam', about: 'Marble, steam and soap. Mostly soap.', weight: 0, whole: true },
    { id: 'stadium', name: 'Stadium', about: 'All of it, with the floodlights. They are still singing.', weight: 0, whole: true },
    { id: 'factory', name: 'Shift of workers', about: 'They do nothing before the whistle, and then everything.', weight: 0, whole: true },
    { id: 'ministry', name: 'Office block', about: 'Nobody boards without a stamp. The stamp is on another floor.', weight: 0, whole: true },
    { id: 'airliner', name: 'Airliner', about: 'For them it is last night. They breathe accordingly.', weight: 0, whole: true },
    { id: 'tower', name: 'Tower block', about: 'Folds floor by floor. Somebody on the ninth is in the bath.', weight: 0, whole: true },
    { id: 'driver', name: 'You', about: 'Has seen this bus only from the front.', weight: 0, whole: true, fare: 0 },
  ],

  // Prices are set by the bots: `node tools/bots/report.mjs --from 4`. Each part brings a little space besides what it does.
  parts: [
    {
      id: 'hangar', name: 'Hangar door', about: 'Ten metres wide. Every shove takes a bigger bite.', price: [28_100_000, 57_700_000, 117_000_000], slot: 'door.bottom',
      effects: [{ type: 'bite', times: 1.1 }, more],
    },
    {
      id: 'crane', name: 'Harbour crane', about: 'After every perfect shove it lifts one more load in; with a second hook, two.', price: [32_700_000, 74_800_000], shown: { empty: 'pier' }, slot: 'roof.rear',
      effects: [{ type: 'crane', share: 0.35, units: 1.2 }, more],
    },
    {
      id: 'wrecking-ball', name: 'Padded wrecking ball', about: 'Every fourth bar it swings, and something goes in. With a cushion on it.', price: [37_400_000, 62_300_000, 109_000_000], shown: { best: 75_000 }, slot: 'rear.top',
      effects: [{ type: 'ball', bars: 4, beat: 3, units: 0.55, upTo: 0.9 }, more],
    },
    {
      id: 'red-carpet', name: 'Red carpet', about: 'Three more shoves at every stop glide in like film stars: the first ones.', price: [38_600_000, 74_000_000], shown: { empty: 'bazaar' }, slot: 'door.top',
      effects: [{ type: 'runner', shoves: 3, times: 1.7 }, more],
    },
    {
      id: 'confetti', name: 'Confetti cannon', about: 'When something huge is in: bang. Everybody sighs, and the next breath out is longer.', price: [39_700_000, 80_600_000], shown: { empty: 'wedding-street' }, slot: 'roof.front',
      effects: [{ type: 'salute', longer: 1.8, calm: 0.5 }, more],
    },
    {
      id: 'return-tickets', name: 'Return tickets', about: 'After a burst another third comes back by itself. They have paid for it.', price: [39_700_000, 83_200_000], shown: { best: 100_000 }, slot: 'cab.window',
      effects: [{ type: 'returns', share: 0.33 }, more],
    },
    {
      id: 'coffee-urn', name: 'Coffee urn', about: 'For the apprentices. They fold everything a fifth flatter, and talk faster.', price: [43_200_000, 88_600_000], shown: { empty: 'campus' }, slot: 'cab.roof',
      effects: [{ type: 'flatter', times: 0.8 }, more],
    },
    {
      id: 'windmill', name: 'Windmill', about: 'A pfffft from a vent turns it, and it winds somebody in.', price: [43_200_000, 91_000_000], shown: { best: 150_000 }, slot: 'roof.mid',
      effects: [{ type: 'mill', units: 0.25, upTo: 0.92, on: 'pfft' }, more],
    },
    {
      id: 'soap-bucket', name: 'Bucket of soap', about: 'Under the door. What is nearly in slides in by itself. More soap, more nearly.', price: [47_800_000, 96_100_000], shown: { empty: 'bathhouse' }, slot: 'skirt.rear',
      effects: [{ type: 'slips', units: 3 }, more],
    },
    {
      id: 'tow-rope', name: 'Tow rope', about: 'Whatever is stuck in the door comes along, and the road shakes some of it in.', price: [47_800_000, 96_100_000], shown: { best: 200_000 }, slot: 'exhaust',
      effects: [{ type: 'tow', share: 0.07 }, more],
    },
    {
      id: 'oil-can', name: 'Oil can', about: 'For the small bus. It jams half as often, and smells of olives.', price: [43_200_000], shown: { best: 260_000 }, slot: 'belly.mid',
      effects: [{ type: 'oiled', times: 2 }, more],
    },
    {
      id: 'turnstile', name: 'Turnstile', about: 'On the way through the bus. Whoever is aboard pays a little on every trip.', price: [57_100_000, 111_000_000], shown: { empty: 'stadium' }, slot: 'cab.hood',
      effects: [{ type: 'toll', share: 0.03 }, more],
    },
    {
      id: 'hooter', name: 'Factory hooter', about: 'Once a trip: everybody breathe out! In three districts at once.', price: [62_300_000], shown: { empty: 'factory' }, slot: 'cab.mirror',
      effects: [{ type: 'shout', times: 1 }, more],
    },
    {
      id: 'steamroller', name: 'Steamroller', about: 'Drives up and down inside, slowly. Everybody is fine, and very flat.', price: [57_100_000, 104_000_000, 157_000_000], shown: { best: 320_000 }, slot: 'body',
      effects: [{ type: 'space', times: 1.08 }],
    },
    {
      id: 'triplicate', name: 'Form in triplicate', about: 'Whatever is all in pays its bonus three times. Sign here, here and here.', price: [83_200_000], shown: { empty: 'ministry' }, slot: 'cab.nose',
      effects: [{ type: 'bounty', times: 3 }, more],
    },
    {
      id: 'air-bag', name: 'Air bag', about: 'Once a trip: instead of bursting, a part of the last one pops out again.', price: [83_200_000], shown: { empty: 'airport' }, slot: 'bumper',
      effects: [{ type: 'airbag', share: 0.3 }, more],
    },
    // The one that never runs out.
    {
      id: 'lane', name: 'One more lane', about: 'The road is wider now, and so are we. The pavement was not in use.', price: [40_900_000], more: 1.115, slot: 'skirt.mid', effects: [{ type: 'space', times: 1.035 }],
    },
  ],

  // Those who are aboard stay, so these come by themselves. What else waits at some of them is in `CITY_ROAD`.
  milestones: [
    { id: 'gangway', at: 75_000, name: 'Over the gangway' },
    { id: 'six-figures', at: 100_000, name: 'Six figures' },
    { id: 'north-side', at: 150_000, name: 'The north side' },
    { id: 'both-shores', at: 200_000, name: 'Both shores' },
    { id: 'quarter', at: 260_000, name: 'More than a quarter' },
    { id: 'third', at: 320_000, name: 'Nearly a third' },
    { id: 'four-hundred', at: 400_000, name: 'The lights go out' },
    { id: 'half', at: 500_000, name: 'Half the city' },
    { id: 'most', at: 600_000, name: 'Most of us' },
    { id: 'three-quarters', at: 750_000, name: 'Three quarters' },
    { id: 'nine-hundred', at: 900_000, name: 'The last lights' },
    { id: 'all-but-one', at: 999_999, name: 'All but one' },
    { id: 'million', at: EVERYBODY, name: 'Everybody' },
  ],
} as const satisfies Content;

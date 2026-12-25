import type { Content } from '../content.ts';
import type { Sheet } from '../sheet.ts';
import { FEEL } from './feel.ts';

/** How going in and folding work. Seconds; shares; strain, where 1 = the bus screams. */
export const FOLD = {
  /** From the cord in there until the load is a parcel. The picture takes as long: `FOLD_SECONDS * POP`. */
  pop: 1.222,
  /** Room that a parcel takes, of what its people took before: from a bus that was comfortable, and from one that was at the edge. */
  loose: 0.72,
  tight: 0.48,
  /** A load that was shoved in on the breath is folded neatly. Without a single perfect shove this share of its tightness is lost, in room and in fares: whoever hammers in there sends crumpled parcels. */
  untidy: 0.45,
  byTheBook: 0.6,
  /** However they are pressed afterwards: nobody gets thinner than this. */
  least: 0.22,
  /** Everybody around sighs: this share of the shocks is gone. And if the bus was screaming, it stops as soon as the strain is below this. */
  sigh: 0.6,
  relief: 0.95,
  /** Parcels that a burst leaves whole. They are carried back in. */
  whole: 0.5,
} as const;

export const DIVE = {
  /** Until the hand can take hold of somebody: down there, and up here again. */
  down: 0.9,
  up: 0.7,
  /** While the hand is inside, the scream out here lasts so many times as long: there is time to come up, or to fold just in time. */
  far: 4,
  /** The conductors wait so many breaths while somebody is in there for the first time. */
  mind: 24,
} as const;

export const AROUND = {
  /** What the bus around presses on the one inside: from this strain on, so much of what is above it. */
  from: 0.55,
  press: 0.3,
  /** A burst in there shakes the bus around it: at least this, and so much more for a full share of its people. */
  shock: 0.08,
  more: 0.2,
} as const;

/** The conductors outside: this share of their armfuls in Act II, as often as ever, softer, and without a pause; shoves that each is good for on a trip. */
export const CREW3 = { share: 0.4, rough: 0.4, trip: 8 } as const;

/** The street in the belly takes its share of it: this is left of the room. */
export const STREET = 0.8;
/** Above this much room people come in armfuls, and in groups, that are larger as the bus is larger. */
export const BY_THE_LOAD = 1500;

export const CALLS = {
  /** Somebody calls from inside: the first time when the bus is this full, later when it is that full, and nobody has been in there for so many stops. */
  first: 0.42,
  again: 0.72,
  after: 2,
  /** The third level opens at this many people, when the bus around it is this full. */
  third: 9500,
  thirdFill: 0.5,
} as const;

/** The apprentice, from one who has never seen a bus (0) to one who is nearly as good as you (1). */
export const HELPER = {
  /** What he can do on his first day; and what he learns from one trip of yours, times how tight it was (0..1). */
  first: 0.2,
  learns: 0.14,
  /** How well he meets the breath, and how full it is when he pulls away. */
  quality: [0.3, 0.9],
  leaves: [0.55, 0.86],
  /** From here on he also takes the second beat, in every other bar and then in all of them. */
  second: [0.45, 0.8],
} as const;

/**
 * The buses inside, the outer one first: the bus of Act I, with what was best on it. `room` counts places; behind each place are as many people
 * as it takes so that a full bus holds this `share` of the loose crowd that it finds there. A parcel `pays` so many plain fares, and `squeeze`
 * times what the squeeze in there adds to them; and then for the squeeze around it like everybody else.
 */
export const KIT = {
  openings: ['door', 'window'],
  decks: [
    {
      share: 0.62, pays: 4.5, squeeze: 2, base: { room: 6, work: 13, stake: 3, shock: 1.1 },
      parts: { shoehorn: 1, sill: 1, 'mint-gum': 1, megaphone: 1, goat: 1, hatch: 1, cologne: 1, 'wide-door': 1, whistle: 1, chandelier: 1 },
    },
    // Short and quick.
    { share: 0.65, pays: 1.2, squeeze: 1, base: { room: 5, work: 7, stake: 3, shock: 1.1 }, parts: { sill: 1, 'mint-gum': 1, hatch: 1, 'wide-door': 1, whistle: 1 } },
  ],
} as const satisfies { openings: readonly string[]; decks: readonly { share: number; pays: number; squeeze: number; base: Partial<Sheet>; parts: Readonly<Record<string, number>> }[] };

/**
 * Three things that one can do from some number of people on (`at`). Each is learnt by doing it once, costs nothing, and is about both places at once.
 * `on`: the switch for all three. Off = nobody ever hears of them. Bots and tests put it on; the game does when the picture can show them.
 */
export const TRICK = {
  on: true as boolean,
  /** Up on the roof: a parcel takes no room there, and pays for the view. When the bus screams the topmost slides off, and from this strain on they wobble. */
  roof: {
    at: 4_000, pays: 1.4, wobbles: 0.8,
    /** So many have a place up there, and one more from this number of people on. */
    most: 2, more: 39_500,
    /** Seconds until the hand is at the door again, and the shock if they were breathing out. */
    takes: 0.6, knock: 0.16,
  },
  /** One cord for two: if the bus in there stands in the first one with at least this fill, and the cord is pulled as they breathe out, all of it is folded twice. */
  rope: { at: 15_000, fill: 0.5, flat: 0.5, pays: 1.6 },
  /** An alarm clock in this share of the parcels, one at a time. In so many bars it rings: the parcel takes `opens` times its room, and everybody jumps. If the bus has left before, it pays. */
  clock: { at: 25_000, often: 0.35, bars: 12, pays: 2.5, opens: 2, shock: 0.2 },
};
export type TrickId = 'roof' | 'rope' | 'clock';

/** Act III, The Bus Inside the Bus: 2,000 → 50,000 people in about an hour. */
export const ACT3 = {
  // The door outside is one of two places now, and air is hardly worth a stroke: the bellows see to it.
  base: { tempo: FEEL.breath.bar / 2.7, work: 16, stake: 1.8, draft: 0.3 },
  openings: [],
  // Nobody of these ever waits at a stop.
  kinds: [{ id: 'parcel', name: 'Parcel', about: 'A whole bus, folded. They are fine. They have a window seat.', weight: 0, whole: true }],

  // Prices are set by the bots: `node tools/bots/report.mjs --from 3`. As before each part brings a little room besides what it does.
  parts: [
    {
      id: 'string', name: 'Ball of string', about: 'Every parcel is tied twice, with a bow. It takes less room.', price: [450_000, 740_000, 6_840_000], slot: 'hand',
      effects: [{ type: 'tie', times: 0.9 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'slide', name: 'Playground slide', about: 'From the window straight down to the stop, and up again by the ladder. In half the time.', price: [500_000], slot: 'belly.mid',
      effects: [{ type: 'slide', times: 0.5 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'postage', name: 'Postage stamps', about: 'Whoever travels by parcel pays postage. At once, in coins.', price: [560_000, 4_070_000, 39_700_000], slot: 'cab.window',
      effects: [{ type: 'postage', share: 0.25 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'doorbell', name: 'Doorbell', about: 'It rings in there when it gets tight out here, and the conductors wait for five breaths.', price: [640_000], slot: 'door.top',
      effects: [{ type: 'bell', at: 0.8, bars: 5 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'coach', name: 'Coach door', about: 'Borrowed from a coach. They come in by the coachload, and so do families.', price: [720_000, 1_500_000, 5_290_000, 44_100_000], slot: 'door.bottom',
      effects: [{ type: 'mod', stat: 'bundle', times: 1.25 }, { type: 'mod', stat: 'groups', times: 1.25 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'small-tickets', name: 'Smaller tickets', about: 'Season tickets are not valid in the small bus. It says so on the back, very small.', price: [860_000], shown: { best: 2600 }, slot: 'cab.mirror',
      effects: [{ type: 'tickets' }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'luggage-horn', name: 'Luggage shoehorn', about: 'After every perfect shove out here all parcels move up a little.', price: [1_120_000, 5_960_000], shown: { best: 3400 }, slot: 'door.bottom',
      effects: [{ type: 'moveUp', times: 0.985 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'periscope', name: 'Periscope', about: 'From in there one sees what goes on out here, and hears the scream a second longer.', price: [1_390_000], shown: { best: 3400 }, slot: 'roof.mid',
      effects: [{ type: 'periscope', longer: 1 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'second-small', name: 'Second small bus', about: 'As the one drives off, the other is already there. The drivers wave.', price: [1_660_000], shown: { best: 4500 }, slot: 'belly.mid',
      effects: [{ type: 'shuttle', times: 1.8 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'parcel-press', name: 'Parcel press', about: 'From the pickle maker. The tighter the small bus was, the flatter the parcel.', price: [2_040_000, 9_700_000], shown: { best: 4500 }, slot: 'cab.nose',
      effects: [{ type: 'press', times: 0.75 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'apprentice', name: 'Apprentice', about: 'Drives the small bus while you are elsewhere. He learns by watching you.', price: [2_460_000, 3_650_000, 21_000_000, 82_700_000], shown: { best: 6000 }, slot: 'whistle',
      effects: [{ type: 'apprentice', deck: 1, can: [0.35, 0.55, 0.75, 1] }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'mattress', name: 'Mattress', about: 'Behind the small bus. When it bursts in there, out here somebody coughs.', price: [2_780_000], shown: { best: 6000 }, slot: 'skirt.mid',
      effects: [{ type: 'mattress', share: 0.35 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'stools', name: 'Row of stools', about: 'For the small bus. They stand on them, and others stand under them.', price: [3_210_000, 8_170_000, 57_400_000], shown: { best: 8000 }, slot: 'skirt.rear',
      effects: [{ type: 'inner', stat: 'room', add: 3 }, { type: 'more', times: 1.12 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'tube', name: 'Speaking tube', about: 'Shout into it in there, and the driver out here pulls away. With you inside.', price: [5_600_000], shown: { best: 11_000 }, slot: 'cab.roof',
      effects: [{ type: 'tube' }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'false-floor', name: 'False floor', about: 'The first parcel of every trip goes under it, and takes no room at all.', price: [4_600_000, 50_700_000], shown: { best: 8_000 }, slot: 'body',
      effects: [{ type: 'cellar' }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'wax', name: 'Sealing wax', about: 'When the bus bursts, nearly all parcels stay whole and are carried back in.', price: [7_900_000], shown: { best: 14_000 }, slot: 'exhaust',
      effects: [{ type: 'wax', whole: 0.9 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'origami', name: 'Origami lessons', about: 'Each new parcel presses all the others a little flatter. One is a swan.', price: [12_800_000], shown: { best: 22_500 }, slot: 'roof.front',
      effects: [{ type: 'pile', times: 0.95 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'conveyor', name: 'Conveyor belt', about: 'With every shove of a conductor somebody falls straight into the small bus.', price: [19_000_000], shown: { best: 29_000 }, slot: 'skirt.front',
      effects: [{ type: 'belt', upTo: 0.6 }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    {
      id: 'cousin', name: "Apprentice's cousin", about: 'Drives the smallest bus while you are elsewhere. He has to stand on a box.', price: [31_000_000, 72_000_000], shown: { best: 36_000 }, needs: ['apprentice'], slot: 'cab.hood',
      effects: [{ type: 'apprentice', deck: 2, can: [0.5, 1] }, { type: 'mod', stat: 'room', times: 1.055 }],
    },
    // The one that never runs out.
    {
      id: 'seam', name: 'Let out a seam', about: 'The tailor finds one more. He says that it is the last one. He always says so.', price: [950_000], more: 1.27, until: { act: 'city' }, slot: 'body', effects: [{ type: 'mod', stat: 'room', times: 1.055 }],
    },
  ],

  milestones: [
    { id: 'under-seats', at: 2600, name: 'Under the seats', room: 1.03 },
    { id: 'luggage-rack', at: 3400, name: 'The luggage rack', room: 1.03 },
    { id: 'window-seat', at: 4500, name: 'The window seat', room: 1.03 },
    { id: 'back-row', at: 6000, name: 'The back row', room: 1.03 },
    { id: 'standing-room', at: 8000, name: 'Standing room', room: 1.03 },
    { id: 'left-pocket', at: 11_000, name: 'The left pocket', room: 1.03 },
    { id: 'button-square', at: 14_000, name: 'Button Square', room: 1.03 },
    { id: 'lining', at: 17_500, name: 'Behind the lining', room: 1.02 },
    { id: 'far-seam', at: 22_500, name: 'The far seam', room: 1.02 },
    { id: 'hem', at: 29_000, name: 'Under the hem', room: 1.02 },
    { id: 'moth-hole', at: 32_500, name: 'The moth hole', room: 1.02 },
    { id: 'crumbs', at: 36_000, name: 'Where the crumbs go', room: 1.02 },
    { id: 'last-stitch', at: 42_000, name: 'The last stitch' },
    { id: 'laundry-label', at: 46_000, name: 'The laundry label', room: 1.01 },
    { id: 'fifty-thousand', at: 50_000, name: 'Fifty thousand', room: 1.1 },
  ],

  // All of them in the street inside, and what there is to win is paid as the small bus pulls away.
  moods: [
    {
      // Umbrellas, teeth, half a trombone.
      id: 'lost-property', name: 'LOST PROPERTY', about: 'Pick it up before the next one trips', inside: true, meet: { act: 'inside', best: 2600 },
      effects: [{ type: 'litter', every: 2, most: 6, share: 0.32, rough: 2.2 }],
    },
    {
      // Nobody makes room for a driver. Everybody makes room for her.
      id: 'cats-door', name: 'THE CAT', about: 'It lies in one door. Use another one', inside: true, meet: { act: 'inside', best: 6000 },
      effects: [{ type: 'lies', bars: 4, share: 0.17, most: 2 }],
    },
    {
      // One hears everything. That is enough.
      id: 'blackout', name: 'BLACKOUT', about: 'Shove by ear: a perfect one makes light', inside: true, meet: { act: 'inside', best: 17_500 },
      effects: [{ type: 'dark', share: 0.3, most: 2.4, lit: 2, rough: 1.5 }],
    },
    {
      // Two green eyes, in one of the doors.
      id: 'night-cat', name: 'THE CAT AT NIGHT', about: 'Two green eyes: not in that door', inside: true, meet: { act: 'inside', best: 32_500 },
      effects: [{ type: 'lies', bars: 5, share: 0.17, most: 2 }, { type: 'dark', share: 0.2, most: 1.6, lit: 3, rough: 1.3 }],
    },
  ],
} as const satisfies Content;

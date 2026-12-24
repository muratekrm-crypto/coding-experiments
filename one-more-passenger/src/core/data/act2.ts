import type { Content } from '../content.ts';
import { FEEL } from './feel.ts';

/**
 * How the dough behaves. Lengths are in belly heights, speeds in those per second; air is measured in the room that it takes, and a share
 * is a share of the room of the bus.
 */
export const AIR = {
  /** The belly counts as so many times as long as it is high. */
  long: 2.4,
  /** More pockets than this there are never: what comes after that goes into the nearest. */
  most: 6,

  /** Air that comes in with a shove, as a share of the room of those who go in: on the best of the breath out, and into full lungs. */
  drag: { best: 0.95, worst: 1.15 },
  /** Where it is then, by opening, and how fast it is carried further in. */
  entry: { door: [0.84, 0.4], window: [0.66, 0.5], hatch: [0.6, 0.82], gangway: [0.16, 0.4] } as Readonly<Record<string, readonly [number, number]>>,
  carry: 1.3,
  /** The shove also pushes older pockets further in that are nearer than this. */
  shoveFrom: 0.9,

  hand: {
    reach: 0.34,
    push: 13,
    take: 7,
    /** As fast as an arm can go, and seconds until it is in. */
    speed: 4.5,
    sink: 0.07,
    /** What is left of its strength while they breathe out, and how soft the change is (parts of a bar). */
    onExhale: 0.22,
    soft: 0.05,
    /** Shock per second of pressing them while they breathe out. */
    shock: 0.12,
  },
  dough: {
    /** Seconds in which a moving pocket loses two thirds of its speed. */
    lag: 0.24,
    /** Weight = light + share / heavy. */
    light: 0.6,
    heavy: 0.055,
    rise: 0.004,
    fastest: 2.6,
    /** Pockets nearer than this part of their radii are one. */
    touch: 0.85,
    /** From how far vents with bellows draw. */
    suckFrom: 0.9,
  },
  /** How near is there: of the door, of the roof, of a vent along the roof. */
  exit: { door: 0.1, roof: 0.05, vent: 0.14 },
  /** Along the roof, in this order, as long as the player has not put them elsewhere. And how near each other they may be. */
  vents: [0.62, 0.34, 0.84, 0.12],
  ventGap: 0.07,

  /** Strain of one pocket = this × share², up to `strainTo`. Lungs that fill up press it more. */
  strain: 8,
  strainTo: 0.14,
  /** A pocket of `full` of the room is as big and as long a joke as there is: `flow` seconds, from the smallest to that one. */
  full: 0.1,
  flow: [0.34, 2.7],
  /** What they throw in for it, in full loads of plain fares, for a full one; a smaller one brings less than its share. */
  laugh: 0.42,
  laughPower: 1.4,
  /** What is left of that if the hand had nothing to do with it: nobody applauds the wind. */
  alone: 0.15,
  /** As many shoves is one that was pressed out worth to the mechanic. */
  work: 5,
} as const;

/**
 * Who shoves when: every so many bars, in which of them, on which eighth. Everybody has a rhythm, and none of them has a good one.
 * The first is the hundredth passenger, who has stayed.
 */
export const CREW: readonly { every: number; bar: number; beat: number }[] = [
  { every: 2, bar: 1, beat: 7 },
  { every: 2, bar: 0, beat: 8 },
  { every: 3, bar: 1, beat: 3 },
  { every: 2, bar: 1, beat: 5 },
  { every: 3, bar: 2, beat: 1 },
];

/** Act II, The Dough: 100 → 2,000 people in about three quarters of an hour. */
export const ACT2 = {
  // Lazier than Act I: a bar takes 3 seconds. The hand has a second thing to do, so it is left fewer shoves.
  base: { tempo: FEEL.breath.bar / 3, work: 14, stake: 1.35 },
  openings: [],

  // Groups come as they are: a team is eleven, however many hands there are.
  kinds: [
    {
      id: 'family', name: 'Family', about: 'Four, with a picnic. The children crawl into the nearest pocket, and a quarter of it is gone.', weight: 8, whole: true, people: 4, room: 3.5, fare: 7,
      meet: { best: 125 }, effects: [{ type: 'plug', share: 0.25 }],
    },
    {
      id: 'team', name: 'Football team', about: 'Eleven. They push from inside: all air goes a little way towards the nearest exit.', weight: 6.5, whole: true, people: 11, room: 11, fare: 19,
      shock: 1.2, meet: { best: 280 }, effects: [{ type: 'scrum', speed: 0.4 }],
    },
    {
      id: 'party', name: 'Wedding party', about: 'Twenty-five in their best shoes. They dance: the belly swings, and everybody pays more.', weight: 5, whole: true, people: 25, room: 26, fare: 48,
      shock: 1.15, meet: { best: 660 }, effects: [{ type: 'mod', stat: 'swing', times: 1.2, most: 3 }, { type: 'mod', stat: 'fare', times: 1.06, most: 3 }],
    },
    {
      id: 'brass', name: 'Brass band', about: 'Forty, and they bring their own air. While they play, every pfffft pays double.', weight: 3.6, whole: true, people: 40, room: 42, fare: 75,
      shock: 1.3, air: 1.8, meet: { best: 1500 }, effects: [{ type: 'tune', times: 2 }],
    },
  ],

  // Prices are set by the bots: `node tools/bots/report.mjs`. As in Act I each part brings a little room besides what it does.
  parts: [
    {
      id: 'crew', name: 'Conductor', about: 'Shoves whenever he thinks it is time. The ordinary people are his, the others yours.', price: [6000, 13000, 37000, 115500, 682500], slot: 'door.bottom',
      effects: [{ type: 'crew', upTo: 0.78, more: 0.02, armful: 0.028, rough: 0.3, trip: 3 }, { type: 'mod', stat: 'room', times: 1.03 }],
    },
    {
      id: 'vent', name: 'Belly vent', about: 'A pipe through the roof, with a lid. Push the air there, and listen. It can be moved.', price: [10500, 28500, 96500, 504000], shown: { best: 125 }, slot: 'roof.mid',
      effects: [{ type: 'vent' }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'panels', name: 'Rubber panel', about: 'The welder has bought rubber. He is a tailor now.', price: [13500, 25000, 48000, 86000, 210000, 682500], slot: 'body', effects: [{ type: 'mod', stat: 'room', times: 1.11 }],
    },
    {
      id: 'snorkels', name: 'Snorkels', about: 'One for each. A shove drags in only three quarters of the air.', price: [17000], shown: { best: 125 }, slot: 'roof.front',
      effects: [{ type: 'mod', stat: 'draft', times: 0.75 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'revolving', name: 'Revolving door', about: 'They come round by the armful: two more of each with every shove. Some go round twice.', price: [20500, 54500, 130000, 462000], shown: { best: 160 }, slot: 'door.top',
      effects: [{ type: 'mod', stat: 'bundle', add: 2 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'pin', name: 'Rolling pin', about: 'From the bakery. A stroke takes along everything in its way, not only what is under the hand.', price: [26000], shown: { best: 210 }, slot: 'hand',
      effects: [{ type: 'palm', wide: 1.5, force: 1.25 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'yoga', name: 'Yoga teacher', about: 'After every pfffft she says "and out", and the next breath out is long.', price: [36000], shown: { best: 210 }, slot: 'cab.roof',
      effects: [{ type: 'sigh', on: 'pfft', longer: 1.6 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'pea', name: 'Whistle, with pea', about: 'It works now. All conductors shove at once, on the beat, and well.', price: [45000], shown: { best: 280 }, slot: 'cab.mirror',
      effects: [{ type: 'drill', every: 2, quality: 0.9 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'corset', name: 'Corset', about: 'Laced in the middle. The belly swings less, and all air drifts to the lacing.', price: [53500], shown: { best: 280 }, slot: 'belly.mid',
      effects: [{ type: 'lace', speed: 0.2 }, { type: 'mod', stat: 'swing', times: 0.7 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'group-ticket', name: 'Group ticket', about: 'One big ticket for all of them. With a team aboard everybody pays a third more.', price: [63500], shown: { best: 370 }, slot: 'cab.window',
      effects: [{ type: 'mod', stat: 'fare', times: 1.33, with: 'team' }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'foot', name: 'Foot', about: 'Back against the lamp post, and push. One more goes in with each shove.', price: [75500], shown: { best: 370 }, slot: 'hand',
      effects: [{ type: 'mod', stat: 'hands', add: 1 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'second-belly', name: 'Second belly', about: 'Sewn on behind the cab, with a way in of its own. The first one is a little jealous.', price: [109000], shown: { best: 500 }, slot: 'skirt.front',
      effects: [{ type: 'opening', opening: 'gangway' }, { type: 'mod', stat: 'room', times: 1.16 }],
    },
    {
      id: 'bellows', name: 'Backward bellows', about: 'From the smith. The vents draw in all air that comes near them.', price: [122500], needs: ['vent'], shown: { best: 500 }, slot: 'roof.rear',
      effects: [{ type: 'suck', speed: 0.55 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'safety-pin', name: 'Safety pin', about: 'Once a trip the biggest pocket of air bursts instead of the bus. If there is one.', price: [167000], shown: { best: 660 }, slot: 'skirt.mid',
      effects: [{ type: 'pin', least: 0.025 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'organ', name: 'Organ pipes', about: 'For the vents. The bigger the pocket, the lower the note, and they pay for music.', price: [231000], needs: ['vent'], shown: { best: 870 }, slot: 'whistle',
      effects: [{ type: 'organ', times: 1.8 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'hose', name: 'Fire hose of oil', about: 'Olive oil. The first five shoves of a trip slide in, and air glides twice as far.', price: [315000], shown: { best: 1150 }, slot: 'cab.nose',
      effects: [{ type: 'slick', on: 'start', shoves: 5, shock: 0.4 }, { type: 'oil', glide: 1.9 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'piston', name: 'Piston', about: 'Every second breath it knocks the biggest pocket towards the nearest way out. Stand back.', price: [567000], shown: { best: 1500 }, slot: 'skirt.rear',
      effects: [{ type: 'piston', bars: 2, beat: 1, speed: 2.4 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    // The one that never runs out.
    {
      id: 'strip', name: 'One more strip', about: 'Of rubber. There is always one more strip.', price: [241500], more: 1.2, shown: { best: 870 }, until: { act: 'inside' }, slot: 'body', effects: [{ type: 'mod', stat: 'room', times: 1.06 }],
    },
  ],

  milestones: [
    { id: 'pier', at: 125, name: 'The pier' },
    { id: 'lighthouse', at: 160, name: 'The lighthouse', room: 1.055 },
    { id: 'ice-cream', at: 210, name: 'The ice-cream cart', room: 1.055 },
    { id: 'pitch', at: 280, name: 'The beach pitch', room: 1.055 },
    { id: 'campsite', at: 370, name: 'The campsite', room: 1.055 },
    { id: 'harbour', at: 500, name: 'The harbour', room: 1.055 },
    { id: 'hotel', at: 660, name: 'The wedding hotel', room: 1.055 },
    { id: 'auction', at: 870, name: 'The fish auction', room: 1.055 },
    { id: 'ferry', at: 1150, name: 'The ferry queue', room: 1.055 },
    { id: 'bandstand', at: 1500, name: 'The bandstand', room: 1.11 },
    { id: 'two-thousand', at: 2000, name: 'Two thousand', room: 1.1 },
  ],

  // They come between those of Act I, each for the first time as soon as it is due.
  moods: [
    {
      // Somebody has a jam sandwich.
      id: 'wasp', name: 'WASP!', about: 'Press where it sits, before it stings', meet: { act: 'dough', best: 125 }, until: { act: 'inside' },
      effects: [{ type: 'wasp', chases: 5, beat: 5, near: 0.24, shock: 0.035, share: 1.2 }],
    },
    {
      // It presses the roof. Whoever is flat enough gets through, and those behind the bus have bet on it.
      id: 'bridge', name: 'LOW BRIDGE!', about: 'All air out, then under it', meet: { act: 'dough', best: 210 }, until: { act: 'inside' },
      effects: [{ type: 'flat', air: 0.08, press: 0.5, share: 2.3 }],
    },
    {
      // Whatever one does in there comes back.
      id: 'tunnel', name: 'TUNNEL!', about: 'Each shove echoes one breath later', meet: { act: 'dough', best: 870 }, until: { act: 'inside' },
      effects: [{ type: 'echo', share: 0.16, most: 1.7, rough: 0.35, upTo: 0.9 }],
    },
  ],
} as const satisfies Content;

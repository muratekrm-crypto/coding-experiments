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
  drag: { best: 0.85, worst: 1.4 },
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
    /**
     * A hand that moves takes along what is this near to its middle, besides the pocket's own radius: on the way in at its own speed, on the
     * way out no faster than `crawl`. Slower than `still` it only presses.
     */
    hold: 0.16,
    crawl: 0.75,
    still: 0.12,
    /**
     * A hand that lies still right on a pocket does not move it, but squeezes a little out of it, all the way through the dough to the next exit: so much of
     * it per second, and at least this share of the room. What is left of `rest` goes, too. Slow, for the hand is meant to push; but nobody presses for nothing.
     */
    seep: [0.1, 0.003],
    rest: 0.006,
    /** Shock per second of pressing them while they breathe out. */
    shock: 0.12,
  },
  /**
   * A swipe: whatever a hand crosses that is faster than `from` flies on in that direction, at `speed` (from the slowest swipe to one of
   * `full`), and slides `glide` times as long as usual for so many `seconds`. While they breathe out it gets `onExhale` of that speed. A pocket
   * that is sent within `aim` (cosine) of a vent finds it.
   */
  swipe: { from: 1.05, full: 3.5, speed: [1.8, 2.7], seconds: [0.45, 0.65], glide: 4, onExhale: 0.34, aim: 0.88, near: 0.1, memory: 0.06, shock: 0.02 },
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
  work: 2,
} as const;

/**
 * While nobody is there. In the game: this strain is enough for a conductor, and after so many seconds at one stop he leaves with whoever is in.
 * With the game closed: from `least` seconds on, up to `most`, they put something aside, in trips like the last ones; most of it comes in the first
 * hours (`slow`). Whoever plays earns as much in a few minutes.
 */
export const AWAY = { dread: 0.8, patience: 40, least: 300, most: 8 * 3600, trips: 6, slow: 2 } as const;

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
  base: { tempo: FEEL.breath.bar / 3, work: 14, stake: 1.35, salvage: 0.55 },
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
      id: 'crew', name: 'Conductor', about: 'Shoves whenever he thinks it is time. The ordinary people are his, the others yours.', price: [6_000, 13_000, 46_500, 154_000, 894_000], slot: 'door.bottom',
      effects: [{ type: 'crew', upTo: 0.78, more: 0.02, armful: 0.028, rough: 0.3, trip: 3 }, { type: 'mod', stat: 'room', times: 1.03 }],
    },
    {
      id: 'vent', name: 'Belly vent', about: 'A pipe through the roof, with a lid. Push the air there, and listen. It can be moved.', price: [9_000, 35_200, 131_000, 655_000], shown: { best: 125 }, slot: 'roof.mid',
      effects: [{ type: 'vent' }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'panels', name: 'Rubber panel', about: 'The welder has bought rubber. He is a tailor now.', price: [12_000, 25_000, 52_000, 113_000, 274_000, 894_000], slot: 'body', effects: [{ type: 'mod', stat: 'room', times: 1.11 }],
    },
    {
      id: 'snorkels', name: 'Snorkels', about: 'One for each. A shove drags in only three quarters of the air.', price: [15_000], shown: { best: 125 }, slot: 'roof.front',
      effects: [{ type: 'mod', stat: 'draft', times: 0.75 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'revolving', name: 'Revolving door', about: 'They come round by the armful: two more of each with every shove. Some go round twice.', price: [20_000, 68_200, 167_000, 608_000], shown: { best: 160 }, slot: 'door.top',
      effects: [{ type: 'mod', stat: 'bundle', add: 2 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'cord', name: 'Second cord', about: 'Do nothing for a while, and the conductors pull away themselves. They sell every ticket twice.', price: [22_000], shown: { best: 210 }, slot: 'rear.top',
      effects: [{ type: 'relief', after: 20, sells: 2 }, { type: 'mod', stat: 'room', times: 1.03 }],
    },
    {
      id: 'pin', name: 'Rolling pin', about: 'From the bakery. A stroke takes along everything in its way, not only what is under the hand.', price: [26_000], shown: { best: 210 }, slot: 'hand',
      effects: [{ type: 'palm', wide: 1.5, force: 1.25 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'yoga', name: 'Yoga teacher', about: 'After every pfffft she says "and out", and the next breath out is long.', price: [36_000], shown: { best: 210 }, slot: 'cab.roof',
      effects: [{ type: 'sigh', on: 'pfft', longer: 1.6 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'pea', name: 'Whistle, with pea', about: 'It works now. All conductors shove at once, on the beat, and well.', price: [56_800], shown: { best: 280 }, slot: 'cab.mirror',
      effects: [{ type: 'drill', every: 2, quality: 0.9 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'corset', name: 'Corset', about: 'Laced in the middle. The belly swings less, and all air drifts to the lacing.', price: [67_000], shown: { best: 280 }, slot: 'belly.mid',
      effects: [{ type: 'lace', speed: 0.2 }, { type: 'mod', stat: 'swing', times: 0.7 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'group-ticket', name: 'Group ticket', about: 'One big ticket for all of them. With a team aboard everybody pays a third more.', price: [87_700], shown: { best: 370 }, slot: 'cab.window',
      effects: [{ type: 'mod', stat: 'fare', times: 1.33, with: 'team' }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'foot', name: 'Foot', about: 'Back against the lamp post, and push. One more goes in with each shove.', price: [104_000], shown: { best: 370 }, slot: 'hand',
      effects: [{ type: 'mod', stat: 'hands', add: 1 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'second-belly', name: 'Second belly', about: 'Sewn on behind the cab, with a way in of its own. The first one is a little jealous.', price: [151_000], shown: { best: 500 }, slot: 'skirt.front',
      effects: [{ type: 'opening', opening: 'gangway' }, { type: 'mod', stat: 'room', times: 1.16 }],
    },
    {
      id: 'bellows', name: 'Backward bellows', about: 'From the smith. The vents draw in all air that comes near them.', price: [163_000], needs: ['vent'], shown: { best: 500 }, slot: 'roof.rear',
      effects: [{ type: 'suck', speed: 0.55 }, { type: 'mod', stat: 'room', times: 1.04 }],
    },
    {
      id: 'safety-pin', name: 'Safety pin', about: 'Once a trip the biggest pocket of air bursts instead of the bus. If there is one.', price: [225_000], shown: { best: 660 }, slot: 'skirt.mid',
      effects: [{ type: 'pin', least: 0.025 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'cork', name: 'Champagne cork', about: 'From a ship. The first big pfffft of a trip takes it along, and they pay three times for it.', price: [262_000], shown: { best: 660 }, slot: 'door.top',
      effects: [{ type: 'cork', times: 3, least: 0.02 }, { type: 'mod', stat: 'room', times: 1.03 }],
    },
    {
      id: 'organ', name: 'Organ pipes', about: 'For the vents. The bigger the pocket, the lower the note, and they pay for music.', price: [313_000], needs: ['vent'], shown: { best: 870 }, slot: 'whistle',
      effects: [{ type: 'organ', times: 1.8 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'net', name: 'Fishing net', about: 'Across the door. In the scream only every third falls out, and once a herring.', price: [388_000], shown: { best: 870 }, slot: 'door.bottom',
      effects: [{ type: 'mod', stat: 'spill', times: 0.35 }, { type: 'mod', stat: 'room', times: 1.03 }],
    },
    {
      id: 'hose', name: 'Fire hose of oil', about: 'Olive oil. The first five shoves of a trip slide in, and air glides twice as far.', price: [437_000], shown: { best: 1150 }, slot: 'cab.nose',
      effects: [{ type: 'slick', on: 'start', shoves: 5, shock: 0.4 }, { type: 'oil', glide: 1.9 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'skirt', name: 'Hovercraft skirt', about: 'Press a pocket out, and the bus floats a little: your next two shoves slide in.', price: [512_000], shown: { best: 1150 }, slot: 'skirt.mid',
      effects: [{ type: 'slick', on: 'press', shoves: 2, shock: 0.4 }, { type: 'mod', stat: 'room', times: 1.03 }],
    },
    {
      id: 'foghorn', name: 'Foghorn', about: 'From the pier. After three perfect shoves in a row it calls, and all conductors shove at once.', price: [601_000], shown: { best: 1150 }, slot: 'cab.roof',
      effects: [{ type: 'muster', on: { streak: 3 }, quality: 0.85 }, { type: 'mod', stat: 'room', times: 1.03 }],
    },
    {
      id: 'piston', name: 'Piston', about: 'Every second breath it knocks the biggest pocket towards the nearest way out. Stand back.', price: [740_000], shown: { best: 1500 }, slot: 'skirt.rear',
      effects: [{ type: 'piston', bars: 2, beat: 1, speed: 2.4 }, { type: 'mod', stat: 'room', times: 1.045 }],
    },
    {
      id: 'glove', name: 'Oven glove', about: 'The dough is hot. Now you can press while they breathe out, too, and nobody minds.', price: [894_000], shown: { best: 1500 }, slot: 'hand',
      effects: [{ type: 'glove', warm: 0.75, shock: 0 }, { type: 'mod', stat: 'room', times: 1.03 }],
    },
    {
      id: 'siphon', name: 'Soda siphon', about: 'Press two pockets into one: it fizzes, and everybody throws in what they have in their hands.', price: [1_080_000], shown: { best: 1500 }, slot: 'exhaust',
      effects: [{ type: 'fizz', times: 1.5 }, { type: 'mod', stat: 'room', times: 1.03 }],
    },
    {
      id: 'ballroom', name: 'Ballroom floor', about: 'Waxed. Press a pocket out, and all of them turn round once. Nobody stands behind a door.', price: [1_310_000], shown: { best: 2000 }, slot: 'skirt.front',
      effects: [{ type: 'waltz', on: 'press' }, { type: 'mod', stat: 'room', times: 1.03 }],
    },
    // The one that never runs out, and never has to be waited for: without it the wall can be empty, and then nobody gets on any more.
    {
      id: 'strip', name: 'One more strip', about: 'Of rubber. There is always one more strip.', price: [450_000], more: 1.2, until: { act: 'inside' }, slot: 'body', effects: [{ type: 'mod', stat: 'room', times: 1.06 }],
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
    { id: 'two-thousand', at: 2000, name: 'Two thousand' },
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

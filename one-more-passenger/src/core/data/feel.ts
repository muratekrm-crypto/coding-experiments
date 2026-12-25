import type { Sheet } from '../sheet.ts';

/**
 * How the toy itself behaves, the same in every act. Found in the squeeze prototype (src/proto/tune.ts, take 4).
 * Seconds; parts of a bar; strain, where 1 = the bus screams.
 */
export const FEEL = {
  breath: {
    /** Seconds for a bar at tempo 1. */
    bar: 2.6,
    /** Lungs are full from here to the long beat, and empty this long after it. */
    full: 4.4 / 9,
    letGo: 0.13,
    /** The good moment for a shove, counted from the long beat, and its soft edges. */
    good: [-0.012, 0.38],
    soft: 0.05,
    /** The best of it: on the beat, or as soon after as a person can answer to it. */
    best: [-0.03, 0.13],
    /** The same bar has a second beat for a quick hand: its last eighth. da-DUM, two people in one exhale. */
    again: [0.18, 0.268],
    /** Somebody shouts "breathe out!": this many seconds until they do. */
    shout: 0.2,
  },

  strain: {
    /** Steady pressure = steady × (load / room) ^ power, and how much of it breathes. */
    steady: 0.86,
    power: 1.9,
    swing: 0.055,
    /** Shock of a shove into an empty bus, and what a full one adds. */
    shove: 0.045,
    shoveFull: 0.18,
    onInhale: 1.75,
    onExhale: 0.38,
    /** A perfect shove makes this share of a good one's shock. */
    perfect: 0.75,
    halfLife: 0.75,
    lean: 0.05,
  },

  hand: {
    /** A hold has pressed them two thirds flat after this long. */
    charge: 0.24,
    least: 0.09,
    /** Nobody waits for ever: after this long they go in by themselves, whatever the breath says. */
    tired: 10,
    /** From rough (a tap) to smooth (a long hold). */
    rough: 2,
    smooth: 0.8,
    /** This flat at least, or it was not perfect. */
    perfect: 0.45,
    /** Until the next one stands at the door; longer after a shove into full lungs and a full bus, where they get stuck for a while. */
    step: 0.42,
    /** After a perfect one: just in time for the second beat. */
    flow: 0.3,
    stuck: 1.3,
    /** To fetch somebody from further back, for each place, and to another opening. */
    fetch: 0.1,
    carry: 0.16,
  },

  /** An opening where somebody has just come in is crowded, until they have shuffled on. */
  opening: { sore: 0.6, halfLife: 1.3, pack: 0.4, free: 0.7, jammed: 1.5 },

  trip: {
    /** As many walk on by themselves as leave about this many shoves until the bus is full, and never more than `most` times that. */
    shoves: 18,
    most: 25 / 18,
    /** Walk-ons fill at least and at most this share of the room. */
    walkOns: [0.15, 0.7],
    /** Pulling away in the scream saves the bus, but this share of the crowd, the last ones in, falls out at the back. */
    spill: 0.25,
  },

  fare: {
    /** Bonus from 1 to this, from the comfortable level (or `from`, if that is more) to the edge. */
    cram: 3,
    from: 0.4,
    edge: 1.02,
    power: 1.4,
    grades: [1.6, 2.2, 2.75],
  },

  /**
   * They applaud a perfect shove with coins: this share of what the ones who went in pay, times the streak. A perfect shove makes the
   * streak longer, a good one keeps it, a dull one ends it. How high it counts is the stat `cheer`.
   * By act: less where a row pays at the star as well, see `flair`.
   */
  applause: [0.15, 0.12, 0.2, 0.2],

  /**
   * Each perfect shove in a row from the second on also adds this to what everybody pays, in plain fares, up to `most` times: the star over the cab grows.
   * By act: in the second one a row is easier to keep.
   */
  flair: { each: [0.2, 0.1], most: 5 },

  /** After each burst in a row the neighbours find this much more of the coins that rolled away, and at most so many times. */
  neighbours: { more: 0.55, most: 8 },

  /**
   * The mechanic gives in to whoever cannot pay for anything on the wall: after so many breaths with a shove in them since the last purchase `off` for every
   * `each` more, down to `least` of the price. A burst counts as `pity` of them, nobody can watch that; but one burst lets the prices fall by `drop` steps
   * at most, or bursting would be better business than leaving.
   */
  haggle: { after: 26, each: 6, off: 0.1, least: 0.4, pity: 26, drop: 2 },

  /** Whoever has seen nothing new for so many seconds meets what waits at up to `reach` times as many people as they have had. */
  early: { after: 200, reach: 1.6 },

  /** Room that a patch adds, and how many fit on one body. */
  patch: { room: 0.03, most: 5 },

  /** How much faster the ride goes by for whoever cannot wait. */
  rush: 2.6,

  /** Seconds of each phase that ends by itself. `ride` is also `TRIP_SECONDS` of the street scene. From the cord to the next hand on a back it takes 3.4. */
  time: { pull: 0.35, ride: 2.15, arrive: 0.9, burst: 2.5, recover: 0.8, change: 4 },
} as const;

/** The numbers of a bus with nothing bolted on. Acts replace some of them. */
export const BASE: Sheet = {
  room: 15, hands: 1, bundle: 1, groups: 1, reach: 3, fare: 5, tempo: 1, exhale: 1, window: 1, shock: 1, settle: 1, swing: 1, sore: 1, press: 1, pace: 1, scream: 0.6,
  spill: FEEL.trip.spill, salvage: 0.3, cheer: 10, work: FEEL.trip.shoves, draft: 1, stake: 1,
};

/** Every number of the squeeze prototypes. Units: the bus's own (1.2 = scale on screen), seconds, shares of 1. */
export const T = {
  view: { scale: 1.2, x: 1370, y: 968 },
  body: { w: 640, h: 400, floor: -196 },
  room: 30,
  startAboard: 7,
  people: { small: 50, big: 63 },
  /** How far the body blows up under full strain. */
  inflate: 1.5,

  breath: {
    bar: 2.6,
    /** 9/8 as 2+2+2+3: they fill up over three short beats and let go on the long one. */
    hold: 4.4 / 9,
    out: 6 / 9,
    /** Area of everybody at the top and at the bottom of a breath. */
    full: 1.075,
    empty: 0.9,
    /** Shoves are safe from here to here, with soft edges. */
    goodFrom: 0.675,
    goodTo: 0.965,
    soft: 0.05,
  },

  strain: {
    /** Steady pressure = steady * (people / room) ^ power. */
    steady: 0.86,
    power: 1.9,
    /** How much of it comes and goes with the breath. */
    swing: 0.055,
    /** Shock of one shove in an empty bus, and what a full one adds. */
    shove: 0.045,
    shoveFull: 0.18,
    onExhale: 0.38,
    onInhale: 1.75,
    /** Shock halves in this many seconds. */
    halfLife: 0.62,
    /** Leaning on somebody costs a little as long as it lasts. */
    lean: 0.05,
    scream: 0.6,
  },

  fare: { each: 5, cram: 2, crampedFrom: 0.4 },

  queue: { front: -800, step: 100, size: 4, hopEvery: 0.16 },

  shove: {
    /** Where the next one hangs on, and how far a hold presses them in (middle of the body, in radii; 0 = in the frame). */
    waitX: -716,
    y: -304,
    deep: -0.2,
    charge: 0.3,
    minHold: 0.09,
    force: 2.6,
    pop: 620,
    popCharged: 420,
  },

  stuff: { pull: 2.6, inside: 0.1, heat: 0.55, heatHalfLife: 1.5, local: 0.9 },

  mix: { heat: 0.6, heatHalfLife: 1.3, local: 0.8 },

  /** The free hand among those who wait. Small, so that whoever it pushes stays within reach of a grab. */
  palm: { radius: 22, force: 0.7, pace: 90, speed: 2600 },
  press: {
    pile: 3,
    openX: -905,
    shutX: -668,
    pump: 900,
    /** Way won per pump at once and per second: against full lungs, and what empty ones add. */
    jerk: [26, 40],
    speed: [170, 700],
    force: 3.4,
    tire: 0.5,
    back: 0.5,
    shock: 0.55,
  },

  time: { payout: 0.55, drive: 1.15, arrive: 1.0, burst: 3.1, firstHop: 0.15 },
  rock: { sagFull: 34, shoveTilt: 0.16, shoveSway: 130, shoveSag: 120 },
};

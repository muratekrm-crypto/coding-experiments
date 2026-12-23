/**
 * How long hands take. The moments are part of what `play` promises: milliseconds from the call to the picture in which
 * something is touched, pressed or let go, wherever the hand comes from. Sounds and goods hang on them. Nothing but numbers.
 */
export const MOMENTS = {
  /* Cartons. */
  /** Both hands are at a carton that comes into them. */
  take: { grips: 80 },
  /** It stands, and the hands let go; a place in a rack is further away. */
  put: { lands: 130 },
  store: { lands: 240 },
  /** The tape is gripped, and torn. */
  open: { grips: 50, tears: 100 },
  /** The first package is in the hand, and stands on the board. Those that follow come as fast as they are poured. */
  pour: { grips: 83, lands: 283 },
  sweep: { grips: 120, lands: 340 },
  /** The heel of the hand comes down. */
  flatten: { hits: 200 },
  /** Cardboard from under the arm. */
  drop: { lands: 170 },

  /* At a shelf. */
  face: { grips: 90 },
  price: { grips: 70 },
  pick: { grips: 120 },
  place: { lands: 200 },

  /* At the till. */
  /** Over the glass, and in the bag: the hand lets go a little before that. */
  scan: { grips: 90, reads: 200, lands: 370 },
  press: { hits: 80 },
  coin: { grips: 80, lands: 190 },
  note: { grips: 80, lands: 200 },
  give: { lands: 180 },
  card: { grips: 90, lands: 230 },
  /** The lever is all the way over; after that it goes back. */
  pull: { grips: 90, lands: 330 },
  tear: { grips: 80, tears: 150, lands: 380 },

  /* Everything else. */
  tap: { hits: 100 },
  turn: { grips: 90 },
  flip: { grips: 90, lands: 290 },
  lift: { lands: 250 },
  lower: { lands: 220 },
  wave: { greets: 200 },
  point: { shows: 160 },
} as const;

export type Action = keyof typeof MOMENTS;
/** What can happen: `grips`, `lands`, `hits`, … */
export type Moment = { [K in Action]: keyof (typeof MOMENTS)[K] }[Action];

export const secondsTo = <A extends Action>(action: A, moment: keyof (typeof MOMENTS)[A]): number => (MOMENTS[action][moment] as number) / 1000;

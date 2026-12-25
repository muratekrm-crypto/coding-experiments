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
  pour: { grips: 50, lands: 200 },
  sweep: { grips: 120, lands: 340 },
  /** The heel of the hand comes down. */
  flatten: { hits: 100 },
  /** Cardboard from under the arm. */
  drop: { lands: 380 },

  /* At a shelf. */
  face: { grips: 90 },
  price: { grips: 70 },
  pick: { grips: 120 },
  place: { lands: 200 },

  /* At the till. */
  /** Over the glass, out of the right hand into the left one, and in the bag. */
  scan: { grips: 90, reads: 200, passes: 260, lands: 430 },
  press: { hits: 80 },
  coin: { grips: 80, lands: 190 },
  note: { grips: 80, lands: 200 },
  give: { lands: 180 },
  card: { grips: 90, lands: 230 },
  /** The lever is all the way over; after that it goes back. */
  pull: { grips: 90, lands: 330 },
  /** The left hand opens on its way back, and the paper slides into its palm. */
  tear: { grips: 80, tears: 150, slides: 260, lands: 380 },
  /** A bag by its handles, until it stands. */
  carry: { grips: 100, lands: 460 },
  /** The drawer is in. */
  shut: { grips: 80, lands: 200 },
  /** What lies in the tray is in the hand, and in the drawer. */
  gather: { grips: 110, lands: 300 },
  /** The stamp is on the paper, and stands again where it was. */
  stamp: { grips: 90, hits: 260, lands: 480 },

  /* Everything else. */
  tap: { hits: 100 },
  turn: { grips: 90 },
  flip: { grips: 90, lands: 290 },
  lift: { lands: 250 },
  lower: { lands: 220 },
  wave: { greets: 200 },
  point: { shows: 160 },
  /** The palm is on the fur. */
  stroke: { lands: 280 },
} as const;

export type Action = keyof typeof MOMENTS;
/** What can happen: `grips`, `lands`, `hits`, … */
export type Moment = { [K in Action]: keyof (typeof MOMENTS)[K] }[Action];

/** So many metres under the glass of the scanner a hand still puts things down. What belongs lower is dropped from there. */
export const REACHES = 0.32;
/** Seconds that something needs to fall so many metres. */
export const fallOf = (metres: number): number => Math.sqrt((2 * Math.max(0, metres)) / 9.81);

/** The share of these times that somebody in a hurry needs. */
export const hurry = (quick = 1): number => Math.min(1, Math.max(0.5, quick));

export const secondsTo = <A extends Action>(action: A, moment: keyof (typeof MOMENTS)[A]): number => (MOMENTS[action][moment] as number) / 1000;

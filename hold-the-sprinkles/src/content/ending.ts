// The ending, staged (docs/SPEC.md, "The ending": "The player rings the service
// bell. The giant hand takes the plate; a new ticket prints: TABLE 7 ·
// "Actually... could I get sprinkles on that?". Credits roll over a receipt of
// the run"). Seconds from the bell. The mechanics stay as they are throughout:
// the player can walk, look and use their tools while it plays (D174).
//
// app/ending.ts keeps the time; render/ending.ts draws the hand and moves the
// room while the plate is up; ui/rail.ts and render/pass.ts print the ticket;
// ui/ending.ts prints the receipt.

export const ENDING_SHOW = {
  /** The hand comes down out of the ceiling toward the rim of the plate, in the direction the player is facing (LOOK_UP)... */
  reachIn: 0.8,
  /** ...and takes hold of the rim. */
  grip: 3.0,
  /** The plate leaves the counter... */
  lift: 3.4,
  /** ...is held up and turned a little, for the customer to look it over... */
  up: 4.8,
  /** ...and comes back down... */
  lower: 6.2,
  /** ...onto the counter. */
  down: 7.6,
  /** The hand lets go and goes back up out of sight. */
  letGo: 8.0,
  gone: 10.0,
  /** A new ticket prints on the rail at the Pass. */
  ticket: 8.4,
  /** The receipt prints, and the credits roll over it. */
  receipt: 10.5,
} as const;

/**
 * The hand holds off until it can be seen. Whoever rings the bell looks down at it, and the hand comes out of the ceiling: from
 * `reachIn` on it waits up there, and the hint line says to look up, until the view has come up to about level (`pitch`, radians) or
 * `most` seconds have gone by. The camera stays the player's (D174, D554).
 */
export const LOOK_UP = { pitch: -0.15, most: 10 } as const;

/** How the plate moves while it is up (none of it with reduced motion). */
export const PLATE_LIFT = {
  /** The room's horizon drops this far as the plate rises (a slope: about five degrees). */
  drop: 0.085,
  /** The plate tips toward the hand holding it, radians. */
  tilt: 0.05,
  /** ...and is turned this far and back while it is held up, radians. */
  turn: 0.12,
};

/**
 * The hand: how far above the rim and out beyond it it starts and ends, metres; its size, against the
 * hand as first modelled, when it comes down across the hole from the Pass (a real hand is bigger
 * still against a plate like this one; at 1 the hand holding the far rim is all behind the donut),
 * and the least share of that it is drawn at for a rim close by (render/ending.ts, handScale); and
 * where its sleeve ends, in the hand's frame (out from the rim, up, along it), metres.
 */
export const PLATE_HAND = {
  above: 900,
  out: 420,
  scale: 1.8,
  nearest: 0.55,
  sleeveEnd: [560, 1100, 44] as const,
};

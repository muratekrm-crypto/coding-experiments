// The cold open of a new shift (docs/SPEC.md, "Onboarding": "A new shift opens with a wordless cold
// open of at most 20 seconds, which can be skipped: the ticket prints, the red stamp lands, the camera
// lifts to show the donut while the counter rolls up to 31,415,926, and a pair of tweezers is put in the
// player's hand. Control begins at the Pass"). Seconds from its start. It is made of the game's own
// things: the order ticket on the rail at the Pass, the sprinkle counter and the hand. The world does not
// run meanwhile: no tick is stepped until control begins.
//
// app/coldopen.ts keeps the time; render/coldopen.ts prints the ticket, lands the stamp and moves the
// camera; ui/hud.ts rolls the counter and draws the fades; audio/sfx.ts plays the beats.

/** One way through the cold open: each step's start and end, seconds. */
export interface ColdTimeline {
  /** From black to the picture, at the ticket. */
  fadeIn: number;
  /** The ticket prints: the paper comes down out of the rail's clip, line by line. */
  print: readonly [number, number];
  /** The stamp comes down onto the ticket, and lands. */
  stamp: readonly [number, number];
  /** The camera lifts from the ticket to show the donut (with reduced motion: a cut between two plain fades). */
  lift: readonly [number, number];
  /** The counter rolls up from 0 to 31,415,926. */
  count: readonly [number, number];
  /** The camera comes down to the player's eyes at the Pass (with reduced motion: a cut between fades). */
  down: readonly [number, number];
  /** The tweezers come up into the hand. */
  hand: readonly [number, number];
  /** Control begins. */
  end: number;
}

/** The cold open as it plays. */
export const COLD_OPEN: ColdTimeline = {
  fadeIn: 0.5,
  print: [0.5, 2.3],
  stamp: [2.7, 3.0],
  lift: [3.9, 8.4],
  count: [4.4, 7.9],
  down: [8.6, 10.6],
  hand: [10.0, 10.8],
  end: 11.0,
};

/**
 * With reduced motion the camera never flies: each move is a cut in the middle of a plain fade to
 * black and back, the stamp is simply there, and the tweezers are in the hand at once.
 */
export const COLD_OPEN_CALM: ColdTimeline = {
  fadeIn: 0.4,
  print: [0.4, 2.2],
  stamp: [2.8, 2.8],
  lift: [3.6, 4.4],
  count: [4.4, 7.9],
  down: [8.2, 9.0],
  hand: [9.0, 9.0],
  end: 9.4,
};

/**
 * Where the camera stands and looks, in the donut's own coordinates: u and v in radians (the Pass is at
 * 0, 0; +v runs out from the hole), h in metres above the frosting.
 * - At the ticket: in front of the order on the rail at the Pass, eye to eye with it, easing a few
 *   centimetres closer while it prints.
 * - High: above and behind the Pass, looking in over it, across the frosting and the hole, to the far
 *   side of the ring.
 * The last shot is the player's own eyes at the spawn, facing the Pass (content/pass.ts SPAWN), where
 * control begins.
 */
export const COLD_SHOTS = {
  /** The ticket's own place on the rail is drawn by render/pass.ts; the camera stands this far in front of it, metres (at the start, and once it has eased in). */
  ticketBack: [0.6, 0.5] as const,
  high: { u: 0, v: 0.32, h: 58 },
  highLook: { u: 0, v: -0.55, h: 0 },
};

/** The timeline for the motion setting. */
export function coldTimeline(reducedMotion: boolean): ColdTimeline {
  return reducedMotion ? COLD_OPEN_CALM : COLD_OPEN;
}

/** Smoothstep of t through [a, b]: 0 before, 1 after (a step at a when a = b). */
export function coldEase(t: number, a: number, b: number): number {
  if (t >= b) return 1;
  if (t <= a) return 0;
  const x = (t - a) / (b - a);
  return x * x * (3 - 2 * x);
}

/** The camera's jolt when the stamp lands, metres at a shake setting of 100% (none with reduced motion), and how long it lasts, seconds. */
export const STAMP_JOLT = { amp: 0.012, secs: 0.35 } as const;

/** How long the paper is lit when the stamp lands, seconds (none with reduce flashing). */
export const STAMP_FLASH_SECS = 0.12;

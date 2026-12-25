/** Every number about the trade that is worth turning. What things cost is in `src/content/{prices,stock,tools}.ts`. */

export const TRADE = {
  /** Minutes from door to door, wherever you go. */
  steps: 5,
  /** Minutes it takes to try a part one way, and to talk about its price. */
  tries: 1,

  /** How many times faster than an original it wears. What everybody expects of a copy is in the car (`machine/dirt.ts`). */
  soft: { good: 1.4, poor: 9 },

  /** What goes on the book at most. */
  book: 160,

  riza: {
    /** Parts on his table in the morning, and how likely each is to lie there another day. */
    lie: 6, stays: 0.45,
    /** Good, tired and bad ones: a third each. */
    good: { wear: [0.08, 0.3], damage: [0, 0.07], dirt: [0, 0.3] },
    tired: { wear: [0.5, 0.65], damage: [0, 0.08], dirt: [0.1, 0.5] },
    bad: { wear: [0.2, 0.45], damage: [0.4, 0.85], dirt: [0.1, 0.6] },
    /** For what can only be worn out. */
    spent: [0.82, 0.96],
    /** What he asks against what the street calls right for a used one, and how far down he goes. */
    asks: [1.15, 1.6], floor: 0.72,
    /** What is left of that for each thing wrong with it that you have found while he was watching. */
    found: 0.6,
    /** How much of the way he comes down at each bid, and how many he listens to. */
    gives: 0.4, bids: 3,
    /** How likely he is to have the very part somebody has just been promised. */
    has: 0.35,
    /** What he gives for a used part against what it is worth, good, tired and bad. For what nobody will ever fit again there is a lira. */
    buys: { good: 0.5, tired: 0.35, bad: 0.2 }, scrap: 1,
  },

  vahit: {
    /** Beyond this he shakes his head. */
    most: { wear: 0.9, damage: 0.92 },
    /** What it is like afterwards. */
    leaves: { wear: 0.18, damage: 0 },
  },

  /** How likely somebody with an eye for cars is to look under their own bonnet while you are out. */
  peeks: 0.7,
} as const;

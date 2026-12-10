// Getting around: rides through the tubes between inlets (the tube pass) and
// the zipline across the hole. Both are short, fixed-length trips; the crew
// keep working while the player travels. Distances in metres, times in ticks
// (60 a second).

export const TRAVEL = {
  /** A tube ride takes two seconds (a plain fade instead, with reduced motion; docs/SPEC.md). */
  tubeTicks: 120,
  /** The player boards at an inlet from this close; the Glazier's seat counts, deck and all. */
  boardRange: 3,
  /** On arrival the player steps out this far from the inlet, toward the crest. */
  arriveOffset: 1.2,
  /** The zipline across the hole: a four-second ride between its two anchors. */
  zipTicks: 240,
  /** It is boarded from this close to an anchor. */
  zipRange: 2.5,
  /**
   * The anchors: on the inner equator below the Pass, and straight across the
   * hole from it, where the far zones are (226 m apart through the air, 355 m
   * on foot around the inside of the ring). Degrees of u and v.
   */
  zipAnchors: [
    { uDeg: 0, vDeg: -88 },
    { uDeg: 180, vDeg: -88 },
  ],
} as const;

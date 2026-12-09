// Things the player places on the donut: tube inlets and ant colonies. The
// rules read these distances; the renderer draws the coverage rings from them.

export const PLACE_TUNING = {
  /** A placed tube inlet takes a pour from this close, metres. */
  inletRange: 1.7,
  /** Nothing is placed on the Pass pad: this far from its centre at least, metres. */
  padClear: 3.8,
  /** Placed things keep this far apart (inlets from inlets and the chute; colonies from colonies). */
  inletSpacing: 4,
  colonySpacing: 3,
  /** Placing stops this far before the frosting edge, metres. */
  edgeClear: 1.5,
  /** In the world, the player places at the reticle within this reach, metres. */
  reach: 4,
} as const;

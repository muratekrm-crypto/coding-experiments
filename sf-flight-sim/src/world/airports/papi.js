// PAPI (Precision Approach Path Indicator) logic — pure functions, unit tested.
//
// A PAPI bar has 4 light units left of the runway. Each unit is aimed at a fixed elevation angle;
// it shows WHITE to an eye above that angle and RED below it (with a narrow pink transition).
// The unit nearest the runway is set highest, so on a 3° path the pilot sees
//   outer two WHITE, inner two RED  (● ● ○ ○ from left to right = "on slope").
// Unit order in this module: index 0 = outermost (leftmost as seen on approach) … 3 = innermost.

/** Transition band half-width (deg): real units change colour over ~3 arc-minutes. */
export const PAPI_TRANSITION_DEG = 0.025;

/** Aiming angles (deg) of the 4 units, outermost first, for glide slope `gs` (FAA: ±30', ±10'). */
export function papiUnitAngles(gs = 3) {
  return [gs - 0.5, gs - 1 / 6, gs + 1 / 6, gs + 0.5];
}

/** 0 = red … 1 = white for one unit given the eye's elevation angle (deg) above the unit. */
export function papiUnitWhite(eyeAngleDeg, unitAngleDeg, band = PAPI_TRANSITION_DEG) {
  const t = (eyeAngleDeg - unitAngleDeg) / (2 * band) + 0.5;
  return t <= 0 ? 0 : t >= 1 ? 1 : t;
}

/** Eye elevation angle (deg) seen from a light at (lx, ly, lz) for an eye at (ex, ey, ez). */
export function eyeAngleDeg(lx, ly, lz, ex, ey, ez) {
  const h = Math.hypot(ex - lx, ez - lz);
  return (Math.atan2(ey - ly, Math.max(h, 1e-3)) * 180) / Math.PI;
}

/**
 * State of the 4 units: array of booleans (true = white), outermost first.
 * e.g. on the 3° path → [true, true, false, false].
 */
export function papiState(eyeAngle, gs = 3) {
  return papiUnitAngles(gs).map((a) => eyeAngle > a);
}

/** Pilot-readable summary: number of white lights → 'too high' | 'slightly high' | 'on slope' | … */
export function papiReading(eyeAngle, gs = 3) {
  const whites = papiState(eyeAngle, gs).filter(Boolean).length;
  return ['too low', 'slightly low', 'on slope', 'slightly high', 'too high'][whites];
}

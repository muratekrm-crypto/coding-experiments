// Precision Approach Path Indicator logic (FAA AC 150/5345-28): four boxes in a row on the left of
// the runway. Each box shows WHITE above its transition angle and RED below it. For a 3.00° path the
// settings are 3°30' (box nearest the runway), 3°10', 2°50', 2°30' (outermost box), so an aircraft on
// the glide path sees two white (outer) and two red (inner) lights. The GPU evaluates exactly the same
// rule per viewer in the lights shader (PAPI_GLSL); this module is the reference used by tests/UI.

/** Transition angle offsets from the glide path, inner (nearest runway) -> outer. */
export const PAPI_OFFSETS = Object.freeze([0.5, 1 / 6, -1 / 6, -0.5]);

/** Width (deg) of the pink red/white transition of one box. */
export const PAPI_TRANSITION_DEG = 0.05;

/** Transition angles (deg) of the four boxes, inner -> outer. */
export function papiBoxAngles(glidepathDeg) {
  return PAPI_OFFSETS.map((o) => glidepathDeg + o);
}

/** Whiteness 0 (red) … 1 (white) of one box seen at elevation angle `elevDeg`. */
export function papiBoxWhiteness(elevDeg, boxAngleDeg) {
  const h = PAPI_TRANSITION_DEG / 2;
  const t = Math.min(Math.max((elevDeg - (boxAngleDeg - h)) / (2 * h), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Colours of the four boxes (inner -> outer) for a viewer at elevation angle elevDeg. */
export function papiColors(elevDeg, glidepathDeg) {
  return papiBoxAngles(glidepathDeg).map((a) => (papiBoxWhiteness(elevDeg, a) >= 0.5 ? 'white' : 'red'));
}

/** Number of white boxes 0..4 (2 = on the glide path, 0 = well below, 4 = well above). */
export function papiWhiteCount(elevDeg, glidepathDeg) {
  return papiColors(elevDeg, glidepathDeg).filter((c) => c === 'white').length;
}

/** Elevation angle (deg) of the eye (x, y, z) above a light at (lx, ly, lz). */
export function elevationAngleDeg(x, y, z, lx, ly, lz) {
  return (Math.atan2(y - ly, Math.hypot(x - lx, z - lz)) * 180) / Math.PI;
}

/** GLSL twin of papiBoxWhiteness (used by the lights shader). */
export const PAPI_GLSL = /* glsl */ `
float papiWhiteness(float elevDeg, float boxAngleDeg) {
  return smoothstep(boxAngleDeg - ${(PAPI_TRANSITION_DEG / 2).toFixed(4)}, boxAngleDeg + ${(PAPI_TRANSITION_DEG / 2).toFixed(4)}, elevDeg);
}
`;

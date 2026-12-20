// The straggler glow's swell (docs/SPEC.md, "Last Call": "stragglers glow"; D144). The stragglerGlow perk,
// and every tile at Last Call, light a tile's last pieces; the light swells by a quarter every
// STRAGGLER_PERIOD seconds of the renderer's display clock, and holds steady with reduced flashing. Nothing
// here touches three.js: the renderer reads it every frame, and the browser test that takes its frames at
// the glow's faintest and at its fullest (tests/e2e/perkview.spec.ts) reads the period.

/** How far the glow falls at its faintest, as a share of its full strength. */
export const STRAGGLER_SWELL = 0.25;
/** Display seconds from one faintest point of the glow to the next. */
export const STRAGGLER_PERIOD = 2.8;

/**
 * Where in its swell the glow is at display time `t` (seconds): 0 at its faintest, 0.5 at its fullest,
 * on toward 1 (the next faintest).
 */
export function stragglerPhase(t: number): number {
  const p = (t / STRAGGLER_PERIOD) % 1;
  return p < 0 ? p + 1 : p;
}

/**
 * The share the glow is down by at display time `t`: STRAGGLER_SWELL at its faintest, 0 at its fullest,
 * and 0 always with reduced flashing (held steady at full strength).
 */
export function stragglerSwell(t: number, reduceFlashing: boolean): number {
  return reduceFlashing ? 0 : STRAGGLER_SWELL * (0.5 + 0.5 * Math.cos((2 * Math.PI * t) / STRAGGLER_PERIOD));
}

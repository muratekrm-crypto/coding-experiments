// Runway source for ATC: ctx.airports.RUNWAYS (set by the airports system) when present, else the
// airport agent's static table (src/world/airports/runways.js — pure data, "safe to import
// anywhere"; one entry per runway END, FAA-derived) so sandboxes and tests use the same data.
import { RUNWAYS as AIRPORT_RUNWAYS } from '../../world/airports/runways.js';
import { runwayFrames } from './atc.js';

export const FALLBACK_RUNWAYS = AIRPORT_RUNWAYS;

let cacheSrc = null;
let cacheFrames = null;

/** Landing-direction runway frames for the current context (cached per RUNWAYS array). */
export function getRunwayFrames(ctx) {
  const live = ctx?.airports?.RUNWAYS;
  const src = Array.isArray(live) && live.length ? live : FALLBACK_RUNWAYS;
  if (src !== cacheSrc) {
    cacheSrc = src;
    cacheFrames = runwayFrames(src);
  }
  return cacheFrames;
}
